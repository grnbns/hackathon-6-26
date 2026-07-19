import { randomUUID } from 'node:crypto';
import { getDb } from '@/db';

// Provider: OpenAI (Chat Completions API). Every other module still calls llm({model: 'sonnet'
// | 'haiku', ...}) exactly as before — this is the only file that knows which provider is
// behind those names, so swapping providers again later is a single-file change.
const MODELS = {
  sonnet: process.env.OPENAI_MODEL_SONNET || 'gpt-4o',
  haiku: process.env.OPENAI_MODEL_HAIKU || 'gpt-4o-mini',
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

interface OpenAiChatResponse {
  choices?: {
    message?: { content?: string | null };
    finish_reason?: string;
  }[];
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** 429s may carry a `retry-after` header (seconds); fall back to exponential backoff. */
function parseRetryAfterSeconds(res: Response): number | null {
  const header = res.headers.get('retry-after');
  if (!header) return null;
  const n = Number(header);
  return Number.isFinite(n) ? n : null;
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
  const { model, system, prompt, schemaDescription, opportunityId = null, step, maxTokens: requestedMaxTokens = 2048 } = args;
  // gpt-4o / gpt-4o-mini cap completion tokens at 16384 — clamp so a caller requesting more
  // (e.g. the validator step's 20000) doesn't hard-fail with an OpenAI 400.
  const maxTokens = Math.min(requestedMaxTokens, 16384);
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

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error('llm(): OPENAI_API_KEY is not set. Get a key at https://platform.openai.com/api-keys and add it to .env.local');
  }

  const fullSystem = [
    system,
    'You must respond with ONLY valid JSON, no prose before or after, matching this shape:',
    schemaDescription,
    EVIDENCE_INSTRUCTION,
  ]
    .filter(Boolean)
    .join('\n\n');

  const url = 'https://api.openai.com/v1/chat/completions';
  const body = JSON.stringify({
    model: modelId,
    messages: [
      { role: 'system', content: fullSystem },
      { role: 'user', content: prompt },
    ],
    max_tokens: maxTokens,
    temperature: 0.4,
    response_format: { type: 'json_object' },
  });

  let res: Response | undefined;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body,
    });
    if (res.status !== 429) break;
    if (attempt === MAX_RETRIES) break;
    const suggested = parseRetryAfterSeconds(res);
    const backoffSeconds = suggested ?? Math.min(2 ** attempt, 30);
    await sleep((backoffSeconds + 0.5) * 1000);
  }

  if (!res!.ok) {
    const errBody = await res!.text();
    throw new Error(`llm(): OpenAI API error ${res!.status} for step "${step}": ${errBody}`);
  }

  const data = (await res!.json()) as OpenAiChatResponse;
  const rawText = data.choices?.[0]?.message?.content ?? '';
  const finishReason = data.choices?.[0]?.finish_reason;

  let parsed: T;
  try {
    parsed = extractJson(rawText) as T;
  } catch (err) {
    throw new Error(
      `llm(): failed to parse JSON from ${modelId} response for step "${step}" (finish_reason: ${finishReason}): ${rawText}`
    );
  }

  const db = getDb();
  db.prepare(
    `INSERT INTO reasoning_log (id, opportunity_id, step, model, prompt, response, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(randomUUID(), opportunityId, step, modelId, prompt, rawText, new Date().toISOString());

  return parsed;
}
