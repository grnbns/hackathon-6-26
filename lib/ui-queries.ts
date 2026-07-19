// lib/ui-queries.ts — read helpers for the experience layer (T8). Server-only.
// Ranking is display-only ordering (thesis-fit, then Founder axis, then Idea-vs-Market),
// computed in SQL — never a merged/averaged number (§5.3).
import { getDb } from '@/db';

export interface PipelineRow {
  id: string;
  company_name: string | null;
  person_id: string | null;
  person_name: string | null;
  sector: string | null;
  geography: string | null;
  location: string | null;
  track: string;
  status: string;
  decision: string | null;
  first_signal_at: string;
  decided_at: string | null;
  axis_founder: string | null;
  axis_founder_trend: string | null;
  axis_market: string | null;
  axis_market_trend: string | null;
  axis_idea: string | null;
  axis_idea_trend: string | null;
  founder_score: number | null;
  founder_confidence: number | null;
  trust_flags: number;
  cold_start: number;
  on_thesis: number;
}

const AXIS_SUB = (axis: string, col: string) =>
  `(SELECT ${col} FROM axis_scores a WHERE a.opportunity_id = o.id AND a.axis = '${axis}' ORDER BY a.computed_at DESC LIMIT 1)`;

export function getActiveThesis() {
  return getDb()
    .prepare(`SELECT * FROM theses WHERE is_active = 1 ORDER BY rowid DESC LIMIT 1`)
    .get() as
    | {
        id: string;
        name: string;
        sectors_json: string;
        stages_json: string;
        geographies_json: string;
        check_size: string | null;
        ownership_target: string | null;
        risk_appetite: string | null;
      }
    | undefined;
}

export function getPipeline(): PipelineRow[] {
  const thesis = getActiveThesis();
  let sectors: string[] = [];
  try {
    sectors = thesis ? (JSON.parse(thesis.sectors_json) as string[]) : [];
  } catch {
    sectors = [];
  }
  // Thesis-fit rank: does the company sector overlap any thesis sector token?
  // Tokens are inlined as escaped SQL literals (they come from thesis config, not user input),
  // which keeps the (repeated) fit expression free of positional params.
  const tokens = sectors.map((s) => s.toLowerCase().split(' ')[0].replace(/[^a-z0-9]/g, ''));
  const fitExpr =
    tokens.length > 0
      ? `CASE WHEN ${tokens.map((t) => `LOWER(c.sector) LIKE '%${t}%'`).join(' OR ')} THEN 1 ELSE 0 END`
      : `0`;

  const sql = `
    SELECT o.id, c.name AS company_name, o.person_id, p.canonical_name AS person_name,
           c.sector, c.geography, p.location, o.track, o.status, o.decision,
           o.first_signal_at, o.decided_at,
           ${AXIS_SUB('founder', 'rating')} AS axis_founder,
           ${AXIS_SUB('founder', 'trend')} AS axis_founder_trend,
           ${AXIS_SUB('market', 'rating')} AS axis_market,
           ${AXIS_SUB('market', 'trend')} AS axis_market_trend,
           ${AXIS_SUB('idea_vs_market', 'rating')} AS axis_idea,
           ${AXIS_SUB('idea_vs_market', 'trend')} AS axis_idea_trend,
           (SELECT score FROM founder_scores fs WHERE fs.person_id = o.person_id ORDER BY fs.computed_at DESC LIMIT 1) AS founder_score,
           (SELECT confidence FROM founder_scores fs WHERE fs.person_id = o.person_id ORDER BY fs.computed_at DESC LIMIT 1) AS founder_confidence,
           (SELECT COUNT(*) FROM claims cl WHERE cl.opportunity_id = o.id AND cl.trust_label = 'contradicted') AS trust_flags,
           ${fitExpr} AS on_thesis
      FROM opportunities o
      LEFT JOIN companies c ON o.company_id = c.id
      LEFT JOIN people p ON o.person_id = p.id
     ORDER BY
       ${fitExpr} DESC,
       CAST(${AXIS_SUB('founder', 'rating')} AS REAL) DESC,
       CAST(${AXIS_SUB('idea_vs_market', 'rating')} AS REAL) DESC,
       o.first_signal_at DESC
  `;
  const rows = getDb().prepare(sql).all() as (Omit<PipelineRow, 'cold_start'> & { founder_confidence: number | null })[];

  return rows.map((r) => ({
    ...r,
    cold_start: r.founder_confidence != null && r.founder_confidence <= 0.5 ? 1 : 0,
  })) as PipelineRow[];
}

