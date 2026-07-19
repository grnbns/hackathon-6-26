// lib/memo.ts — T6: Memo + Decision (PLAN.md §5.5).
//
// generateMemo(opportunityId) — sonnet. Inputs: axis scores, claims with trust labels,
// founder score, thesis. Output markdown with EXACTLY 7 sections in order (see below).
// decideOpportunity(opportunityId, decision) — stamps decided_at; the "decision clock".
//
// The 7 required sections are enforced structurally: the LLM returns JSON with one field
// per section, and this module assembles the markdown itself — so section presence/order
// can never depend on the model reliably formatting headers.

import { randomUUID } from 'node:crypto';
import { getDb } from '@/db';
import { llm } from '@/lib/llm';

// ---------------------------------------------------------------------------
// Row types + local loaders (kept local — no shared module edits, per task isolation)
// ---------------------------------------------------------------------------

interface OpportunityRow {
  id: string;
  company_id: string | null;
  person_id: string | null;
  track: string;
  status: string;
  first_signal_at: string;
  decided_at: string | null;
  decision: string | null;
}

interface CompanyRow {
  id: string;
  name: string;
  one_liner: string | null;
  sector: string | null;
  geography: string | null;
  stage: string | null;
  url: string | null;
}

interface PersonRow {
  id: string;
  canonical_name: string;
  bio: string | null;
  location: string | null;
}

interface AxisScoreRow {
  axis: string;
  rating: string;
  trend: string | null;
  rationale: string | null;
}

interface ClaimRow {
  id: string;
  claim_text: string;
  category: string;
  trust_score: number | null;
  trust_label: string | null;
  contradiction_note: string | null;
}

interface FounderScoreRow {
  score: number;
  confidence: number;
  rationale: string | null;
  computed_at: string;
}

interface ThesisRow {
  name: string;
  sectors_json: string;
  stages_json: string;
  geographies_json: string;
  check_size: string | null;
  ownership_target: string | null;
  risk_appetite: string | null;
}

function loadOpportunity(opportunityId: string): OpportunityRow {
  const row = getDb()
    .prepare(
      `SELECT id, company_id, person_id, track, status, first_signal_at, decided_at, decision
         FROM opportunities WHERE id = ?`
    )
    .get(opportunityId) as OpportunityRow | undefined;
  if (!row) throw new Error(`memo: opportunity ${opportunityId} not found`);
  return row;
}

function loadCompany(companyId: string | null): CompanyRow | null {
  if (!companyId) return null;
  return (
    (getDb()
      .prepare('SELECT id, name, one_liner, sector, geography, stage, url FROM companies WHERE id = ?')
      .get(companyId) as CompanyRow | undefined) ?? null
  );
}

function loadPerson(personId: string | null): PersonRow | null {
  if (!personId) return null;
  return (
    (getDb()
      .prepare('SELECT id, canonical_name, bio, location FROM people WHERE id = ?')
      .get(personId) as PersonRow | undefined) ?? null
  );
}

function loadAxisScores(opportunityId: string): AxisScoreRow[] {
  return getDb()
    .prepare(
      `SELECT axis, rating, trend, rationale FROM axis_scores
        WHERE opportunity_id = ? ORDER BY computed_at ASC`
    )
    .all(opportunityId) as AxisScoreRow[];
}

/** Ordered (insertion order) so claim numbers (#1, #2, ...) are stable across calls. */
function loadClaims(opportunityId: string): ClaimRow[] {
  return getDb()
    .prepare(
      `SELECT id, claim_text, category, trust_score, trust_label, contradiction_note
         FROM claims WHERE opportunity_id = ? ORDER BY rowid ASC`
    )
    .all(opportunityId) as ClaimRow[];
}

function loadFounderScore(personId: string | null): FounderScoreRow | null {
  if (!personId) return null;
  return (
    (getDb()
      .prepare(
        `SELECT score, confidence, rationale, computed_at FROM founder_scores
          WHERE person_id = ? ORDER BY computed_at DESC LIMIT 1`
      )
      .get(personId) as FounderScoreRow | undefined) ?? null
  );
}

