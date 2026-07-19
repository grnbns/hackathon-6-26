// lib/scoring.ts — T4: Intelligence layer scoring (PLAN.md §5.1–5.3).
//
// Implements:
//   §5.1 computeFounderScore(personId)  — persistent, per-person, cold-start dual-channel rule
//   §5.2 screen(opportunityId)          — fast pass/reject (haiku)
//   §5.3 computeAxisScores(opportunityId) — three INDEPENDENT axes, NEVER averaged
//
// Global executor rules honoured here:
//   (1) never average the three axes — there is no composite score anywhere in this file;
//   (2) never invent data — prompts instruct to flag missing evidence and lower confidence;
//   (3) every asserted fact carries evidence_signal_ids;
//   (4) all LLM calls go through lib/llm.ts.

import { randomUUID } from 'node:crypto';
import { getDb } from '@/db';
import { llm } from '@/lib/llm';

// ---------------------------------------------------------------------------
// Row types + shared loaders
// ---------------------------------------------------------------------------

interface SignalRow {
  id: string;
  person_id: string | null;
  company_id: string | null;
  source: string;
  source_ref: string;
  signal_type: string;
  content: string;
  observed_at: string;
}

interface OpportunityRow {
  id: string;
  company_id: string | null;
  person_id: string | null;
  track: string;
  status: string;
}

interface CompanyRow {
  id: string;
  name: string;
  one_liner: string | null;
  sector: string | null;
  geography: string | null;
  stage: string | null;
}

interface FounderScoreRow {
  id: string;
  person_id: string;
  score: number;
  confidence: number;
  rationale: string | null;
  evidence_signal_ids_json: string;
  computed_at: string;
}

interface AxisScoreRow {
  id: string;
  opportunity_id: string;
  axis: string;
  rating: string;
  trend: string | null;
  rationale: string | null;
  computed_at: string;
}

interface ThesisRow {
  id: string;
  name: string;
  sectors_json: string;
  stages_json: string;
  geographies_json: string;
  check_size: string | null;
  ownership_target: string | null;
  risk_appetite: string | null;
}

/** Render one signal as a compact, ID-tagged, evidence-citable line for a prompt. */
function renderSignal(s: SignalRow): string {
  let body = s.content;
  // content may be raw text or a JSON payload; pretty-print JSON so the model can read it.
  try {
    const parsed = JSON.parse(s.content);
    if (parsed && typeof parsed === 'object') body = JSON.stringify(parsed);
  } catch {
    /* raw text — leave as-is */
  }
  if (body.length > 1800) body = body.slice(0, 1800) + '…';
  return `[signal ${s.id}] (${s.source}/${s.signal_type}, observed ${s.observed_at})\n${body}`;
}

function loadPersonSignals(personId: string): SignalRow[] {
  return getDb()
    .prepare(
      `SELECT id, person_id, company_id, source, source_ref, signal_type, content, observed_at
         FROM signals WHERE person_id = ? ORDER BY observed_at ASC`
    )
    .all(personId) as SignalRow[];
}

function loadCompanySignals(companyId: string): SignalRow[] {
  return getDb()
    .prepare(
      `SELECT id, person_id, company_id, source, source_ref, signal_type, content, observed_at
         FROM signals WHERE company_id = ? ORDER BY observed_at ASC`
    )
    .all(companyId) as SignalRow[];
}

/** Signals that make up the opportunity's deck/application material (company-scoped). */
function loadOpportunitySignals(opp: OpportunityRow): SignalRow[] {
  const map = new Map<string, SignalRow>();
  if (opp.company_id) for (const s of loadCompanySignals(opp.company_id)) map.set(s.id, s);
  if (opp.person_id) for (const s of loadPersonSignals(opp.person_id)) map.set(s.id, s);
  return [...map.values()];
}

