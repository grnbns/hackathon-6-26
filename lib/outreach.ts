// lib/outreach.ts — T9: Outreach / outbound activation (PLAN.md §5.7).
//
// draftOutreach(personId)   — sonnet, 3-sentence personalized email citing a real signal,
//                              inviting the person to apply. Stored in `outreach`.
// maybeDraftOutreach(personId) — the ">=70, once" gate: called after every founder-score
//                              recompute; no-ops below threshold or if already drafted.
// sendOutreach(outreachId)  — flips status to 'sent(simulated)' (no side effects otherwise).
// simulateApplication(outreachId) — demo-only bridge: creates an inbound opportunity for the
//                              outreach target from their existing outbound signals, so the
//                              one-funnel property is visibly demonstrated live.

import { randomUUID } from 'node:crypto';
import { getDb } from '@/db';
import { llm } from '@/lib/llm';

const OUTREACH_THRESHOLD = 70;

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

function loadPerson(personId: string): PersonRow {
  const row = getDb()
    .prepare('SELECT id, canonical_name, handles_json, bio, location FROM people WHERE id = ?')
    .get(personId) as PersonRow | undefined;
  if (!row) throw new Error(`outreach: person ${personId} not found`);
  return row;
}

function loadPersonSignals(personId: string): SignalRow[] {
  return getDb()
    .prepare(
      `SELECT id, source, source_ref, signal_type, content, observed_at
         FROM signals WHERE person_id = ? ORDER BY observed_at DESC`
    )
    .all(personId) as SignalRow[];
}

function latestFounderScoreRow(personId: string): { score: number; confidence: number } | undefined {
  return getDb()
    .prepare(`SELECT score, confidence FROM founder_scores WHERE person_id = ? ORDER BY computed_at DESC LIMIT 1`)
    .get(personId) as { score: number; confidence: number } | undefined;
}

function hasExistingOutreach(personId: string): boolean {
  return Boolean(getDb().prepare('SELECT 1 FROM outreach WHERE person_id = ? LIMIT 1').get(personId));
}

function renderSignal(s: SignalRow): string {
  let body = s.content;
  try {
    const parsed = JSON.parse(s.content);
    if (parsed && typeof parsed === 'object') body = JSON.stringify(parsed);
  } catch {
    /* raw text — leave as-is */
  }
  if (body.length > 1200) body = body.slice(0, 1200) + '…';
  return `[signal ${s.id}] (${s.source}/${s.signal_type}, ${s.source_ref})\n${body}`;
}

interface OutreachLlm {
  draft_md: string; // exactly 3 sentences
  cited_signal_id: string;
}

const OUTREACH_SYSTEM = `You write short cold-outreach emails to builders a venture fund discovered via public signals (GitHub, Hacker News, arXiv) — this is an invitation to apply, not an investment offer or a guarantee of funding.

Write EXACTLY 3 sentences:
1. Name their specific, real work by citing one concrete detail drawn from the signals (a repo, a post, a paper) — no generic flattery.
2. Say in one honest sentence why it caught the fund's attention.
3. Invite them to apply, making clear this is an invitation to be considered, not an offer.

Only reference details that are actually present in the signals given — never invent a project, metric, or detail. This is cold outreach, not cold investment.`;

const OUTREACH_SCHEMA = `{"draft_md": string (exactly 3 sentences, plain text), "cited_signal_id": string (the signal ID the concrete detail in sentence 1 came from)}`;

export interface OutreachResult {
  id: string;
  personId: string;
  draftMd: string;
  citedSignalId: string;
}

/** §5.7: sonnet writes the draft over ALL of the person's signals. Inserts one `outreach` row. */
export async function draftOutreach(personId: string): Promise<OutreachResult> {
  const person = loadPerson(personId);
  const signals = loadPersonSignals(personId);
  const fs = latestFounderScoreRow(personId);

  const prompt = [
    `PERSON: ${person.canonical_name}`,
    `Location: ${person.location ?? 'unknown'}`,
    `Bio: ${person.bio ?? 'none provided'}`,
    fs ? `Founder Score: ${fs.score}/100 (confidence ${fs.confidence})` : 'Founder Score: not yet computed',
    '',
    `SIGNALS (${signals.length}) — pick ONE concrete, specific detail to cite:`,
    signals.length ? signals.map(renderSignal).join('\n\n') : '(no signals on record)',
  ].join('\n');

  const out = await llm<OutreachLlm>({
    model: 'sonnet',
    system: OUTREACH_SYSTEM,
    prompt,
    schemaDescription: OUTREACH_SCHEMA,
    step: 'outreach',
    maxTokens: 600,
  });

  const id = randomUUID();
  const draftMd = out.draft_md ?? '';
  getDb()
    .prepare(
      `INSERT INTO outreach (id, person_id, opportunity_id, draft_md, status, created_at) VALUES (?,?,?,?,?,?)`
    )
    .run(id, personId, null, draftMd, 'draft', new Date().toISOString());

  return { id, personId, draftMd, citedSignalId: out.cited_signal_id ?? '' };
}

