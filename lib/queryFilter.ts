// lib/queryFilter.ts — T7: Multi-attribute NL query compiler (PLAN.md §5.6).
//
// A QueryFilter ({must, soft}) produced by one sonnet call (see app/api/query/route.ts) is
// compiled here into SQL against a DOCUMENTED field list, executed once, then each matching
// opportunity gets a one-line "why it matches" rendered from the conditions it actually
// satisfied — no second LLM call. Unrecognized fields are dropped, never invented.

import { getDb } from '@/db';

// ---------------------------------------------------------------------------
// Documented field list — the ONLY fields the NL->filter translation may use.
// ---------------------------------------------------------------------------

export type Op = 'eq' | 'neq' | 'contains' | 'gt' | 'gte' | 'lt' | 'lte' | 'in';

export interface SignalPredicateValue {
  signal_type?: string;
  source?: string;
}

export interface ClaimPredicateValue {
  category?: string;
  trust_label?: string;
}

export type ConditionValue = string | number | string[] | SignalPredicateValue | ClaimPredicateValue;

export interface Condition {
  field: string;
  op: Op;
  value: ConditionValue;
  /** For predicate fields (has_signal/has_claim): true = "does not have". Ignored elsewhere. */
  negate?: boolean;
}

export interface QueryFilter {
  must: Condition[];
  soft: Condition[];
}

type FieldKind = 'string' | 'number' | 'predicate:signal' | 'predicate:claim';

interface FieldSpec {
  kind: FieldKind;
  ops: Op[];
  describe: (op: Op, value: ConditionValue, negate: boolean) => string;
}

const FIELDS: Record<string, FieldSpec> = {
  'company.sector': {
    kind: 'string',
    ops: ['eq', 'neq', 'contains', 'in'],
    describe: (_op, v) => `sector: ${Array.isArray(v) ? v.join('/') : v}`,
  },
  'company.geography': {
    kind: 'string',
    ops: ['eq', 'neq', 'contains', 'in'],
    describe: (_op, v) => `based in ${Array.isArray(v) ? v.join('/') : v}`,
  },
  'company.stage': {
    kind: 'string',
    ops: ['eq', 'neq', 'contains', 'in'],
    describe: (_op, v) => `stage: ${Array.isArray(v) ? v.join('/') : v}`,
  },
  'person.location': {
    kind: 'string',
    ops: ['eq', 'neq', 'contains', 'in'],
    describe: (_op, v) => `founder located in ${Array.isArray(v) ? v.join('/') : v}`,
  },
  track: {
    kind: 'string',
    ops: ['eq', 'neq'],
    describe: (_op, v) => `track: ${v}`,
  },
  status: {
    kind: 'string',
    ops: ['eq', 'neq', 'in'],
    describe: (_op, v) => `status: ${Array.isArray(v) ? v.join('/') : v}`,
  },
  decision: {
    kind: 'string',
    ops: ['eq', 'neq'],
    describe: (_op, v) => `decision: ${v}`,
  },
  'axis.founder': {
    kind: 'number',
    ops: ['eq', 'gt', 'gte', 'lt', 'lte'],
    describe: (op, v) => `Founder axis ${opSymbol(op)} ${v}`,
  },
  'axis.idea_vs_market': {
    kind: 'number',
    ops: ['eq', 'gt', 'gte', 'lt', 'lte'],
    describe: (op, v) => `Idea-vs-Market axis ${opSymbol(op)} ${v}`,
  },
  'axis.market': {
    kind: 'string',
    ops: ['eq', 'neq'],
    describe: (_op, v) => `Market axis: ${v}`,
  },
  founder_score: {
    kind: 'number',
    ops: ['eq', 'gt', 'gte', 'lt', 'lte'],
    describe: (op, v) => `Founder Score ${opSymbol(op)} ${v}`,
  },
  founder_score_confidence: {
    kind: 'number',
    ops: ['eq', 'gt', 'gte', 'lt', 'lte'],
    describe: (op, v) => `Founder Score confidence ${opSymbol(op)} ${v}`,
  },
  has_signal: {
    kind: 'predicate:signal',
    ops: ['eq'],
    describe: (_op, v, negate) => {
      const val = v as SignalPredicateValue;
      const what = val.signal_type ? `${val.signal_type} signal` : val.source ? `signal from ${val.source}` : 'signal';
      return negate ? `no ${what} on record` : `has a ${what} on record`;
    },
  },
  has_claim: {
    kind: 'predicate:claim',
    ops: ['eq'],
    describe: (_op, v, negate) => {
      const val = v as ClaimPredicateValue;
      const what = [val.category, val.trust_label].filter(Boolean).join('/') || 'claim';
      return negate ? `no ${what} claim on record` : `has a ${what} claim on record`;
    },
  },
};