export function pipelineStats() {
  const db = getDb();
  const total = (db.prepare('SELECT COUNT(*) c FROM opportunities').get() as { c: number }).c;
  const decided = (db.prepare("SELECT COUNT(*) c FROM opportunities WHERE status = 'decided'").get() as { c: number }).c;
  const invested = (db.prepare("SELECT COUNT(*) c FROM opportunities WHERE decision = 'invest'").get() as { c: number }).c;
  const flags = (db.prepare("SELECT COUNT(*) c FROM claims WHERE trust_label = 'contradicted'").get() as { c: number }).c;
  const people = (db.prepare('SELECT COUNT(*) c FROM people').get() as { c: number }).c;
  return { total, decided, invested, flags, people };
}

export interface OppDetail {
  id: string;
  company_id: string | null;
  person_id: string | null;
  company_name: string | null;
  one_liner: string | null;
  sector: string | null;
  geography: string | null;
  stage: string | null;
  url: string | null;
  person_name: string | null;
  bio: string | null;
  location: string | null;
  track: string;
  status: string;
  decision: string | null;
  first_signal_at: string;
  decided_at: string | null;
}

export function getOpportunity(id: string): OppDetail | undefined {
  return getDb()
    .prepare(
      `SELECT o.id, o.company_id, o.person_id, c.name AS company_name, c.one_liner, c.sector, c.geography, c.stage, c.url,
              p.canonical_name AS person_name, p.bio, p.location, o.track, o.status, o.decision, o.first_signal_at, o.decided_at
         FROM opportunities o
         LEFT JOIN companies c ON o.company_id = c.id
         LEFT JOIN people p ON o.person_id = p.id
        WHERE o.id = ?`
    )
    .get(id) as OppDetail | undefined;
}

export function getAxisScores(id: string) {
  return getDb()
    .prepare(
      `SELECT axis, rating, trend, rationale FROM axis_scores a
        WHERE opportunity_id = ?
          AND computed_at = (SELECT MAX(computed_at) FROM axis_scores b WHERE b.opportunity_id = a.opportunity_id AND b.axis = a.axis)`
    )
    .all(id) as { axis: string; rating: string; trend: string | null; rationale: string | null }[];
}

export function getFounderHistory(personId: string | null) {
  if (!personId) return [];
  return getDb()
    .prepare(`SELECT score, confidence, rationale, computed_at FROM founder_scores WHERE person_id = ? ORDER BY computed_at ASC`)
    .all(personId) as { score: number; confidence: number; rationale: string | null; computed_at: string }[];
}

export interface ClaimRow {
  id: string;
  claim_text: string;
  category: string;
  trust_score: number | null;
  trust_label: string | null;
  evidence_signal_ids_json: string;
  contradiction_note: string | null;
}

export function getClaims(id: string): ClaimRow[] {
  return getDb()
    .prepare(`SELECT * FROM claims WHERE opportunity_id = ? ORDER BY (trust_label = 'contradicted') DESC, rowid ASC`)
    .all(id) as ClaimRow[];
}

export function getSignalsByIds(ids: string[]) {
  if (ids.length === 0) return new Map<string, { id: string; source: string; source_ref: string; signal_type: string; content: string }>();
  const rows = getDb()
    .prepare(`SELECT id, source, source_ref, signal_type, content FROM signals WHERE id IN (${ids.map(() => '?').join(',')})`)
    .all(...ids) as { id: string; source: string; source_ref: string; signal_type: string; content: string }[];
  return new Map(rows.map((r) => [r.id, r]));
}

export function getMemo(id: string) {
  return getDb()
    .prepare(`SELECT content_md, recommendation, created_at FROM memos WHERE opportunity_id = ? ORDER BY created_at DESC LIMIT 1`)
    .get(id) as { content_md: string; recommendation: string | null; created_at: string } | undefined;
}

