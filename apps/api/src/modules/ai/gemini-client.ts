import { Logger } from '@nestjs/common';

export const DEFAULT_GEMINI_MODEL_CHAIN: readonly string[] = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash',
  'gemini-flash-lite-latest',
  'gemini-3.1-flash-lite-preview',
  'gemini-flash-latest',
];

const logger = new Logger('GeminiFallbackClient');

let cachedWorkingModel: string | null = null;
const deadModels = new Set<string>();
const cooldownUntil = new Map<string, number>();
let discoveredModels: string[] = [];
let lastDiscoveryAt = 0;

function isCoolingDown(model: string): boolean {
  const until = cooldownUntil.get(model);
  if (!until) return false;
  if (Date.now() >= until) {
    cooldownUntil.delete(model);
    return false;
  }
  return true;
}

async function discoverAvailableModels(apiKey: string): Promise<string[]> {
  if (discoveredModels.length > 0 && Date.now() - lastDiscoveryAt < 60 * 60 * 1000) {
    return discoveredModels;
  }
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}&pageSize=100`,
      { signal: AbortSignal.timeout(5000) },
    );
    if (!res.ok) return discoveredModels;
    const json = (await res.json()) as {
      models?: Array<{
        name?: string;
        supportedGenerationMethods?: string[];
      }>;
    };
    const list = (json.models ?? [])
      .filter(
        (m) =>
          m.name &&
          Array.isArray(m.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes('generateContent'),
      )
      .map((m) => m.name!.replace(/^models\//i, ''))
      .filter(
        (name) =>
          /^(gemini-|gemma-)/i.test(name) &&
          !/embedding|imagen|veo|tts|audio|-image|robotics|computer-use|deep-research/i.test(name),
      );

    list.sort((a, b) => {
      const score = (n: string) => {
        let s = 0;
        if (/^gemini-3\.5/i.test(n)) s += 45;
        else if (/^gemini-3\.1/i.test(n)) s += 42;
        else if (/^gemini-3\./i.test(n)) s += 38;
        else if (/latest/i.test(n)) s += 30;
        else if (/^gemma-3/i.test(n)) s += 20;
        if (/flash-lite/i.test(n)) s += 20;
        else if (/flash/i.test(n)) s += 15;
        if (/pro/i.test(n)) s -= 10; // pro has tighter free-tier quota
        if (/preview|exp/i.test(n)) s -= 4;
        return s;
      };
      return score(b) - score(a);
    });

    if (list.length > 0) {
      discoveredModels = list;
      lastDiscoveryAt = Date.now();
      logger.log(`Discovered ${list.length} live AI models: ${list.slice(0, 8).join(', ')}`);
    }
  } catch {
    // ignore discovery network failure; static chain still runs
  }
  return discoveredModels;
}

export function buildGeminiModelChain(
  primaryModel?: string,
  extraModelsCsv?: string,
  discovered: string[] = discoveredModels,
): string[] {
  const ordered: string[] = [];
  const pushUnique = (m?: string | null) => {
    const clean = m?.trim().replace(/^models\//i, '');
    if (clean && !deadModels.has(clean) && !ordered.includes(clean)) {
      ordered.push(clean);
    }
  };

  pushUnique(cachedWorkingModel);
  pushUnique(primaryModel);

  if (extraModelsCsv) {
    for (const part of extraModelsCsv.split(',')) {
      pushUnique(part);
    }
  }

  for (const m of DEFAULT_GEMINI_MODEL_CHAIN) {
    pushUnique(m);
  }

  for (const m of discovered) {
    pushUnique(m);
  }

  // Put non-cooling models first, keep cooling models at the end as last resort
  const ready = ordered.filter((m) => !isCoolingDown(m));
  const cooling = ordered.filter((m) => isCoolingDown(m));
  return [...ready, ...cooling];
}

export function getActiveGeminiModel(primaryModel?: string): string {
  return cachedWorkingModel || primaryModel || DEFAULT_GEMINI_MODEL_CHAIN[0]!;
}

export function resetCachedGeminiModel(): void {
  cachedWorkingModel = null;
  deadModels.clear();
  cooldownUntil.clear();
  discoveredModels = [];
  lastDiscoveryAt = 0;
}

export async function generateGeminiJsonWithFallback<T>(args: {
  apiKey: string;
  primaryModel?: string;
  extraModelsCsv?: string;
  systemInstruction: string;
  userParts: Array<Record<string, unknown>>;
  temperature?: number;
  timeoutMs?: number;
}): Promise<{ data: T; modelUsed: string } | null> {
  const discovered = await discoverAvailableModels(args.apiKey);
  const models = buildGeminiModelChain(args.primaryModel, args.extraModelsCsv, discovered);
  const perModelTimeoutMs = Math.min(args.timeoutMs ?? 10_000, 10_000);
  const overallDeadline = Date.now() + 24_000;

  for (const model of models.slice(0, 8)) {
    if (Date.now() > overallDeadline) {
      logger.warn('Gemini fallback overall time budget reached; using grounded fallback.');
      break;
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model,
    )}:generateContent?key=${encodeURIComponent(args.apiKey)}`;

    const isGemma = /^gemma-/i.test(model);
    const bodyPayload = isGemma
      ? {
          contents: [
            {
              role: 'user',
              parts: [{ text: `${args.systemInstruction}\n\n` }, ...args.userParts],
            },
          ],
          generationConfig: { temperature: args.temperature ?? 0.35 },
        }
      : {
          systemInstruction: { parts: [{ text: args.systemInstruction }] },
          contents: [{ role: 'user', parts: args.userParts }],
          generationConfig: {
            temperature: args.temperature ?? 0.35,
            responseMimeType: 'application/json',
          },
        };

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(perModelTimeoutMs),
        body: JSON.stringify(bodyPayload),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        logger.warn(
          `Gemini model "${model}" failed (HTTP ${res.status}): ${errText.slice(0, 110)}`,
        );
        if (res.status === 401 || res.status === 403) return null;
        if (res.status === 404) {
          deadModels.add(model);
        } else if (res.status === 429) {
          cooldownUntil.set(model, Date.now() + 5 * 60 * 1000); // 5 min cooldown on quota
        } else if (res.status === 503) {
          cooldownUntil.set(model, Date.now() + 45 * 1000); // 45s cooldown on high demand
        }
        if (cachedWorkingModel === model) cachedWorkingModel = null;
        continue;
      }

      const json = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };
      const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) continue;

      const cleaned = rawText
        .trim()
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '');

      const parsed = JSON.parse(cleaned) as T;
      cachedWorkingModel = model;
      cooldownUntil.delete(model);
      logger.log(`Gemini succeeded using model "${model}"`);
      return { data: parsed, modelUsed: model };
    } catch (err) {
      logger.warn(
        `Gemini model "${model}" error (${err instanceof Error ? err.message : String(err)})`,
      );
      cooldownUntil.set(model, Date.now() + 30 * 1000);
      if (cachedWorkingModel === model) cachedWorkingModel = null;
    }
  }

  return null;
}