function opSymbol(op: Op): string {
  return { eq: '=', neq: '!=', gt: '>', gte: '>=', lt: '<', lte: '<=', contains: 'contains', in: 'in' }[op];
}

/** The field/op/example reference injected into the NL->filter LLM prompt. */
export const FIELD_DOCS = `DOCUMENTED FIELDS — use ONLY these field names. If part of the query has no matching field below and cannot be derived from evidence, DROP that part entirely; never invent a field or fabricate a value.

- "company.sector" (string) — ops: eq, neq, contains, in. e.g. "AI infra", "healthtech".
- "company.geography" (string) — ops: eq, neq, contains, in. Company's stated geography, e.g. "San Francisco, US".
- "company.stage" (string) — ops: eq, neq, contains, in. e.g. "pre-seed", "seed".
- "person.location" (string) — ops: eq, neq, contains, in. Founder's stated location, e.g. "Berlin, Germany".
- "track" (string) — ops: eq, neq. "inbound" | "outbound".
- "status" (string) — ops: eq, neq, in. Opportunity pipeline status.
- "decision" (string) — ops: eq, neq. "invest" | "pass".
- "axis.founder" (number 0-100) — ops: eq, gt, gte, lt, lte. Latest Founder axis rating for the opportunity.
- "axis.idea_vs_market" (number 0-100) — ops: eq, gt, gte, lt, lte. Latest Idea-vs-Market axis rating.
- "axis.market" (string) — ops: eq, neq. "bull" | "neutral" | "bear". Latest Market axis rating.
- "founder_score" (number 0-100) — ops: eq, gt, gte, lt, lte. The PERSISTENT Founder Score (Memory), latest value for this person.
- "founder_score_confidence" (number 0-1) — ops: eq, gt, gte, lt, lte.
- "has_signal" (predicate) — value: {"signal_type"?: string, "source"?: string}. op "eq" = has at least one matching signal; set "negate": true for "has none". Use as evidence for qualitative asks — e.g. a "technical founder" -> {"signal_type": "repo"} (owns a code repo on record).
- "has_claim" (predicate) — value: {"category"?: "traction"|"revenue"|"team"|"product"|"market"|"other", "trust_label"?: "verified"|"plausible"|"unverifiable"|"contradicted"}. op "eq"; "negate": true for "has none". Use for asks like "enterprise traction" -> {"category": "traction"}.

Split into "must" (hard requirements — excludes non-matching rows) and "soft" (nice-to-haves that boost ranking but never exclude a row).`;

export const QUERY_FILTER_SCHEMA = `{"must": [{"field": string, "op": "eq"|"neq"|"contains"|"gt"|"gte"|"lt"|"lte"|"in", "value": string|number|string[]|{"signal_type"?:string,"source"?:string}|{"category"?:string,"trust_label"?:string}, "negate"?: boolean}], "soft": [ same shape as must ], "notes": string (optional — put any caveats about dropped criteria or evidence confidence HERE, never outside the JSON object)}`;

// ---------------------------------------------------------------------------
// Validation — drop anything not on the documented list rather than invent/guess.
// ---------------------------------------------------------------------------

function isValidCondition(c: unknown): c is Condition {
  if (!c || typeof c !== 'object') return false;
  const cond = c as Condition;
  const spec = FIELDS[cond.field];
  if (!spec) return false;
  if (!spec.ops.includes(cond.op)) return false;
  if (cond.value === undefined || cond.value === null) return false;
  return true;
}

export function sanitizeFilter(raw: unknown): QueryFilter {
  const obj = (raw ?? {}) as Partial<QueryFilter>;
  const must = Array.isArray(obj.must) ? obj.must.filter(isValidCondition) : [];
  const soft = Array.isArray(obj.soft) ? obj.soft.filter(isValidCondition) : [];
  return { must, soft };
}

// ---------------------------------------------------------------------------
// SQL compilation of `must` conditions (§5.6: "lib/queryFilter.ts compiles it to SQL")
// ---------------------------------------------------------------------------

function stringColumnRef(field: string): string | null {
  switch (field) {
    case 'company.sector':
      return 'c.sector';
    case 'company.geography':
      return 'c.geography';
    case 'company.stage':
      return 'c.stage';
    case 'person.location':
      return 'p.location';
    case 'track':
      return 'o.track';
    case 'status':
      return 'o.status';
    case 'decision':
      return 'o.decision';
    case 'axis.market':
      return `(SELECT rating FROM axis_scores ax WHERE ax.opportunity_id = o.id AND ax.axis = 'market' ORDER BY ax.computed_at DESC LIMIT 1)`;
    default:
      return null;
  }
}

