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

// Per-source time budget — one slow/rate-limited source (e.g. GitHub) must not block the
// other two or leave the whole scan hanging with no feedback.
const SOURCE_TIMEOUT_MS = 20_000;

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms / 1000}s`)), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      }
    );
  });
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

  const fetched = await Promise.allSettled(
    SOURCES.map((s) => withTimeout(s.module.fetchSignals(), SOURCE_TIMEOUT_MS, s.name))
  );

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
  // draft outreach (§5.7) for anyone freshly crossing the >=70 threshold. Run these in
  // parallel (each person is independent) so one slow/retrying LLM call doesn't serialize
  // the whole scan behind it.
  const scoreResults = await Promise.allSettled(
    Array.from(touchedPeople)
      .slice(0, MAX_SCORED_PER_SCAN)
      .map(async (personId) => {
        await computeFounderScore(personId);
        return maybeDraftOutreach(personId);
      })
  );
  let outreachDrafted = 0;
  scoreResults.forEach((r) => {
    if (r.status === 'fulfilled') {
      if (r.value) outreachDrafted++;
    } else {
      errors.push(`founder score: ${String((r.reason as Error)?.message ?? r.reason)}`);
    }
  });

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