function loadActiveThesis(): ThesisRow | null {
  return (
    (getDb()
      .prepare(
        `SELECT name, sectors_json, stages_json, geographies_json, check_size,
                ownership_target, risk_appetite
           FROM theses WHERE is_active = 1 ORDER BY rowid DESC LIMIT 1`
      )
      .get() as ThesisRow | undefined) ?? null
  );
}

function jsonList(json: string): string {
  try {
    const arr = JSON.parse(json);
    return Array.isArray(arr) && arr.length ? arr.join(', ') : 'any';
  } catch {
    return 'any';
  }
}

// ---------------------------------------------------------------------------
// generateMemo — sonnet, structured JSON in -> assembled markdown out
// ---------------------------------------------------------------------------

export type NumberedClaim = ClaimRow & { n: number };

interface SwotBullets {
  strengths: string[];
  weaknesses: string[];
  opportunities: string[];
  threats: string[];
}

interface MemoLlm {
  company_snapshot: string; // one paragraph
  investment_hypotheses: string[]; // bullets
  swot: SwotBullets; // evidence-tagged bullets (cite claim #N or signal id or "assumption")
  problem_and_product: string;
  traction_and_kpis: string; // every number annotated [claim #N, trust: X]
  gaps_and_unknowns: string[]; // missing data flagged, never invented
  recommendation: {
    decision: 'INVEST $100K' | 'PASS';
    reasons: string[]; // 2-3 load-bearing reasons
    flip_fact: string; // single new fact that would flip the decision
  };
}

const MEMO_SYSTEM = `You are a venture analyst writing a detailed, evidence-dense investment memo for one opportunity, from axis scores, per-claim trust labels, the persistent Founder Score, and the fund's thesis. Analysts reading this memo should not need to go back to the raw signals — every section must be specific and load-bearing, not generic boilerplate that could apply to any startup.

SECTION-BY-SECTION REQUIREMENTS:
- company_snapshot: ONE paragraph covering all four of: the market size (cite a number if the signals give one, otherwise state it's not disclosed), the structural problem being solved, why it's urgent NOW (timing), and how the product concretely solves it. Do not just restate the one-liner.
- investment_hypotheses: explicit "why we want to invest" bullets. Cover each of these dimensions as its own bullet where evidence supports it (skip a dimension only if there is truly nothing to say, don't pad it): team quality, market wedge, stickiness/retention mechanics, traction signal, defensibility (moat), expansion path. Each bullet must cite its evidence tag.
- swot: strengths/weaknesses/opportunities/threats, each as SHORT evidence-backed bullets — no vague statements like "strong team" without saying why.
- problem_and_product: first state the core problem(s) in plain language a non-expert would understand, THEN walk through the product/process step-by-step (how a user or customer actually goes from problem to solved), not just a feature list.
- traction_and_kpis: explicitly address each of: customer count, ARR/revenue, growth trajectory, unit economics (CAC, sales cycle, churn), usage metrics (e.g. DAU/WAU). For any of these NOT found in the evidence, say so explicitly (e.g. "Churn: not disclosed") rather than omitting it silently — do not invent a number.

HARD RULES (never break these):
- Missing data must be FLAGGED, never invented. If financials, cap table, or any other fact were not disclosed anywhere in the signals, say so explicitly (e.g. "Cap table: not disclosed", "Revenue: not disclosed / pre-revenue"). Do not guess a number that isn't in the evidence.
- In "traction_and_kpis", every concrete number or metric you cite that traces back to a claim MUST be annotated inline with "[claim #N, trust: LABEL]" using the exact claim numbers given to you below. Do not cite a claim number that wasn't given to you.
- In "swot" and "investment_hypotheses", tag every bullet with its evidence: a claim number ("claim #N"), a signal ID, or the literal word "assumption" if it is your own inference.
- Padding is penalized, specificity is rewarded — do not restate the same fact multiple times across sections, and do not fill space with generic statements that aren't backed by the evidence given.
- The three axis scores (founder / market / idea_vs_market) are independent inputs — never average them into a single score anywhere in the memo.
- recommendation.decision must be EXACTLY "INVEST $100K" or "PASS". Give 2-3 load-bearing reasons (the ones that actually drove the call, not a laundry list) and name the single new fact that would flip the decision.`;