function loadOpportunity(opportunityId: string): OpportunityRow {
  const row = getDb()
    .prepare('SELECT id, company_id, person_id, track, status FROM opportunities WHERE id = ?')
    .get(opportunityId) as OpportunityRow | undefined;
  if (!row) throw new Error(`scoring: opportunity ${opportunityId} not found`);
  return row;
}

function loadCompany(companyId: string | null): CompanyRow | null {
  if (!companyId) return null;
  return (
    (getDb()
      .prepare('SELECT id, name, one_liner, sector, geography, stage FROM companies WHERE id = ?')
      .get(companyId) as CompanyRow | undefined) ?? null
  );
}

function latestFounderScore(personId: string): FounderScoreRow | null {
  return (
    (getDb()
      .prepare(
        `SELECT * FROM founder_scores WHERE person_id = ? ORDER BY computed_at DESC LIMIT 1`
      )
      .get(personId) as FounderScoreRow | undefined) ?? null
  );
}

function allFounderScores(personId: string): FounderScoreRow[] {
  return getDb()
    .prepare(`SELECT * FROM founder_scores WHERE person_id = ? ORDER BY computed_at ASC`)
    .all(personId) as FounderScoreRow[];
}

/** Prior axis rows for the SAME axis and the same person/company — feeds the trend rule. */
function priorAxisScores(opp: OpportunityRow, axis: string): AxisScoreRow[] {
  return getDb()
    .prepare(
      `SELECT a.* FROM axis_scores a
         JOIN opportunities o ON o.id = a.opportunity_id
        WHERE a.axis = ?
          AND a.opportunity_id != ?
          AND ( (o.person_id IS NOT NULL AND o.person_id = ?)
             OR (o.company_id IS NOT NULL AND o.company_id = ?) )
        ORDER BY a.computed_at ASC`
    )
    .all(axis, opp.id, opp.person_id, opp.company_id) as AxisScoreRow[];
}

/** The active thesis (PLAN.md §5.2/§5.3 use it as scoring input). */
export function getActiveThesis(): ThesisRow | null {
  return (
    (getDb()
      .prepare(
        `SELECT id, name, sectors_json, stages_json, geographies_json, check_size,
                ownership_target, risk_appetite
           FROM theses WHERE is_active = 1 ORDER BY rowid DESC LIMIT 1`
      )
      .get() as ThesisRow | undefined) ?? null
  );
}

function describeThesis(t: ThesisRow | null): string {
  if (!t) return 'No active thesis configured. Judge on general venture merit; do not fabricate fit.';
  const list = (json: string) => {
    try {
      const arr = JSON.parse(json);
      return Array.isArray(arr) && arr.length ? arr.join(', ') : 'any';
    } catch {
      return 'any';
    }
  };
  return [
    `Thesis "${t.name}":`,
    `- Sectors: ${list(t.sectors_json)}`,
    `- Stages: ${list(t.stages_json)}`,
    `- Geographies: ${list(t.geographies_json)}`,
    `- Check size: ${t.check_size ?? 'unspecified'}`,
    `- Ownership target: ${t.ownership_target ?? 'unspecified'}`,
    `- Risk appetite: ${t.risk_appetite ?? 'unspecified'}`,
  ].join('\n');
}

function clamp(n: number, lo: number, hi: number): number {
  if (Number.isNaN(n)) return lo;
  return Math.max(lo, Math.min(hi, n));
}

// ---------------------------------------------------------------------------
// §5.1 Founder Score — persistent, per-person, cold-start dual-channel rule
// ---------------------------------------------------------------------------

export interface FounderScoreResult {
  id: string;
  personId: string;
  score: number; // 0..100
  confidence: number; // 0..1
  winningChannel: 'track-record' | 'application-native';
  rationale: string;
  evidenceSignalIds: string[];
}

interface FounderScoreLlm {
  track_record_score: number | null; // null when the channel is absent (NOT zero)
  application_native_score: number; // 0..100
  winning_channel: 'track-record' | 'application-native';
  score: number; // 0..100, = the winning channel's score
  confidence: number; // 0..1
  rationale: string;
  evidence_signal_ids: string[];
}