function numericExprRef(field: string): string | null {
  switch (field) {
    case 'axis.founder':
      return `CAST((SELECT rating FROM axis_scores ax WHERE ax.opportunity_id = o.id AND ax.axis = 'founder' ORDER BY ax.computed_at DESC LIMIT 1) AS REAL)`;
    case 'axis.idea_vs_market':
      return `CAST((SELECT rating FROM axis_scores ax WHERE ax.opportunity_id = o.id AND ax.axis = 'idea_vs_market' ORDER BY ax.computed_at DESC LIMIT 1) AS REAL)`;
    case 'founder_score':
      return `(SELECT score FROM founder_scores fs WHERE fs.person_id = o.person_id ORDER BY fs.computed_at DESC LIMIT 1)`;
    case 'founder_score_confidence':
      return `(SELECT confidence FROM founder_scores fs WHERE fs.person_id = o.person_id ORDER BY fs.computed_at DESC LIMIT 1)`;
    default:
      return null;
  }
}

function buildStringClause(colExpr: string, op: Op, value: ConditionValue, params: unknown[]): string {
  if (op === 'in' && Array.isArray(value)) {
    const placeholders = value.map(() => '?').join(', ');
    params.push(...value.map((v) => String(v).toLowerCase()));
    return `LOWER(${colExpr}) IN (${placeholders})`;
  }
  const v = String(value).toLowerCase();
  if (op === 'contains') {
    params.push(`%${v}%`);
    return `LOWER(${colExpr}) LIKE ?`;
  }
  if (op === 'neq') {
    params.push(v);
    return `(${colExpr} IS NULL OR LOWER(${colExpr}) != ?)`;
  }
  params.push(v);
  return `LOWER(${colExpr}) = ?`;
}