export function getTrace(id: string) {
  return getDb()
    .prepare(`SELECT step, model, prompt, response, created_at FROM reasoning_log WHERE opportunity_id = ? ORDER BY created_at ASC`)
    .all(id) as { step: string; model: string; prompt: string; response: string; created_at: string }[];
}

export function getOutreach() {
  const rows = getDb()
    .prepare(
      `SELECT ot.id, ot.person_id, ot.draft_md, ot.status, ot.created_at, p.canonical_name AS person_name, p.handles_json,
              (SELECT score FROM founder_scores fs WHERE fs.person_id = ot.person_id ORDER BY fs.computed_at DESC LIMIT 1) AS founder_score
         FROM outreach ot LEFT JOIN people p ON ot.person_id = p.id ORDER BY ot.created_at DESC`
    )
    .all() as { id: string; person_id: string; draft_md: string; status: string; created_at: string; person_name: string | null; founder_score: number | null; handles_json: string | null }[];
  return rows.map((r) => {
    let email: string | null = null;
    try {
      email = r.handles_json ? JSON.parse(r.handles_json).email ?? null : null;
    } catch {
      /* ignore */
    }
    return { ...r, email };
  });
}

export function sourcingStats() {
  const db = getDb();
  const bySource = db
    .prepare(`SELECT source, COUNT(*) c FROM signals GROUP BY source ORDER BY c DESC`)
    .all() as { source: string; c: number }[];
  // "Discovered, not yet in the pipeline" — excludes anyone who already has an opportunity
  // (they're a deal now, not an undiscovered builder), matching recentOutboundPeople() below.
  const outboundPeople = (
    db
      .prepare(
        `SELECT COUNT(DISTINCT s.person_id) c FROM signals s
          WHERE s.source IN ('github','hackernews','arxiv') AND s.person_id IS NOT NULL
            AND NOT EXISTS (SELECT 1 FROM opportunities o WHERE o.person_id = s.person_id)`
      )
      .get() as { c: number }
  ).c;
  const totalSignals = (db.prepare('SELECT COUNT(*) c FROM signals').get() as { c: number }).c;
  return { bySource, outboundPeople, totalSignals };
}

// "Discovered builders" — real people found via public-signal scans who have NOT yet become
// an opportunity (applied, or been fast-tracked via "Simulate: founder applies"). Someone with
// an opportunities row is already a deal in the Pipeline, not an undiscovered builder to reach
// out to — excluding them here is what keeps this list honest (no dummy/portfolio founders
// leaking into "people we haven't contacted yet").
export function recentOutboundPeople() {
  return getDb()
    .prepare(
      `SELECT p.id, p.canonical_name, p.location, p.handles_json,
              (SELECT score FROM founder_scores fs WHERE fs.person_id = p.id ORDER BY fs.computed_at DESC LIMIT 1) AS founder_score,
              (SELECT confidence FROM founder_scores fs WHERE fs.person_id = p.id ORDER BY fs.computed_at DESC LIMIT 1) AS founder_confidence,
              (SELECT COUNT(*) FROM signals s WHERE s.person_id = p.id) AS signal_count
         FROM people p
        WHERE EXISTS (SELECT 1 FROM signals s WHERE s.person_id = p.id AND s.source IN ('github','hackernews','arxiv'))
          AND NOT EXISTS (SELECT 1 FROM opportunities o WHERE o.person_id = p.id)
        ORDER BY founder_score DESC NULLS LAST
        LIMIT 12`
    )
    .all() as { id: string; canonical_name: string; location: string | null; handles_json: string; founder_score: number | null; founder_confidence: number | null; signal_count: number }[];
}

export function getPerson(personId: string) {
  return getDb().prepare(`SELECT id, canonical_name, handles_json, bio, location, created_at FROM people WHERE id = ?`).get(personId) as
    | { id: string; canonical_name: string; handles_json: string; bio: string | null; location: string | null; created_at: string }
    | undefined;
}

export function getPersonSignals(personId: string) {
  return getDb()
    .prepare(
      `SELECT id, source, source_ref, signal_type, content, observed_at FROM signals WHERE person_id = ? ORDER BY observed_at DESC`
    )
    .all(personId) as { id: string; source: string; source_ref: string; signal_type: string; content: string; observed_at: string }[];
}
