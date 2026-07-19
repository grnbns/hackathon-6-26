// lib/builderSummary.ts — on-demand LLM synthesis of a sourced builder's traits/projects/
// history for the Sourcing "builder detail" view. Generated lazily (page load), not
// persisted — the dev replay cache in lib/llm.ts already makes repeated views in dev free.

import { getDb } from '@/db';
import { llm } from '@/lib/llm';

interface SignalRow {
  id: string;
  source: string;
  source_ref: string;
  signal_type: string;
  content: string;
  observed_at: string;
}

interface PersonRow {
  id: string;
  canonical_name: string;
  handles_json: string;
  bio: string | null;
  location: string | null;
}

function loadPerson(personId: string): PersonRow | undefined {
  return getDb()
    .prepare('SELECT id, canonical_name, handles_json, bio, location FROM people WHERE id = ?')
    .get(personId) as PersonRow | undefined;
}

function loadSignals(personId: string): SignalRow[] {
  return getDb()
    .prepare(`SELECT id, source, source_ref, signal_type, content, observed_at FROM signals WHERE person_id = ? ORDER BY observed_at DESC`)
    .all(personId) as SignalRow[];
}

function renderSignal(s: SignalRow): string {
  let body = s.content;
  try {
    const parsed = JSON.parse(s.content);
    if (parsed && typeof parsed === 'object') body = JSON.stringify(parsed);
  } catch {
    /* raw text — leave as-is */
  }
  if (body.length > 1000) body = body.slice(0, 1000) + '…';
  return `[signal ${s.id}] (${s.source}/${s.signal_type}, ${s.source_ref}, ${s.observed_at})\n${body}`;
}

export interface BuilderSummary {
  traits: string[]; // short, evidence-tagged personal/professional traits
  notableProjects: { name: string; description: string; evidence: string }[];
  historyNote: string; // 1-2 sentence synthesis of their trajectory over time
}

const SYSTEM = `You summarize a builder's public footprint (GitHub, Hacker News, arXiv signals) for a venture investor deciding whether to reach out. Only state what the signals actually show — never invent projects, roles, or metrics. Every trait and project must be tagged with the signal ID it came from, or "inference" if it's a reasonable synthesis rather than a stated fact.`;

const SCHEMA = `{"traits": string[] (3-6 short evidence-tagged bullets on background/domain expertise/notable prior work, each ending in "(signal <id>)" or "(inference)"), "notable_projects": [{"name": string, "description": string, "evidence": string (signal ID or "inference")}] (0-4 items), "history_note": string (1-2 sentences synthesizing their trajectory over time)}`;

interface BuilderSummaryLlm {
  traits: string[];
  notable_projects: { name: string; description: string; evidence: string }[];
  history_note: string;
}

export async function generateBuilderSummary(personId: string): Promise<BuilderSummary | null> {
  const person = loadPerson(personId);
  if (!person) return null;
  const signals = loadSignals(personId);
  if (signals.length === 0) return null;

  const prompt = [
    `PERSON: ${person.canonical_name}`,
    `Location: ${person.location ?? 'unknown'}`,
    `Bio: ${person.bio ?? 'none provided'}`,
    '',
    `SIGNALS (${signals.length}):`,
    signals.map(renderSignal).join('\n\n').slice(0, 10000),
  ].join('\n');

  const out = await llm<BuilderSummaryLlm>({
    model: 'sonnet',
    system: SYSTEM,
    prompt,
    schemaDescription: SCHEMA,
    step: 'builder_summary',
    maxTokens: 1500,
  });

  return {
    traits: Array.isArray(out.traits) ? out.traits : [],
    notableProjects: Array.isArray(out.notable_projects) ? out.notable_projects : [],
    historyNote: out.history_note ?? '',
  };
}