const MEMO_SCHEMA = `{
  "company_snapshot": string (one paragraph: market size + structural problem + why urgent now + how the product solves it),
  "investment_hypotheses": string[] (bullets covering team quality, market wedge, stickiness/retention, traction signal, defensibility, expansion path — each ending in its evidence tag),
  "swot": {"strengths": string[], "weaknesses": string[], "opportunities": string[], "threats": string[]} (each bullet ends with its evidence tag: "(claim #N)" | "(signal <id>)" | "(assumption)"),
  "problem_and_product": string (plain-language problem statement, then a step-by-step walkthrough of how the product solves it),
  "traction_and_kpis": string (prose or bullets; MUST explicitly address customer count, ARR/revenue, growth trajectory, unit economics (CAC/sales cycle/churn), and usage metrics — say "not disclosed" for any missing rather than omitting; every metric annotated "[claim #N, trust: LABEL]"),
  "gaps_and_unknowns": string[] (each entry names what's missing, e.g. "Cap table: not disclosed"),
  "recommendation": {"decision": "INVEST $100K" | "PASS", "reasons": string[] (2-3 items), "flip_fact": string (one sentence)}
}`;

function renderClaimsForPrompt(claims: NumberedClaim[]): string {
  if (!claims.length) return '(no claims scored yet)';
  return claims
    .map(
      (c) =>
        `#${c.n} [${c.category}] "${c.claim_text}" — trust_label: ${c.trust_label ?? 'unscored'}, trust_score: ${c.trust_score ?? '?'}${
          c.contradiction_note ? ` — contradiction: ${c.contradiction_note}` : ''
        }`
    )
    .join('\n');
}

function assembleMarkdown(out: MemoLlm): string {
  const bulletBlock = (items: string[]) => (items.length ? items.map((b) => `- ${b}`).join('\n') : '- (none)');
  const swotSection = [
    '**Strengths**',
    bulletBlock(out.swot?.strengths ?? []),
    '',
    '**Weaknesses**',
    bulletBlock(out.swot?.weaknesses ?? []),
    '',
    '**Opportunities**',
    bulletBlock(out.swot?.opportunities ?? []),
    '',
    '**Threats**',
    bulletBlock(out.swot?.threats ?? []),
  ].join('\n');

  const rec = out.recommendation ?? { decision: 'PASS', reasons: [], flip_fact: '' };
  const decision = rec.decision === 'INVEST $100K' ? 'INVEST $100K' : 'PASS';

  return [
    '## 1. Company Snapshot',
    out.company_snapshot || '(not provided)',
    '',
    '## 2. Investment Hypotheses',
    bulletBlock(out.investment_hypotheses ?? []),
    '',
    '## 3. SWOT',
    swotSection,
    '',
    '## 4. Problem & Product',
    out.problem_and_product || '(not provided)',
    '',
    '## 5. Traction & KPIs',
    out.traction_and_kpis || '(not provided)',
    '',
    '## 6. Gaps & Unknowns',
    bulletBlock(out.gaps_and_unknowns ?? []),
    '',
    '## 7. Recommendation',
    `**${decision}**`,
    '',
    bulletBlock(rec.reasons ?? []),
    '',
    `**What would flip this decision:** ${rec.flip_fact || '(not provided)'}`,
  ].join('\n');
}

export interface MemoResult {
  id: string;
  opportunityId: string;
  contentMd: string;
  recommendation: 'INVEST $100K' | 'PASS';
}

/**
 * §5.5: sonnet over axis scores + claims (with trust labels) + founder score + thesis.
 * Returns markdown with exactly the 7 required sections, in order. Persists a `memos` row.
 */
