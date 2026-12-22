import { Logger } from '@nestjs/common';

export const DEFAULT_GEMINI_MODEL_CHAIN: readonly string[] = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.0-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash',
  'gemini-2.5-pro',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
  'gemini-flash-latest',
];

const logger = new Logger('GeminiFallbackClient');

let cachedWorkingModel: string | null = null;

export function buildGeminiModelChain(
  primaryModel?: string,
  extraModelsCsv?: string,
): string[] {
  const ordered: string[] = [];
  const pushUnique = (m?: string | null) => {
    const clean = m?.trim().replace(/^models\//i, '');
    if (clean && !ordered.includes(clean)) {
      ordered.push(clean);
    }
  };

  // Prioritize the last known working model first so requests never waste time on dead models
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

  return ordered;
}

export function getActiveGeminiModel(primaryModel?: string): string {
  return cachedWorkingModel || primaryModel || DEFAULT_GEMINI_MODEL_CHAIN[0]!;
}

export function resetCachedGeminiModel(): void {
  cachedWorkingModel = null;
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
  const models = buildGeminiModelChain(args.primaryModel, args.extraModelsCsv);
  const timeoutMs = args.timeoutMs ?? 12_000;

  for (const model of models) {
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
          `Gemini model "${model}" failed (HTTP ${res.status}), trying next fallback... ${errText.slice(0, 140)}`,
        );
        // Stop immediately on invalid API key (401/403) since other models will also fail
        if (res.status === 401 || res.status === 403) {
          return null;
        }
        if (cachedWorkingModel === model) {
          cachedWorkingModel = null;
        }
        continue;
      }

      const json = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };
      const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        logger.warn(`Gemini model "${model}" returned empty response, trying next fallback...`);
        continue;
      }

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
        `Gemini model "${model}" error (${err instanceof Error ? err.message : String(err)}), trying next fallback...`,
      );
      if (cachedWorkingModel === model) {
        cachedWorkingModel = null;
      }
    }
  }

  return null;
}