function buildNumericClause(expr: string, op: Op, value: ConditionValue, params: unknown[]): string {
  const v = Number(value);
  const symbol = { eq: '=', neq: '!=', gt: '>', gte: '>=', lt: '<', lte: '<=' }[op as 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte'];
  params.push(v);
  return `${expr} ${symbol} ?`;
}

function buildPredicateClause(field: 'has_signal' | 'has_claim', condition: Condition, params: unknown[]): string {
  const negate = Boolean(condition.negate);
  if (field === 'has_signal') {
    const v = condition.value as SignalPredicateValue;
    const clauses: string[] = ['(s.person_id = o.person_id OR s.company_id = o.company_id)'];
    if (v.signal_type) {
      clauses.push('s.signal_type = ?');
      params.push(v.signal_type);
    }
    if (v.source) {
      clauses.push('s.source = ?');
      params.push(v.source);
    }
    const exists = `EXISTS (SELECT 1 FROM signals s WHERE ${clauses.join(' AND ')})`;
    return negate ? `NOT ${exists}` : exists;
  } else {
    const v = condition.value as ClaimPredicateValue;
    const clauses: string[] = ['cl.opportunity_id = o.id'];
    if (v.category) {
      clauses.push('cl.category = ?');
      params.push(v.category);
    }
    if (v.trust_label) {
      clauses.push('cl.trust_label = ?');
      params.push(v.trust_label);
    }
    const exists = `EXISTS (SELECT 1 FROM claims cl WHERE ${clauses.join(' AND ')})`;
    return negate ? `NOT ${exists}` : exists;
  }
}

function conditionToSql(condition: Condition, params: unknown[]): string | null {
  const spec = FIELDS[condition.field];
  if (!spec) return null;

  if (spec.kind === 'predicate:signal') return buildPredicateClause('has_signal', condition, params);
  if (spec.kind === 'predicate:claim') return buildPredicateClause('has_claim', condition, params);

  const strCol = stringColumnRef(condition.field);
  if (spec.kind === 'string' && strCol) return buildStringClause(strCol, condition.op, condition.value, params);

  const numExpr = numericExprRef(condition.field);
  if (spec.kind === 'number' && numExpr) return buildNumericClause(numExpr, condition.op, condition.value, params);

  return null;
}

/** Compiles `must` conditions to a single SQL WHERE-bound candidate query. */
export function compileMustToSql(must: Condition[]): { sql: string; params: unknown[] } {
  const params: unknown[] = [];
  const clauses = must.map((c) => conditionToSql(c, params)).filter((s): s is string => Boolean(s));
  const where = clauses.length ? clauses.join(' AND ') : '1=1';
  const sql = `
    SELECT DISTINCT o.id AS opportunity_id, c.name AS company_name, p.canonical_name AS person_name,
           o.track, o.status, o.decision, o.first_signal_at
      FROM opportunities o
      LEFT JOIN companies c ON o.company_id = c.id
      LEFT JOIN people p ON o.person_id = p.id
     WHERE ${where}
  `;
  return { sql, params };
}

// ---------------------------------------------------------------------------
// JS-side condition evaluation (for why-lines and soft-ranking — no second LLM call)
// ---------------------------------------------------------------------------

interface OpportunityContext {
  companySector: string | null;
  companyGeography: string | null;
  companyStage: string | null;
  personLocation: string | null;
  track: string;
  status: string;
  decision: string | null;
  axisFounder: number | null;
  axisIdeaVsMarket: number | null;
  axisMarket: string | null;
  founderScore: number | null;
  founderScoreConfidence: number | null;
  signalTypes: Set<string>;
  signalSources: Set<string>;
  claimKeys: Set<string>; // `${category}|${trust_label}` and `${category}|*`
}

function loadOpportunityContext(opportunityId: string, personId: string | null): OpportunityContext {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT o.track, o.status, o.decision, c.sector AS company_sector, c.geography AS company_geography,
              c.stage AS company_stage, p.location AS person_location
         FROM opportunities o
         LEFT JOIN companies c ON o.company_id = c.id
         LEFT JOIN people p ON o.person_id = p.id
        WHERE o.id = ?`
    )
    .get(opportunityId) as {
    track: string;
    status: string;
    decision: string | null;
    company_sector: string | null;
    company_geography: string | null;
    company_stage: string | null;
    person_location: string | null;
  };

  const axisRows = db
    .prepare(
      `SELECT axis, rating FROM axis_scores WHERE opportunity_id = ?
        AND (opportunity_id, axis, computed_at) IN (
          SELECT opportunity_id, axis, MAX(computed_at) FROM axis_scores WHERE opportunity_id = ? GROUP BY axis
        )`
    )
    .all(opportunityId, opportunityId) as { axis: string; rating: string }[];
  const axisMap = new Map(axisRows.map((r) => [r.axis, r.rating]));

  const founderScoreRow = personId
    ? (db
        .prepare(`SELECT score, confidence FROM founder_scores WHERE person_id = ? ORDER BY computed_at DESC LIMIT 1`)
        .get(personId) as { score: number; confidence: number } | undefined)
    : undefined;

  const signalRows = db
    .prepare(
      `SELECT DISTINCT signal_type, source FROM signals WHERE person_id = ? OR company_id = (
          SELECT company_id FROM opportunities WHERE id = ?
        )`
    )
    .all(personId, opportunityId) as { signal_type: string; source: string }[];

  const claimRows = db
    .prepare(`SELECT category, trust_label FROM claims WHERE opportunity_id = ?`)
    .all(opportunityId) as { category: string; trust_label: string | null }[];

  const founderRating = axisMap.get('founder');
  const ideaRating = axisMap.get('idea_vs_market');

  return {
    companySector: row.company_sector,
    companyGeography: row.company_geography,
    companyStage: row.company_stage,
    personLocation: row.person_location,
    track: row.track,
    status: row.status,
    decision: row.decision,
    axisFounder: founderRating != null ? Number(founderRating) : null,
    axisIdeaVsMarket: ideaRating != null ? Number(ideaRating) : null,
    axisMarket: axisMap.get('market') ?? null,
    founderScore: founderScoreRow?.score ?? null,
    founderScoreConfidence: founderScoreRow?.confidence ?? null,
    signalTypes: new Set(signalRows.map((s) => s.signal_type)),
    signalSources: new Set(signalRows.map((s) => s.source)),
    claimKeys: new Set(claimRows.flatMap((c) => [`${c.category}|${c.trust_label ?? ''}`, `${c.category}|*`])),
  };
}

function stringFieldValue(ctx: OpportunityContext, field: string): string | null {
  switch (field) {
    case 'company.sector':
      return ctx.companySector;
    case 'company.geography':
      return ctx.companyGeography;
    case 'company.stage':
      return ctx.companyStage;
    case 'person.location':
      return ctx.personLocation;
    case 'track':
      return ctx.track;
    case 'status':
      return ctx.status;
    case 'decision':
      return ctx.decision;
    case 'axis.market':
      return ctx.axisMarket;
    default:
      return null;
  }
}

function numericFieldValue(ctx: OpportunityContext, field: string): number | null {
  switch (field) {
    case 'axis.founder':
      return ctx.axisFounder;
    case 'axis.idea_vs_market':
      return ctx.axisIdeaVsMarket;
    case 'founder_score':
      return ctx.founderScore;
    case 'founder_score_confidence':
      return ctx.founderScoreConfidence;
    default:
      return null;
  }
}

function evaluateStringCondition(actual: string | null, op: Op, value: ConditionValue): boolean {
  if (actual == null) return op === 'neq';
  const a = actual.toLowerCase();
  if (op === 'in' && Array.isArray(value)) return value.some((v) => a === String(v).toLowerCase());
  if (op === 'contains') return a.includes(String(value).toLowerCase());
  if (op === 'neq') return a !== String(value).toLowerCase();
  return a === String(value).toLowerCase();
}

function evaluateNumericCondition(actual: number | null, op: Op, value: ConditionValue): boolean {
  if (actual == null) return false;
  const v = Number(value);
  switch (op) {
    case 'gt':
      return actual > v;
    case 'gte':
      return actual >= v;
    case 'lt':
      return actual < v;
    case 'lte':
      return actual <= v;
    case 'neq':
      return actual !== v;
    default:
      return actual === v;
  }
}

export function evaluateCondition(ctx: OpportunityContext, condition: Condition): boolean {
  const spec = FIELDS[condition.field];
  if (!spec) return false;

  if (spec.kind === 'predicate:signal') {
    const v = condition.value as SignalPredicateValue;
    const has =
      (!v.signal_type || ctx.signalTypes.has(v.signal_type)) && (!v.source || ctx.signalSources.has(v.source));
    return condition.negate ? !has : has;
  }
  if (spec.kind === 'predicate:claim') {
    const v = condition.value as ClaimPredicateValue;
    const key = v.trust_label ? `${v.category ?? ''}|${v.trust_label}` : `${v.category ?? ''}|*`;
    const has = v.category ? ctx.claimKeys.has(key) || (!v.trust_label && ctx.claimKeys.has(`${v.category}|*`)) : false;
    return condition.negate ? !has : has;
  }
  if (spec.kind === 'string') return evaluateStringCondition(stringFieldValue(ctx, condition.field), condition.op, condition.value);
  return evaluateNumericCondition(numericFieldValue(ctx, condition.field), condition.op, condition.value);
}

function describeCondition(condition: Condition): string {
  const spec = FIELDS[condition.field];
  if (!spec) return '';
  return spec.describe(condition.op, condition.value, Boolean(condition.negate));
}

// ---------------------------------------------------------------------------
// Top-level entry point
// ---------------------------------------------------------------------------

export interface QueryResult {
  opportunityId: string;
  companyName: string | null;
  personName: string | null;
  whyItMatches: string;
  softMatchCount: number;
}

/**
 * §5.6: compiles `must` to SQL and executes it once, then evaluates all `must`+`soft`
 * conditions in JS per candidate to rank (by soft-match count) and render each row's
 * "why it matches" line — no second LLM call.
 */
export function runQuery(rawFilter: unknown): { filter: QueryFilter; results: QueryResult[] } {
  const filter = sanitizeFilter(rawFilter);
  const db = getDb();
  const { sql, params } = compileMustToSql(filter.must);
  const candidates = db.prepare(sql).all(...params) as {
    opportunity_id: string;
    company_name: string | null;
    person_name: string | null;
  }[];

  const personIdByOpp = new Map(
    (
      db
        .prepare(`SELECT id, person_id FROM opportunities WHERE id IN (${candidates.map(() => '?').join(',') || 'NULL'})`)
        .all(...candidates.map((c) => c.opportunity_id)) as { id: string; person_id: string | null }[]
    ).map((r) => [r.id, r.person_id])
  );

  const results: QueryResult[] = candidates.map((row) => {
    const ctx = loadOpportunityContext(row.opportunity_id, personIdByOpp.get(row.opportunity_id) ?? null);
    const matchedMust = filter.must.filter((c) => evaluateCondition(ctx, c));
    const matchedSoft = filter.soft.filter((c) => evaluateCondition(ctx, c));
    const whyItMatches = [...matchedMust, ...matchedSoft].map(describeCondition).filter(Boolean).join('; ') || 'matches the query';
    return {
      opportunityId: row.opportunity_id,
      companyName: row.company_name,
      personName: row.person_name,
      whyItMatches,
      softMatchCount: matchedSoft.length,
    };
  });

  results.sort((a, b) => b.softMatchCount - a.softMatchCount);
  return { filter, results };
}
