import { randomUUID } from 'node:crypto';
import { getDb } from '@/db';

// Provider: Google Gemini (free tier via AI Studio) — swapped in from Claude to stop burning
// paid credits. Interface is unchanged: every other module still calls llm({model: 'sonnet'|
// 'haiku', ...}) exactly as before, so this is the only file that had to move.
const MODELS = {
  // Picked empirically: this project's free-tier quota is 0 for older generations (2.0/2.5)
  // and the "-latest" alias resolves to gemini-3.5-flash, which free-tiers at only 5 req/min
  // — too tight for this app's parallel axis/claim scoring. These two held up under a 6-10
  // concurrent-request burst test with zero 429s. Override via env if your key's quota differs.
  sonnet: process.env.GEMINI_MODEL_SONNET || 'gemini-3-flash-preview',
  haiku: process.env.GEMINI_MODEL_HAIKU || 'gemini-3.1-flash-lite',
} as const;

export type LlmModel = keyof typeof MODELS;

export interface LlmCallArgs {
  model: LlmModel;
  system?: string;
  prompt: string;
  /** Plain-English description of the required JSON shape, injected into the prompt. */
  schemaDescription: string;
  /** reasoning_log linkage */
  opportunityId?: string | null;
  step: string;
  maxTokens?: number;
}

const EVIDENCE_INSTRUCTION =
  'Cite the signal IDs you relied on. If evidence is missing, lower your confidence and say ' +
  'what is missing — do not invent facts.';

function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : text;
  return JSON.parse(candidate.trim());
}

interface GeminiResponse {
  candidates?: {
    content?: { parts?: { text?: string }[] };
    finishReason?: string;
  }[];
  promptFeedback?: { blockReason?: string };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Free-tier 429s carry a suggested retryDelay (e.g. "31s") — parse it if present. */
function parseRetryDelaySeconds(errBody: string): number | null {
  const match = errBody.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/);
  return match ? Number(match[1]) : null;
}

const MAX_RETRIES = 4;

// Dev-only replay cache: reasoning_log already stores every prompt+response ever produced
// for (model, step, prompt). Re-running the same fixture/scan/apply during iteration is the
// single biggest source of burned quota, so replay an identical prior call instead of paying
// for it again. Defaults on outside production; set LLM_DEV_CACHE=0 to force live calls (e.g.
// for a real demo run), or LLM_DEV_CACHE=1 to force it on even in a production build.
function devCacheEnabled(): boolean {
  const v = process.env.LLM_DEV_CACHE;
  if (v == null) return process.env.NODE_ENV !== 'production';
  return v === '1' || v.toLowerCase() === 'true';
}

function readCachedResponse(modelId: string, step: string, prompt: string): string | null {
  const row = getDb()
    .prepare(
      `SELECT response FROM reasoning_log WHERE model = ? AND step = ? AND prompt = ? ORDER BY created_at DESC LIMIT 1`
    )
    .get(modelId, step, prompt) as { response: string } | undefined;
  return row?.response ?? null;
}

/**
 * All LLM calls go through this module. Forces JSON output via a passed-in schema
 * description and writes every call's prompt+response to reasoning_log.
 */
export async function llm<T = unknown>(args: LlmCallArgs): Promise<T> {
  const { model, system, prompt, schemaDescription, opportunityId = null, step, maxTokens = 2048 } = args;
  const modelId = MODELS[model];

  if (devCacheEnabled()) {
    const cached = readCachedResponse(modelId, step, prompt);
    if (cached) {
      try {
        const parsed = extractJson(cached) as T;
        console.log(`[llm cache hit] step="${step}" model="${modelId}" — replayed logged response, no API call made`);
        return parsed;
      } catch {
        // cached response no longer parses (e.g. a schema change) — fall through to a live call
      }
    }
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('llm(): GEMINI_API_KEY is not set. Get a free key at https://aistudio.google.com/apikey and add it to .env.local');
  }

  const fullSystem = [
    system,
    'You must respond with ONLY valid JSON, no prose before or after, matching this shape:',
    schemaDescription,
    EVIDENCE_INSTRUCTION,
  ]
    .filter(Boolean)
    .join('\n\n');

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${apiKey}`;
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: fullSystem }] },
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      maxOutputTokens: maxTokens,
      responseMimeType: 'application/json',
      temperature: 0.4,
      // Disable extended "thinking" so the whole token budget goes to the JSON answer.
      thinkingConfig: { thinkingBudget: 0 },
    },
  });

  let res: Response | undefined;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
    if (res.status !== 429) break;
    if (attempt === MAX_RETRIES) break;
    const errBody = await res.text();
    const suggested = parseRetryDelaySeconds(errBody);
    const backoffSeconds = suggested ?? Math.min(2 ** attempt, 30);
    await sleep((backoffSeconds + 0.5) * 1000);
  }

  if (!res!.ok) {
    const errBody = await res!.text();
    throw new Error(`llm(): Gemini API error ${res!.status} for step "${step}": ${errBody}`);
  }

  const data = (await res!.json()) as GeminiResponse;

  if (data.promptFeedback?.blockReason) {
    throw new Error(`llm(): Gemini blocked the prompt for step "${step}": ${data.promptFeedback.blockReason}`);
  }

  const rawText = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  const finishReason = data.candidates?.[0]?.finishReason;

  let parsed: T;
  try {
    parsed = extractJson(rawText) as T;
  } catch (err) {
    throw new Error(
      `llm(): failed to parse JSON from ${modelId} response for step "${step}" (finishReason: ${finishReason}): ${rawText}`
    );
  }

  const db = getDb();
  db.prepare(
    `INSERT INTO reasoning_log (id, opportunity_id, step, model, prompt, response, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(randomUUID(), opportunityId, step, modelId, prompt, rawText, new Date().toISOString());

  return parsed;
}