const FOUNDER_SCORE_SYSTEM = `You are a venture analyst assigning a persistent Founder Score (0-100) to a person, using ONLY the signals provided.

Score TWO named channels independently and take the MAX; report which channel won:
1. Track-record channel: shipped repos, papers, launches, prior companies/exits, hiring, funding history. If the person has NONE of this in the signals, this channel is null (report null) — it is NOT zero. Do not penalise absence of a public track record.
2. Application-native channel: clarity of problem articulation, specificity of the wedge, evidence of scrappy execution described in the deck/application, and founder-market fit from bio/background.

The final score = the score of the winning (higher) channel.

COLD-START RULE: if the winning channel is "application-native" (i.e. there is no meaningful track record to lean on), set confidence to AT MOST 0.5 — this is a pre-track-record score with an honest, wide confidence band, not a low score. A strong application-native case can still score high.

Consider all PREVIOUS founder_scores rows as history: if signals have strengthened since, reflect that in the rationale.

Cite the exact signal IDs you relied on in evidence_signal_ids. If evidence is missing, lower confidence and say what is missing — never invent facts.`;

const FOUNDER_SCORE_SCHEMA = `{
  "track_record_score": number 0-100 OR null (null if the person has no track-record signals),
  "application_native_score": number 0-100,
  "winning_channel": "track-record" | "application-native",
  "score": number 0-100 (equals the winning channel's score),
  "confidence": number 0-1 (<=0.5 when winning_channel is "application-native"),
  "rationale": string (2-4 sentences; name the winning channel and what is missing),
  "evidence_signal_ids": string[] (signal IDs actually relied on)
}`;

/**
 * §5.1: sonnet over ALL signals for the person + all previous founder_scores rows.
 * Appends a NEW founder_scores row (never updates). Enforces the cold-start confidence cap.
 */
