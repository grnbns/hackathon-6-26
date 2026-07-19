// app/api/query/route.ts — T7: POST /api/query (PLAN.md §5.6).
//
// Translates a natural-language multi-attribute query into a documented JSON filter object
// (ONE sonnet call), compiles it to SQL, and returns ranked matching opportunities each with
// a one-line "why it matches" — resolved entirely in code, no second LLM call.

import { NextRequest, NextResponse } from 'next/server';
import { llm } from '@/lib/llm';
import { FIELD_DOCS, QUERY_FILTER_SCHEMA, runQuery, type QueryFilter } from '@/lib/queryFilter';

export const dynamic = 'force-dynamic';

const QUERY_SYSTEM = `You translate a venture investor's natural-language search into a structured filter object for querying the opportunity pipeline in ONE pass — the whole compound query must be resolved in this single response, not split across multiple calls.

${FIELD_DOCS}

Output ONLY the JSON object — nothing before the opening brace or after the closing brace. If you need to note a dropped criterion or a confidence caveat (per the evidence instruction below), put it in the optional top-level "notes" string field of the JSON — never as prose outside the JSON object.`;

async function translateQuery(query: string): Promise<QueryFilter> {
  const raw = await llm<QueryFilter>({
    model: 'sonnet',
    system: QUERY_SYSTEM,
    prompt: `QUERY: "${query}"\n\nTranslate this into the documented filter shape.`,
    schemaDescription: QUERY_FILTER_SCHEMA,
    step: 'query',
    maxTokens: 4000,
  });
  return raw;
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'invalid JSON body' }, { status: 400 });
  }

  const query = (body as { query?: unknown })?.query;
  if (typeof query !== 'string' || !query.trim()) {
    return NextResponse.json({ error: '"query" (string) is required' }, { status: 400 });
  }

  const rawFilter = await translateQuery(query);
  const { filter, results } = runQuery(rawFilter);

  return NextResponse.json({ query, filter, results });
}
