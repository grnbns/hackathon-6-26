// lib/diligence.ts — T5: Diligence pipeline (PLAN.md §5.4).
//
// 1. extractClaims(opportunityId) — haiku, over deck slide signals.
// 2. scoreClaims(claims, opportunity) — ONE sonnet call batched over every claim, input =
//    all claims + ALL signals for person/company (sent once, not once per claim).
// 3. runValidator(opportunityId) — one extra sonnet pass over all scored claims; applies
//    corrections; logs to reasoning_log as step 'validator'.
// 4. runDiligence(opportunityId) — orchestrates 1-3, sets opportunity.status = 'diligence'.
//
// Global executor rules honoured here: all LLM calls go through lib/llm.ts; every claim
// carries evidence_signal_ids; nothing is invented — missing evidence lowers trust_score.

import { randomUUID } from 'node:crypto';
import { getDb } from '@/db';
import { llm } from '@/lib/llm';

// ---------------------------------------------------------------------------
// Row types + shared loaders (kept local to this file — no shared module edits)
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

function loadOpportunity(opportunityId: string): OpportunityRow {
  const row = getDb()
    .prepare('SELECT id, company_id, person_id, track, status FROM opportunities WHERE id = ?')
    .get(opportunityId) as OpportunityRow | undefined;
  if (!row) throw new Error(`diligence: opportunity ${opportunityId} not found`);
  return row;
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

/** ALL signals for this person/company — the evidence pool scoreClaim must check against. */
function loadAllSignalsFor(opp: OpportunityRow): SignalRow[] {
  const map = new Map<string, SignalRow>();
  if (opp.company_id) for (const s of loadCompanySignals(opp.company_id)) map.set(s.id, s);
  if (opp.person_id) for (const s of loadPersonSignals(opp.person_id)) map.set(s.id, s);
  return [...map.values()];
}

function deckSlideSignals(all: SignalRow[]): SignalRow[] {
  return all.filter((s) => s.signal_type === 'deck_slide' || s.source === 'deck');
}

const UUID_RE = /[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/;

/** LLMs sometimes echo the "[signal <uuid>]" label verbatim instead of the bare id. */
function normalizeSignalId(raw: string): string {
  const match = raw.trim().match(UUID_RE);
  return match ? match[0] : raw.trim();
}

function renderSignal(s: SignalRow): string {
  let body = s.content;
  try {
    const parsed = JSON.parse(s.content);
    if (parsed && typeof parsed === 'object') body = JSON.stringify(parsed);
  } catch {
    /* raw text — leave as-is */
  }
  if (body.length > 1800) body = body.slice(0, 1800) + '…';
  return `[signal ${s.id}] (${s.source}/${s.signal_type})\n${body}`;
}

// ---------------------------------------------------------------------------
// 1. extractClaims — haiku, over deck slide signals
// ---------------------------------------------------------------------------

export type ClaimCategory = 'traction' | 'revenue' | 'team' | 'market' | 'product' | 'other';

export interface ExtractedClaim {
  id: string;
  claimText: string;
  category: ClaimCategory;
  sourceSignalId: string;
}

interface ExtractClaimsLlm {
  claims: { claim_text: string; category: string; source_signal_id: string }[];
}

const EXTRACT_SYSTEM = `You extract every distinct factual assertion from a startup pitch deck as individual, atomic claims for later fact-checking.

Rules:
- Only extract statements presented AS FACT (numbers, named events, customer counts, funding status, metrics, credentials). Skip pure opinion/vision language unless it asserts a concrete fact (e.g. "we believe the market is huge" is not a claim; "the TAM is $10B" IS a claim).
- Split compound sentences into separate atomic claims (e.g. a sentence stating both an MRR figure and a GitHub star count becomes two claims).
- Every claim must cite the exact source_signal_id of the deck-slide signal it came from, copied verbatim from the provided signal IDs — never invent an ID.
- Categorize each claim as one of: traction | revenue | team | market | product | other.
- Typically 10-20 claims total across the deck. Do not invent claims not present in the text.`;

const EXTRACT_SCHEMA = `{"claims": [{"claim_text": string, "category": "traction"|"revenue"|"team"|"market"|"product"|"other", "source_signal_id": string (must be one of the provided signal IDs)}]}`;

/**
 * §5.4 step 1: haiku over deck slide signals for this opportunity. Persists one `claims`
 * row per extracted assertion (trust fields left unscored — scoreClaim fills them in).
 */
export async function extractClaims(opportunityId: string): Promise<ExtractedClaim[]> {
  const db = getDb();
  const opp = loadOpportunity(opportunityId);
  const slides = deckSlideSignals(loadAllSignalsFor(opp));
  if (slides.length === 0) return [];

  const prompt = [
    `DECK SLIDES (${slides.length}) — extract every factual claim, tagged with its source_signal_id:`,
    slides.map(renderSignal).join('\n\n'),
  ].join('\n');

  const out = await llm<ExtractClaimsLlm>({
    model: 'haiku',
    system: EXTRACT_SYSTEM,
    prompt,
    schemaDescription: EXTRACT_SCHEMA,
    opportunityId,
    step: 'claims',
    maxTokens: 5000,
  });

  const validIds = new Set(slides.map((s) => s.id));
  const validCategories: ClaimCategory[] = ['traction', 'revenue', 'team', 'market', 'product', 'other'];
  const extracted = Array.isArray(out.claims) ? out.claims : [];

  const insert = db.prepare(
    `INSERT INTO claims (id, opportunity_id, claim_text, category, trust_score, trust_label, evidence_signal_ids_json, contradiction_note)
     VALUES (?, ?, ?, ?, NULL, NULL, ?, NULL)`
  );

  const rows: ExtractedClaim[] = [];
  for (const c of extracted) {
    if (!c.claim_text || !c.source_signal_id) continue;
    const sourceSignalId = normalizeSignalId(c.source_signal_id);
    if (!validIds.has(sourceSignalId)) continue; // never invent evidence
    const category = validCategories.includes(c.category as ClaimCategory) ? (c.category as ClaimCategory) : 'other';
    const id = randomUUID();
    insert.run(id, opportunityId, c.claim_text, category, JSON.stringify([sourceSignalId]));
    rows.push({ id, claimText: c.claim_text, category, sourceSignalId });
  }
  return rows;
}

// ---------------------------------------------------------------------------
// 2. scoreClaims — ONE sonnet call, batched over every claim for the opportunity
// ---------------------------------------------------------------------------
//
// Was previously one LLM call per claim (10-20 calls per deck), each re-sending the
// entire signal set. Batched into a single call: same evidence pool sent once, every
// claim fact-checked in one pass. Cuts diligence call volume ~15x with no loss of
// per-claim rigor (§5.4 still requires an independent trust_label + evidence per claim).

export type TrustLabel = 'verified' | 'plausible' | 'unverifiable' | 'contradicted';

export interface ScoredClaim {
  claimId: string;
  trustScore: number;
  trustLabel: TrustLabel;
  evidenceSignalIds: string[];
  contradictionNote: string | null;
}

interface ScoreClaimsLlm {
  scores: {
    claim_id: string;
    trust_score: number;
    trust_label: string;
    evidence_signal_ids: string[];
    contradiction_note: string | null;
  }[];
}

const SCORE_SYSTEM = `You are fact-checking a batch of claims from ONE startup deck against every signal on record for this person/company — including OTHER deck slides (internal consistency) and any external signals like GitHub (cross-source consistency). Score EVERY claim independently — do not let one claim's label influence another's.

Trust labels:
- "verified": an INDEPENDENT signal (not just the claim's own source slide) corroborates this claim.
- "plausible": consistent with everything on record, but nothing independently corroborates it.
- "unverifiable": no evidence could possibly exist in Memory to confirm or deny this claim (e.g. private ongoing conversations, future intentions, unnamed counterparties). This is the correct label for such claims — never mark them "verified" just because they are uncontradicted.
- "contradicted": another signal ON RECORD directly conflicts with this claim. Deck slides that are internally inconsistent with each other count as conflicting signals, as does an external signal (e.g. GitHub) showing a different number than the deck states. You MUST set evidence_signal_ids to include BOTH this claim's own source signal ID AND the id of the conflicting signal, and explain the exact conflict in contradiction_note.

Always include the claim's own source signal ID in evidence_signal_ids regardless of label. Cite exact signal IDs. If evidence is missing, lower trust_score and say what is missing in your reasoning — never invent facts or evidence. Keep contradiction_note to ONE short sentence. Return exactly one entry per claim_id given, in any order.`;

const SCORE_SCHEMA = `{"scores": [{"claim_id": string (must be one of the claim IDs given), "trust_score": number 0-1, "trust_label": "verified"|"plausible"|"unverifiable"|"contradicted", "evidence_signal_ids": string[] (signal IDs actually relied on, including the claim's own source), "contradiction_note": string or null (required, non-null, when trust_label is "contradicted": name both conflicting facts)}] (one entry per claim, same count as claims given)}`;

function renderClaimForBatch(c: ExtractedClaim): string {
  return `[claim_id ${c.id}] (category: ${c.category}, own source signal: ${c.sourceSignalId}) "${c.claimText}"`;
}

/**
 * §5.4 step 2: ONE sonnet call, input = every claim for this opportunity + ALL signals
 * for this person/company (sent once, shared across all claims). Updates every `claims`
 * row in place (claims are not append-only like signals/founder_scores).
 */
export async function scoreClaims(claims: ExtractedClaim[], opportunityId: string): Promise<ScoredClaim[]> {
  if (claims.length === 0) return [];
  const db = getDb();
  const opp = loadOpportunity(opportunityId);
  const allSignals = loadAllSignalsFor(opp);
  const knownSignalIds = new Set(allSignals.map((s) => s.id));

  const prompt = [
    `CLAIMS TO FACT-CHECK (${claims.length}) — score each independently, return one entry per claim_id:`,
    claims.map(renderClaimForBatch).join('\n'),
    '',
    `ALL SIGNALS ON RECORD FOR THIS PERSON/COMPANY (${allSignals.length}) — shared evidence pool for every claim above:`,
    allSignals.map(renderSignal).join('\n\n'),
  ].join('\n');

  const out = await llm<ScoreClaimsLlm>({
    model: 'sonnet',
    system: SCORE_SYSTEM,
    prompt,
    schemaDescription: SCORE_SCHEMA,
    opportunityId,
    step: 'claims',
    maxTokens: 10000,
  });

  const validLabels: TrustLabel[] = ['verified', 'plausible', 'unverifiable', 'contradicted'];
  const scoresByClaimId = new Map((Array.isArray(out.scores) ? out.scores : []).map((s) => [s.claim_id, s]));

  const update = db.prepare(
    `UPDATE claims SET trust_score = ?, trust_label = ?, evidence_signal_ids_json = ?, contradiction_note = ? WHERE id = ?`
  );

  const results: ScoredClaim[] = [];
  const writeAll = db.transaction(() => {
    for (const claim of claims) {
      // The model may echo the "[claim_id <id>]" label verbatim instead of the bare id.
      const raw =
        scoresByClaimId.get(claim.id) ??
        [...scoresByClaimId.entries()].find(([k]) => normalizeSignalId(k) === claim.id)?.[1];

      const trustLabel =
        raw && validLabels.includes(raw.trust_label as TrustLabel) ? (raw.trust_label as TrustLabel) : 'plausible';
      const trustScore = raw ? Math.max(0, Math.min(1, Number(raw.trust_score) || 0)) : 0;
      let evidenceSignalIds =
        raw && Array.isArray(raw.evidence_signal_ids)
          ? raw.evidence_signal_ids
              .filter((id): id is string => typeof id === 'string')
              .map(normalizeSignalId)
              .filter((id) => knownSignalIds.has(id))
          : [];
      if (!evidenceSignalIds.includes(claim.sourceSignalId)) evidenceSignalIds = [claim.sourceSignalId, ...evidenceSignalIds];
      const contradictionNote = raw?.contradiction_note ?? null;

      update.run(trustScore, trustLabel, JSON.stringify(evidenceSignalIds), contradictionNote, claim.id);
      results.push({ claimId: claim.id, trustScore, trustLabel, evidenceSignalIds, contradictionNote });
    }
  });
  writeAll();

  return results;
}

// ---------------------------------------------------------------------------
// 3. Validator agent — one extra sonnet pass over all scored claims
// ---------------------------------------------------------------------------

export interface ValidatorCorrection {
  claimId: string;
  trustLabel?: TrustLabel;
  trustScore?: number;
  contradictionNote?: string | null;
  reason: string;
}

interface ValidatorLlm {
  corrections: {
    claim_id: string;
    trust_label?: string;
    trust_score?: number;
    contradiction_note?: string | null;
    reason: string;
  }[];
}

const VALIDATOR_SYSTEM = `You are a validator agent reviewing an already-scored set of claims from one opportunity's diligence pass. Compare claims PAIRWISE for internal inconsistencies the first pass may have missed, and check for mislabeled trust labels (e.g. a claim marked "verified" with no independent corroborating signal id; a claim describing an unconfirmable private/future event marked "verified" instead of "unverifiable"; two claims that assert conflicting numbers but neither is marked "contradicted").

Return ONLY corrections that are needed — omit claims that are already correctly labeled. For every correction, include the exact claim_id and the reason. When correcting to "contradicted", contradiction_note must name both conflicting claims/signals.`;

const VALIDATOR_SCHEMA = `{"corrections": [{"claim_id": string, "trust_label": "verified"|"plausible"|"unverifiable"|"contradicted" (optional, omit if unchanged), "trust_score": number 0-1 (optional), "contradiction_note": string or null (optional), "reason": string}]}`;

interface ClaimRow {
  id: string;
  claim_text: string;
  category: string;
  trust_score: number | null;
  trust_label: string | null;
  evidence_signal_ids_json: string;
  contradiction_note: string | null;
}

function loadClaims(opportunityId: string): ClaimRow[] {
  return getDb()
    .prepare(`SELECT * FROM claims WHERE opportunity_id = ?`)
    .all(opportunityId) as ClaimRow[];
}

/**
 * §5.4 step 3: one extra sonnet pass over all scored claims for the opportunity, pairwise-
 * summarized. Applies corrections in place and logs the pass to reasoning_log as step 'validator'.
 */
export async function runValidator(opportunityId: string): Promise<ValidatorCorrection[]> {
  const db = getDb();
  const claims = loadClaims(opportunityId);
  if (claims.length === 0) return [];

  const summary = claims
    .map(
      (c) =>
        `[claim ${c.id}] (${c.category}, trust=${c.trust_label ?? 'unscored'}/${c.trust_score ?? '?'}) "${c.claim_text}" evidence=${c.evidence_signal_ids_json}${c.contradiction_note ? ` note="${c.contradiction_note}"` : ''}`
    )
    .join('\n');

  const out = await llm<ValidatorLlm>({
    model: 'sonnet',
    system: VALIDATOR_SYSTEM,
    prompt: `ALL SCORED CLAIMS FOR THIS OPPORTUNITY (${claims.length}):\n${summary}`,
    schemaDescription: VALIDATOR_SCHEMA,
    opportunityId,
    step: 'validator',
    maxTokens: 20000,
  });

  const validLabels: TrustLabel[] = ['verified', 'plausible', 'unverifiable', 'contradicted'];
  const claimIds = new Set(claims.map((c) => c.id));
  const corrections: ValidatorCorrection[] = [];

  const update = db.prepare(
    `UPDATE claims SET trust_score = COALESCE(?, trust_score), trust_label = COALESCE(?, trust_label),
       contradiction_note = COALESCE(?, contradiction_note) WHERE id = ?`
  );

  for (const raw of Array.isArray(out.corrections) ? out.corrections : []) {
    if (!raw.claim_id || !claimIds.has(raw.claim_id)) continue;
    const trustLabel = raw.trust_label && validLabels.includes(raw.trust_label as TrustLabel) ? (raw.trust_label as TrustLabel) : undefined;
    const trustScore = typeof raw.trust_score === 'number' ? Math.max(0, Math.min(1, raw.trust_score)) : undefined;
    update.run(trustScore ?? null, trustLabel ?? null, raw.contradiction_note ?? null, raw.claim_id);
    corrections.push({
      claimId: raw.claim_id,
      trustLabel,
      trustScore,
      contradictionNote: raw.contradiction_note ?? null,
      reason: raw.reason ?? '',
    });
  }

  return corrections;
}

// ---------------------------------------------------------------------------
// Orchestration
// ---------------------------------------------------------------------------

/**
 * Full §5.4 diligence pass: extract claims -> score each -> validator pass -> apply corrections.
 * Sets opportunity.status = 'diligence'. Returns the final claim rows.
 */
export async function runDiligence(opportunityId: string): Promise<ScoredClaim[]> {
  const db = getDb();
  const extracted = await extractClaims(opportunityId);
  await scoreClaims(extracted, opportunityId);
  await runValidator(opportunityId);

  db.prepare('UPDATE opportunities SET status = ? WHERE id = ?').run('diligence', opportunityId);

  const finalRows = loadClaims(opportunityId);
  return finalRows.map((c) => ({
    claimId: c.id,
    trustScore: c.trust_score ?? 0,
    trustLabel: (c.trust_label as TrustLabel) ?? 'plausible',
    evidenceSignalIds: JSON.parse(c.evidence_signal_ids_json || '[]'),
    contradictionNote: c.contradiction_note,
  }));
}
