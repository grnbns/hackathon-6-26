import Anthropic from '@anthropic-ai/sdk';
import { randomUUID } from 'node:crypto';
import { getDb } from '@/db';

const MODELS = {
  sonnet: 'claude-sonnet-5',
  haiku: 'claude-haiku-4-5-20251001',
} as const;

export type LlmModel = keyof typeof MODELS;

let _client: Anthropic | null = null;
function client(): Anthropic {
  if (_client) return _client;
  _client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  return _client;
}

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

/**
 * All LLM calls go through this module. Forces JSON output via a passed-in schema
 * description and writes every call's prompt+response to reasoning_log.
 */
export async function llm<T = unknown>(args: LlmCallArgs): Promise<T> {
  const { model, system, prompt, schemaDescription, opportunityId = null, step, maxTokens = 2048 } = args;

  const fullSystem = [
    system,
    'You must respond with ONLY valid JSON, no prose before or after, matching this shape:',
    schemaDescription,
    EVIDENCE_INSTRUCTION,
  ]
    .filter(Boolean)
    .join('\n\n');

  const response = await client().messages.create({
    model: MODELS[model],
    max_tokens: maxTokens,
    system: fullSystem,
    messages: [{ role: 'user', content: prompt }],
  });

  const textBlock = response.content.find((b): b is Anthropic.TextBlock => b.type === 'text');
  const rawText = textBlock?.text ?? '';

  let parsed: T;
  try {
    parsed = extractJson(rawText) as T;
  } catch (err) {
    throw new Error(`llm(): failed to parse JSON from ${model} response for step "${step}": ${rawText}`);
  }

  const db = getDb();
  db.prepare(
    `INSERT INTO reasoning_log (id, opportunity_id, step, model, prompt, response, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    randomUUID(),
    opportunityId,
    step,
    MODELS[model],
    prompt,
    rawText,
    new Date().toISOString()
  );

  return parsed;
}