export async function generateMemo(opportunityId: string): Promise<MemoResult> {
  const db = getDb();
  const opp = loadOpportunity(opportunityId);
  const company = loadCompany(opp.company_id);
  const person = loadPerson(opp.person_id);
  const axisScores = loadAxisScores(opportunityId);
  const claims: NumberedClaim[] = loadClaims(opportunityId).map((c, i) => ({ ...c, n: i + 1 }));
  const founderScore = loadFounderScore(opp.person_id);
  const thesis = loadActiveThesis();

  const prompt = [
    `COMPANY: ${company?.name ?? 'unknown'} — ${company?.one_liner ?? ''}`,
    `Sector: ${company?.sector ?? '?'} | Geography: ${company?.geography ?? '?'} | Stage: ${company?.stage ?? '?'}`,
    `FOUNDER: ${person?.canonical_name ?? 'unknown'} (${person?.location ?? 'location unknown'})`,
    '',
    thesis
      ? `ACTIVE THESIS "${thesis.name}": sectors=${jsonList(thesis.sectors_json)}, stages=${jsonList(
          thesis.stages_json
        )}, geographies=${jsonList(thesis.geographies_json)}, check_size=${thesis.check_size ?? '?'}, ownership_target=${
          thesis.ownership_target ?? '?'
        }, risk_appetite=${thesis.risk_appetite ?? '?'}`
      : 'ACTIVE THESIS: none configured.',
    '',
    'AXIS SCORES (independent — do not average):',
    axisScores.length
      ? axisScores
          .map((a) => `- ${a.axis}: ${a.rating} (trend: ${a.trend ?? '?'}) — ${a.rationale ?? ''}`)
          .join('\n')
      : '(no axis scores yet)',
    '',
    founderScore
      ? `PERSISTENT FOUNDER SCORE: ${founderScore.score}/100 (confidence ${founderScore.confidence}) — ${founderScore.rationale ?? ''}`
      : 'PERSISTENT FOUNDER SCORE: none computed yet.',
    '',
    `CLAIMS (numbered — cite these numbers verbatim as "claim #N" in traction_and_kpis and swot):`,
    renderClaimsForPrompt(claims),
  ].join('\n');

  const out = await llm<MemoLlm>({
    model: 'sonnet',
    system: MEMO_SYSTEM,
    prompt,
    schemaDescription: MEMO_SCHEMA,
    opportunityId,
    step: 'memo',
    maxTokens: 12000,
  });

  const contentMd = assembleMarkdown(out);
  const recommendation: 'INVEST $100K' | 'PASS' =
    out.recommendation?.decision === 'INVEST $100K' ? 'INVEST $100K' : 'PASS';

  const id = randomUUID();
  db.prepare(
    `INSERT INTO memos (id, opportunity_id, content_md, recommendation, created_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(id, opportunityId, contentMd, recommendation, new Date().toISOString());

  db.prepare('UPDATE opportunities SET status = ? WHERE id = ?').run('memo_ready', opportunityId);

  return { id, opportunityId, contentMd, recommendation };
}

// ---------------------------------------------------------------------------
// decideOpportunity — stamps the decision clock
// ---------------------------------------------------------------------------

export interface DecisionResult {
  opportunityId: string;
  decision: 'invest' | 'pass';
  decidedAt: string;
  elapsedMs: number;
}

/**
 * Records the human's INVEST/PASS call. Stamps `decided_at` — the opportunity header shows
 * "first signal -> decision: Xh Ym" computed from first_signal_at -> decided_at.
 */
export function decideOpportunity(opportunityId: string, decision: 'invest' | 'pass'): DecisionResult {
  const db = getDb();
  const opp = loadOpportunity(opportunityId);
  const decidedAt = new Date().toISOString();

  db.prepare('UPDATE opportunities SET decision = ?, decided_at = ?, status = ? WHERE id = ?').run(
    decision,
    decidedAt,
    'decided',
    opportunityId
  );

  const elapsedMs = new Date(decidedAt).getTime() - new Date(opp.first_signal_at).getTime();
  return { opportunityId, decision, decidedAt, elapsedMs };
}
