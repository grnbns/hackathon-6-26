import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { getDb } from '@/db';
import { githubSource } from '@/lib/sourcing/github';
import { hackernewsSource } from '@/lib/sourcing/hackernews';
import { arxivSource } from '@/lib/sourcing/arxiv';
import { resolvePerson, type PersonCandidate } from '@/lib/sourcing/entity-resolution';
import type { SourcedSignal, SourcingModule } from '@/lib/sourcing/types';
import { computeFounderScore } from '@/lib/scoring';
import { maybeDraftOutreach } from '@/lib/outreach';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

// Bound every scan cycle to <=30 new candidate people so demos are fast (§4a).
const MAX_NEW_PEOPLE_PER_SCAN = 30;
// Bound Founder Score recomputation per scan — keeps LLM cost/latency predictable.
const MAX_SCORED_PER_SCAN = 15;

const SOURCES: { name: SourcedSignal['source']; module: SourcingModule }[] = [
  { name: 'github', module: githubSource },
  { name: 'hackernews', module: hackernewsSource },
  { name: 'arxiv', module: arxivSource },
];

function peopleCount(db: ReturnType<typeof getDb>): number {
  return (db.prepare('SELECT COUNT(*) as n FROM people').get() as { n: number }).n;
}

/** Resolves a person candidate but refuses to create new people once the
 * per-scan cap is spent, leaving the signal unattributed instead. */
async function resolveCapped(
  db: ReturnType<typeof getDb>,
  candidate: PersonCandidate | null | undefined,
  budget: { remaining: number }
): Promise<string | null> {
  if (!candidate || !candidate.name) return null;

  const before = peopleCount(db);
  const id = await resolvePerson(candidate);
  const created = peopleCount(db) > before;

  if (created) {
    if (budget.remaining <= 0) {
      db.prepare('DELETE FROM people WHERE id = ?').run(id);
      return null;
    }
    budget.remaining--;
  }

  return id;
}

export async function POST() {
  const db = getDb();
  const budget = { remaining: MAX_NEW_PEOPLE_PER_SCAN };

  const fetched = await Promise.allSettled(SOURCES.map((s) => s.module.fetchSignals()));

  const errors: string[] = [];
  const fetchCounts: Record<string, number> = {};
  const allSignals: SourcedSignal[] = [];

  fetched.forEach((result, i) => {
    const name = SOURCES[i].name;
    if (result.status === 'fulfilled') {
      fetchCounts[name] = result.value.length;
      allSignals.push(...result.value);
    } else {
      fetchCounts[name] = 0;
      errors.push(`${name}: ${String(result.reason)}`);
    }
  });

  const insertStmt = db.prepare(
    `INSERT OR IGNORE INTO signals
       (id, person_id, company_id, source, source_ref, signal_type, content, observed_at, ingested_at, dedup_key)
     VALUES (@id, @person_id, NULL, @source, @source_ref, @signal_type, @content, @observed_at, @ingested_at, @dedup_key)`
  );

  let inserted = 0;
  let duplicates = 0;
  const insertedBySource: Record<string, number> = { github: 0, hackernews: 0, arxiv: 0 };
  const touchedPeople = new Set<string>();

  for (const sig of allSignals) {
    const personId = await resolveCapped(db, sig.person, budget);
    if (personId) touchedPeople.add(personId);
    for (const extra of sig.extraPeople ?? []) {
      const extraId = await resolveCapped(db, extra, budget);
      if (extraId) touchedPeople.add(extraId);
    }

    const dedupKey = `${sig.source}:${sig.sourceRef}:${sig.signalType}`;
    const info = insertStmt.run({
      id: randomUUID(),
      person_id: personId,
      source: sig.source,
      source_ref: sig.sourceRef,
      signal_type: sig.signalType,
      content: JSON.stringify(sig.content),
      observed_at: sig.observedAt,
      ingested_at: new Date().toISOString(),
      dedup_key: dedupKey,
    });

    if (info.changes > 0) {
      inserted++;
      insertedBySource[sig.source] = (insertedBySource[sig.source] ?? 0) + 1;
    } else {
      duplicates++;
    }
  }

  // §5.1/§5.7: recompute the persistent Founder Score for people touched this cycle, then
  // draft outreach (§5.7) for anyone freshly crossing the >=70 threshold.
  let outreachDrafted = 0;
  for (const personId of Array.from(touchedPeople).slice(0, MAX_SCORED_PER_SCAN)) {
    try {
      await computeFounderScore(personId);
      if (await maybeDraftOutreach(personId)) outreachDrafted++;
    } catch (e) {
      errors.push(`founder score ${personId}: ${String((e as Error).message ?? e)}`);
    }
  }

  return NextResponse.json({
    fetched: fetchCounts,
    signals_inserted: inserted,
    signals_inserted_by_source: insertedBySource,
    duplicates_skipped: duplicates,
    new_people_created: MAX_NEW_PEOPLE_PER_SCAN - budget.remaining,
    outreach_drafts_created: outreachDrafted,
    errors,
  });
}