/**
 * The ">=70, exactly once" gate. Call after any founder-score recompute for an outbound
 * person — no-ops below threshold or once a draft already exists for them.
 */
export async function maybeDraftOutreach(personId: string): Promise<OutreachResult | null> {
  const fs = latestFounderScoreRow(personId);
  if (!fs || fs.score < OUTREACH_THRESHOLD) return null;
  if (hasExistingOutreach(personId)) return null;
  return draftOutreach(personId);
}

export function sendOutreach(outreachId: string): { id: string; status: string } {
  const db = getDb();
  const row = db.prepare('SELECT id FROM outreach WHERE id = ?').get(outreachId) as { id: string } | undefined;
  if (!row) throw new Error(`outreach: ${outreachId} not found`);
  db.prepare(`UPDATE outreach SET status = 'sent(simulated)' WHERE id = ?`).run(outreachId);
  return { id: outreachId, status: 'sent(simulated)' };
}

/** Best-effort company name/one-liner for the simulated-application bridge, from real signals. */
function bestCompanySeed(personId: string, fallbackName: string): { name: string; oneLiner: string | null } {
  const db = getDb();
  const repo = db
    .prepare(
      `SELECT content FROM signals WHERE person_id = ? AND source = 'github' AND signal_type = 'repo' ORDER BY observed_at DESC LIMIT 1`
    )
    .get(personId) as { content: string } | undefined;
  if (repo) {
    try {
      const c = JSON.parse(repo.content) as { name?: string; description?: string | null };
      if (c.name) return { name: c.name.split('/').pop() || c.name, oneLiner: c.description ?? null };
    } catch {
      /* ignore */
    }
  }
  const hn = db
    .prepare(`SELECT content FROM signals WHERE person_id = ? AND source = 'hackernews' ORDER BY observed_at DESC LIMIT 1`)
    .get(personId) as { content: string } | undefined;
  if (hn) {
    try {
      const c = JSON.parse(hn.content) as { title?: string };
      if (c.title) return { name: c.title, oneLiner: null };
    } catch {
      /* ignore */
    }
  }
  const paper = db
    .prepare(`SELECT content FROM signals WHERE person_id = ? AND source = 'arxiv' ORDER BY observed_at DESC LIMIT 1`)
    .get(personId) as { content: string } | undefined;
  if (paper) {
    try {
      const c = JSON.parse(paper.content) as { title?: string };
      if (c.title) return { name: c.title, oneLiner: null };
    } catch {
      /* ignore */
    }
  }
  return { name: `${fallbackName}'s project`, oneLiner: null };
}

export interface SimulateApplicationResult {
  opportunityId: string;
  personId: string;
  companyId: string;
}

/**
 * Demo-only bridge (§5.7): "Simulate: founder applies" on an outreach row creates a real
 * inbound opportunity for that person from their existing (outbound) signals — proving the
 * one-funnel property live, without altering the person's real outreach status.
 */
export function simulateApplication(outreachId: string): SimulateApplicationResult {
  const db = getDb();
  const outreach = db.prepare('SELECT id, person_id FROM outreach WHERE id = ?').get(outreachId) as
    | { id: string; person_id: string }
    | undefined;
  if (!outreach) throw new Error(`outreach: ${outreachId} not found`);

  const person = loadPerson(outreach.person_id);
  const seed = bestCompanySeed(outreach.person_id, person.canonical_name);

  const now = new Date().toISOString();
  const companyId = randomUUID();
  const opportunityId = randomUUID();

  db.prepare(
    `INSERT INTO companies (id, name, one_liner, sector, geography, stage, url, created_at) VALUES (?,?,?,?,?,?,?,?)`
  ).run(companyId, seed.name, seed.oneLiner, null, person.location, null, null, now);

  db.prepare(
    `INSERT INTO opportunities (id, company_id, person_id, track, status, first_signal_at, created_at) VALUES (?,?,?,?,?,?,?)`
  ).run(opportunityId, companyId, outreach.person_id, 'inbound', 'new', now, now);

  return { opportunityId, personId: outreach.person_id, companyId };
}
