import { Logger } from '@nestjs/common';

export const DEFAULT_GEMINI_MODEL_CHAIN: readonly string[] = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-flash-lite-latest',
  'gemini-flash-latest',
  'gemini-pro-latest',
];

const logger = new Logger('GeminiFallbackClient');

let cachedWorkingModel: string | null = null;
const deadModels = new Set<string>();
let discoveredModels: string[] = [];
let lastDiscoveryAt = 0;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function discoverAvailableModels(apiKey: string): Promise<string[]> {
  // Refresh discovery at most once per hour
  if (discoveredModels.length > 0 && Date.now() - lastDiscoveryAt < 60 * 60 * 1000) {
    return discoveredModels;
  }
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}&pageSize=100`,
      { signal: AbortSignal.timeout(6000) },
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
      .filter((name) => /^gemini-/i.test(name) && !/embedding|imagen|veo|tts|audio/i.test(name));

    // Prefer flash-lite / flash models (fast & generous free-tier quota) first
    list.sort((a, b) => {
      const score = (n: string) => {
        let s = 0;
        if (/3\.5/.test(n)) s += 40;
        else if (/3\./.test(n)) s += 30;
        else if (/latest/.test(n)) s += 25;
        else if (/2\.5/.test(n)) s += 15;
        if (/flash-lite/i.test(n)) s += 20;
        else if (/flash/i.test(n)) s += 15;
        if (/preview|exp/i.test(n)) s -= 5;
        return s;
      };
      return score(b) - score(a);
    });

    if (list.length > 0) {
      discoveredModels = list;
      lastDiscoveryAt = Date.now();
      logger.log(`Discovered ${list.length} live Gemini models: ${list.slice(0, 6).join(', ')}`);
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

  return ordered;
}

export function getActiveGeminiModel(primaryModel?: string): string {
  return cachedWorkingModel || primaryModel || DEFAULT_GEMINI_MODEL_CHAIN[0]!;
}

export function resetCachedGeminiModel(): void {
  cachedWorkingModel = null;
  deadModels.clear();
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
  const timeoutMs = args.timeoutMs ?? 20_000;
  const transientRetryQueue: string[] = [];

  async function tryModel(model: string): Promise<{ data: T; modelUsed: string } | 'retry' | 'next' | 'abort'> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model,
    )}:generateContent?key=${encodeURIComponent(args.apiKey)}`;

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(timeoutMs),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: args.systemInstruction }] },
          contents: [{ role: 'user', parts: args.userParts }],
          generationConfig: {
            temperature: args.temperature ?? 0.35,
            responseMimeType: 'application/json',
          },
        }),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        logger.warn(
          `Gemini model "${model}" failed (HTTP ${res.status}): ${errText.slice(0, 120)}`,
        );
        if (res.status === 401 || res.status === 403) return 'abort';
        if (res.status === 404) {
          deadModels.add(model);
          if (cachedWorkingModel === model) cachedWorkingModel = null;
          return 'next';
        }
        if (res.status === 503 || res.status === 429) {
          return 'retry';
        }
        return 'next';
      }

      const json = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };
      const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) return 'next';

      const cleaned = rawText
        .trim()
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '');

      const parsed = JSON.parse(cleaned) as T;
      cachedWorkingModel = model;
      return { data: parsed, modelUsed: model };
    } catch (err) {
      logger.warn(
        `Gemini model "${model}" error (${err instanceof Error ? err.message : String(err)})`,
      );
      return 'next';
    }
  }

  // Pass 1: try every live model once (cap at 6 models per request to stay responsive)
  for (const model of models.slice(0, 6)) {
    const outcome = await tryModel(model);
    if (outcome === 'abort') return null;
    if (outcome === 'retry') {
      transientRetryQueue.push(model);
      continue;
    }
    if (outcome !== 'next') return outcome;
  }

  // Pass 2: brief 900ms backoff retry for valid models that returned temporary 503 high demand
  for (const model of transientRetryQueue.slice(0, 2)) {
    await sleep(900);
    const outcome = await tryModel(model);
    if (outcome !== 'abort' && outcome !== 'next' && outcome !== 'retry') {
      return outcome;
    }
  }

  return null;
}