export async function computeFounderScore(personId: string): Promise<FounderScoreResult> {
  const db = getDb();
  const person = db
    .prepare('SELECT id, canonical_name, handles_json, bio, location FROM people WHERE id = ?')
    .get(personId) as
    | { id: string; canonical_name: string; handles_json: string; bio: string | null; location: string | null }
    | undefined;
  if (!person) throw new Error(`computeFounderScore: person ${personId} not found`);

  const signals = loadPersonSignals(personId);
  const history = allFounderScores(personId);

  const handles = (() => {
    try {
      return JSON.parse(person.handles_json || '{}');
    } catch {
      return {};
    }
  })();
  const hasPublicHandles = Boolean(handles.github || handles.twitter || handles.url);

  const prompt = [
    `PERSON: ${person.canonical_name}`,
    `Location: ${person.location ?? 'unknown'}`,
    `Bio: ${person.bio ?? 'none provided'}`,
    `Public handles present: ${hasPublicHandles ? JSON.stringify(handles) : 'NONE (no GitHub / no public network — cold-start candidate)'}`,
    '',
    `SIGNALS (${signals.length}) — the entire Memory footprint for this person:`,
    signals.length ? signals.map(renderSignal).join('\n\n') : '(no signals on record)',
    '',
    history.length
      ? `PREVIOUS FOUNDER SCORES (history / trend):\n${history
          .map((h) => `- ${h.computed_at}: score ${h.score}, confidence ${h.confidence} — ${h.rationale ?? ''}`)
          .join('\n')}`
      : 'PREVIOUS FOUNDER SCORES: none (this is the first computation).',
  ].join('\n');

  const out = await llm<FounderScoreLlm>({
    model: 'sonnet',
    system: FOUNDER_SCORE_SYSTEM,
    prompt,
    schemaDescription: FOUNDER_SCORE_SCHEMA,
    step: 'founder_score',
    maxTokens: 1500,
  });

  // Normalise + enforce the two hard rules in code (never trust the model to self-police):
  //  - the winning channel's score is authoritative for `score`;
  //  - application-native winner => confidence capped at 0.5.
  const trackScore = out.track_record_score == null ? null : clamp(out.track_record_score, 0, 100);
  const appScore = clamp(out.application_native_score, 0, 100);
  let winningChannel = out.winning_channel;
  // Derive the winner deterministically when the model is inconsistent.
  if (trackScore == null) {
    winningChannel = 'application-native';
  } else if (winningChannel !== 'track-record' && winningChannel !== 'application-native') {
    winningChannel = trackScore >= appScore ? 'track-record' : 'application-native';
  }
  const score = Math.round(winningChannel === 'track-record' ? (trackScore ?? appScore) : appScore);

  let confidence = clamp(out.confidence, 0, 1);
  if (winningChannel === 'application-native') confidence = Math.min(confidence, 0.5);

  const evidence = Array.isArray(out.evidence_signal_ids) ? out.evidence_signal_ids : [];
  const id = randomUUID();
  db.prepare(
    `INSERT INTO founder_scores (id, person_id, score, confidence, rationale, evidence_signal_ids_json, computed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(id, personId, score, confidence, out.rationale ?? '', JSON.stringify(evidence), new Date().toISOString());

  return { id, personId, score, confidence, winningChannel, rationale: out.rationale ?? '', evidenceSignalIds: evidence };
}

// ---------------------------------------------------------------------------
// §5.2 Fast screen — haiku
// ---------------------------------------------------------------------------

export interface ScreenResult {
  pass: boolean;
  reason: string;
}

const SCREEN_SYSTEM = `You are a fast venture screener. Given a company one-liner, a short deck summary, and the fund's active thesis, decide only whether to REJECT the clearly non-viable or clearly off-thesis, or PASS it forward. Borderline cases MUST pass — screening is a coarse filter, not the real evaluation. Nothing is discarded; a rejected item stays visible with your reason, so be specific and fair.`;

const SCREEN_SCHEMA = `{"pass": boolean, "reason": string (one sentence: why it is clearly non-viable/off-thesis if rejected, or why it merits deeper analysis if passed)}`;

/**
 * §5.2: haiku pass/reject. Sets opportunity.status to 'screened_in' | 'screened_out'
 * (the row is never deleted — the UI surfaces screened-out items with the reason).
 */
export async function screen(opportunityId: string): Promise<ScreenResult> {
  const db = getDb();
  const opp = loadOpportunity(opportunityId);
  const company = loadCompany(opp.company_id);
  const signals = loadOpportunitySignals(opp);
  const deckSummary = signals
    .filter((s) => /deck|application|slide/i.test(`${s.source} ${s.signal_type}`))
    .map(renderSignal)
    .join('\n\n')
    .slice(0, 6000);

  const prompt = [
    `COMPANY: ${company?.name ?? 'unknown'}`,
    `One-liner: ${company?.one_liner ?? 'none'}`,
    `Sector: ${company?.sector ?? '?'} | Geography: ${company?.geography ?? '?'} | Stage: ${company?.stage ?? '?'}`,
    '',
    describeThesis(getActiveThesis()),
    '',
    `DECK / APPLICATION MATERIAL:`,
    deckSummary || '(no deck material on record)',
  ].join('\n');

  const out = await llm<ScreenResult>({
    model: 'haiku',
    system: SCREEN_SYSTEM,
    prompt,
    schemaDescription: SCREEN_SCHEMA,
    opportunityId,
    step: 'screen',
    maxTokens: 500,
  });

  const pass = Boolean(out.pass);
  db.prepare('UPDATE opportunities SET status = ? WHERE id = ?').run(
    pass ? 'screened_in' : 'screened_out',
    opportunityId
  );
  return { pass, reason: out.reason ?? '' };
}

// ---------------------------------------------------------------------------
// §5.3 Three-axis scoring — INDEPENDENT, never averaged
// ---------------------------------------------------------------------------

type Axis = 'founder' | 'market' | 'idea_vs_market';
type Trend = 'improving' | 'stable' | 'declining';

export interface AxisResult {
  axis: Axis;
  rating: string; // founder/idea: '0'..'100'; market: 'bull'|'neutral'|'bear'
  trend: Trend;
  rationale: string;
  evidenceSignalIds: string[];
}

interface FounderAxisLlm {
  rating: number; // 0..100
  trend: Trend;
  traits: { trait: string; evidence: string }[];
  rationale: string;
  evidence_signal_ids: string[];
}
interface MarketAxisLlm {
  rating: 'bull' | 'neutral' | 'bear';
  trend: Trend;
  competitors: { name: string; differentiation: string; evidence: string }[];
  swot: { quadrant: 'strength' | 'weakness' | 'opportunity' | 'threat'; bullet: string; evidence: string }[];
  rationale: string;
  evidence_signal_ids: string[];
}
interface IdeaAxisLlm {
  rating: number; // 0..100
  trend: Trend;
  evidence_points: { point: string; evidence: string }[];
  pivot_thesis: string;
  rationale: string;
  evidence_signal_ids: string[];
}

const TREND_RULE =
  'Trend rule: if prior axis rows for this person/company are provided, compare against the most recent to pick improving/stable/declining. If none are provided, derive from signal recency (e.g. accelerating recent activity => improving) else "stable". Never fabricate a trajectory.';

function normalizeTrend(t: unknown): Trend {
  return t === 'improving' || t === 'declining' ? t : 'stable';
}

function priorAxisContext(opp: OpportunityRow, axis: Axis): string {
  const prior = priorAxisScores(opp, axis);
  if (!prior.length) return 'PRIOR AXIS ROWS: none — derive trend from signal recency.';
  return `PRIOR ${axis} AXIS ROWS (oldest→newest):\n${prior
    .map((p) => `- ${p.computed_at}: rating ${p.rating}, trend ${p.trend ?? '?'}`)
    .join('\n')}`;
}

async function scoreFounderAxis(opp: OpportunityRow): Promise<AxisResult> {
  const signals = opp.person_id ? loadPersonSignals(opp.person_id) : [];
  const fs = opp.person_id ? latestFounderScore(opp.person_id) : null;

  const prompt = [
    'AXIS: Founder. Assess the founder/team strength for this specific opportunity.',
    'The persistent Founder Score below is ONE input, not the axis itself — you may agree or diverge with justification.',
    fs
      ? `CURRENT FOUNDER SCORE: ${fs.score}/100 (confidence ${fs.confidence}) — ${fs.rationale ?? ''}`
      : 'CURRENT FOUNDER SCORE: none computed yet.',
    '',
    `PERSON SIGNALS (${signals.length}):`,
    signals.length ? signals.map(renderSignal).join('\n\n') : '(no person signals)',
    '',
    priorAxisContext(opp, 'founder'),
    '',
    'Produce 3-6 specific personal traits (background, domain expertise, notable prior work — not just "strong track record"), each tagged with the evidence signal ID it rests on, or "inference" if it is a reasonable synthesis.',
    TREND_RULE,
  ].join('\n');

  const out = await llm<FounderAxisLlm>({
    model: 'sonnet',
    system:
      'You are scoring the FOUNDER axis (0-100) of a venture opportunity, independently of market or idea. Cite signal IDs; lower confidence in the rationale for anything unsupported; do not invent facts.',
    prompt,
    schemaDescription:
      '{"rating": number 0-100, "trend": "improving"|"stable"|"declining", "traits": [{"trait": string, "evidence": string (signal ID or "inference")}], "rationale": string, "evidence_signal_ids": string[]}',
    opportunityId: opp.id,
    step: 'axis:founder',
    maxTokens: 1500,
  });

  const traits = Array.isArray(out.traits) ? out.traits : [];
  const traitsMd = traits.map((t) => `- ${t.trait} (${t.evidence})`).join('\n');
  const rationale = [out.rationale ?? '', traitsMd ? `Traits:\n${traitsMd}` : ''].filter(Boolean).join('\n\n');

  return {
    axis: 'founder',
    rating: String(Math.round(clamp(out.rating, 0, 100))),
    trend: normalizeTrend(out.trend),
    rationale,
    evidenceSignalIds: Array.isArray(out.evidence_signal_ids) ? out.evidence_signal_ids : [],
  };
}

async function scoreMarketAxis(opp: OpportunityRow): Promise<AxisResult> {
  const signals = loadOpportunitySignals(opp).filter((s) =>
    /deck|application|slide|market|competition/i.test(`${s.source} ${s.signal_type} ${s.content.slice(0, 80)}`)
  );
  const company = loadCompany(opp.company_id);

  const prompt = [
    'AXIS: Market. Take a bull / neutral / bear stance on the market this company is entering, independently of founder or idea execution.',
    `COMPANY: ${company?.name ?? '?'} — ${company?.one_liner ?? ''} (sector ${company?.sector ?? '?'}, geo ${company?.geography ?? '?'})`,
    '',
    describeThesis(getActiveThesis()),
    '',
    `DECK MARKET / COMPETITION MATERIAL (${signals.length} signals):`,
    signals.length ? signals.map(renderSignal).join('\n\n') : '(no market material)',
    '',
    priorAxisContext(opp, 'market'),
    '',
    'Identify 2-5 real or highly likely competitors by name (from the signals if named, otherwise well-known category incumbents), each with a one-line differentiation vs this company, tagged with the evidence signal ID or "inference".',
    'Produce AT MOST 6 SWOT bullets total, each <=25 words; tag EACH bullet with the evidence signal ID it rests on, or the literal string "assumption" if it is an inference. Keep the rationale to <=3 sentences.',
    TREND_RULE,
  ].join('\n');

  const out = await llm<MarketAxisLlm>({
    model: 'sonnet',
    system:
      'You are scoring the MARKET axis of a venture opportunity as bull/neutral/bear, independently of the founder or idea. Every SWOT bullet and competitor must be tagged with an evidence signal ID, "assumption", or "inference". Do not invent facts.',
    prompt,
    schemaDescription:
      '{"rating": "bull"|"neutral"|"bear", "trend": "improving"|"stable"|"declining", "competitors": [{"name": string, "differentiation": string, "evidence": string (signal ID, "assumption", or "inference")}], "swot": [{"quadrant": "strength"|"weakness"|"opportunity"|"threat", "bullet": string, "evidence": string (signal ID or "assumption")}], "rationale": string, "evidence_signal_ids": string[]}',
    opportunityId: opp.id,
    step: 'axis:market',
    maxTokens: 3000,
  });

  const rating = out.rating === 'bull' || out.rating === 'bear' ? out.rating : 'neutral';
  const swot = Array.isArray(out.swot) ? out.swot : [];
  const competitors = Array.isArray(out.competitors) ? out.competitors : [];
  const swotMd = swot.map((b) => `- [${b.quadrant}] ${b.bullet} (${b.evidence})`).join('\n');
  const competitorsMd = competitors.map((c) => `- ${c.name} — ${c.differentiation} (${c.evidence})`).join('\n');
  const rationale = [
    out.rationale ?? '',
    competitorsMd ? `Competitors:\n${competitorsMd}` : '',
    swotMd ? `SWOT:\n${swotMd}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  return {
    axis: 'market',
    rating,
    trend: normalizeTrend(out.trend),
    rationale,
    evidenceSignalIds: Array.isArray(out.evidence_signal_ids) ? out.evidence_signal_ids : [],
  };
}

async function scoreIdeaAxis(opp: OpportunityRow): Promise<AxisResult> {
  const signals = loadOpportunitySignals(opp);
  const company = loadCompany(opp.company_id);

  const prompt = [
    'AXIS: Idea-vs-Market. Answer: does the idea survive scrutiny as-is? If not, is this team strong enough to pivot? Score 0-100 and give an explicit one-sentence pivot_thesis regardless.',
    `COMPANY: ${company?.name ?? '?'} — ${company?.one_liner ?? ''}`,
    '',
    describeThesis(getActiveThesis()),
    '',
    `DECK / APPLICATION MATERIAL (${signals.length} signals):`,
    signals.length ? signals.map(renderSignal).join('\n\n').slice(0, 8000) : '(no material)',
    '',
    priorAxisContext(opp, 'idea_vs_market'),
    '',
    'Produce 3-6 specific evidence-based points on whether this idea fits this market as-is (not vague generalities), each tagged with the evidence signal ID it rests on, or "assumption" if it is an inference.',
    TREND_RULE,
  ].join('\n');

  const out = await llm<IdeaAxisLlm>({
    model: 'sonnet',
    system:
      'You are scoring the IDEA-vs-MARKET axis (0-100) of a venture opportunity, independently of founder or market. Always return a one-sentence pivot_thesis. Cite signal IDs; do not invent facts.',
    prompt,
    schemaDescription:
      '{"rating": number 0-100, "trend": "improving"|"stable"|"declining", "evidence_points": [{"point": string, "evidence": string (signal ID or "assumption")}], "pivot_thesis": string (one sentence), "rationale": string, "evidence_signal_ids": string[]}',
    opportunityId: opp.id,
    step: 'axis:idea_vs_market',
    maxTokens: 1500,
  });

  const points = Array.isArray(out.evidence_points) ? out.evidence_points : [];
  const pointsMd = points.map((p) => `- ${p.point} (${p.evidence})`).join('\n');
  const rationale = [
    out.rationale ?? '',
    pointsMd ? `Evidence:\n${pointsMd}` : '',
    out.pivot_thesis ? `Pivot thesis: ${out.pivot_thesis}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  return {
    axis: 'idea_vs_market',
    rating: String(Math.round(clamp(out.rating, 0, 100))),
    trend: normalizeTrend(out.trend),
    rationale,
    evidenceSignalIds: Array.isArray(out.evidence_signal_ids) ? out.evidence_signal_ids : [],
  };
}

/**
 * §5.3: three INDEPENDENT sonnet calls (parallel). Inserts one axis_scores row per axis.
 * There is NO composite/averaged number — the three ratings are stored and returned separately.
 * Sets opportunity.status to 'scored'.
 */
export async function computeAxisScores(opportunityId: string): Promise<AxisResult[]> {
  const db = getDb();
  const opp = loadOpportunity(opportunityId);

  const results = await Promise.all([
    scoreFounderAxis(opp),
    scoreMarketAxis(opp),
    scoreIdeaAxis(opp),
  ]);

  const now = new Date().toISOString();
  const insert = db.prepare(
    `INSERT INTO axis_scores (id, opportunity_id, axis, rating, trend, rationale, evidence_signal_ids_json, computed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const writeAll = db.transaction((rows: AxisResult[]) => {
    for (const r of rows) {
      insert.run(
        randomUUID(),
        opportunityId,
        r.axis,
        r.rating,
        r.trend,
        r.rationale,
        JSON.stringify(r.evidenceSignalIds),
        now
      );
    }
  });
  writeAll(results);

  db.prepare('UPDATE opportunities SET status = ? WHERE id = ?').run('scored', opportunityId);
  return results;
}

/**
 * Convenience for the pipeline/UX: screen → (if passed) founder score + three axes.
 * Deliberately performs NO averaging — it returns the parts, never a merged number.
 */
export async function scoreOpportunity(opportunityId: string): Promise<{
  screen: ScreenResult;
  founderScore: FounderScoreResult | null;
  axes: AxisResult[] | null;
}> {
  const screenResult = await screen(opportunityId);
  if (!screenResult.pass) return { screen: screenResult, founderScore: null, axes: null };

  const opp = loadOpportunity(opportunityId);
  const founderScore = opp.person_id ? await computeFounderScore(opp.person_id) : null;
  const axes = await computeAxisScores(opportunityId);
  return { screen: screenResult, founderScore, axes };
}
