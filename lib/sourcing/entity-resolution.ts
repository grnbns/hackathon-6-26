import { randomUUID } from 'node:crypto';
import { getDb } from '@/db';
import { llm } from '@/lib/llm';

export interface PersonCandidate {
  name: string;
  githubHandle?: string;
  twitterHandle?: string;
  email?: string;
  url?: string;
  bio?: string;
  location?: string;
}

interface PersonRow {
  id: string;
  canonical_name: string;
  handles_json: string;
  bio: string | null;
  location: string | null;
}

function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function candidateHandles(candidate: PersonCandidate): Record<string, string> {
  const handles: Record<string, string> = {};
  if (candidate.githubHandle) handles.github = candidate.githubHandle.toLowerCase();
  if (candidate.twitterHandle) handles.twitter = candidate.twitterHandle.toLowerCase();
  if (candidate.email) handles.email = candidate.email.toLowerCase();
  if (candidate.url) handles.url = candidate.url.toLowerCase();
  return handles;
}

/**
 * Deterministic entity resolution per PLAN.md §1: normalize name + any shared
 * handle/email/URL -> same person. LLM fallback only on a name collision with
 * >=2 existing people.
 */
export async function resolvePerson(candidate: PersonCandidate): Promise<string> {
  const db = getDb();
  const allPeople = db.prepare('SELECT id, canonical_name, handles_json, bio, location FROM people').all() as PersonRow[];

  const wantedHandles = candidateHandles(candidate);
  if (Object.keys(wantedHandles).length > 0) {
    for (const person of allPeople) {
      let existingHandles: Record<string, string> = {};
      try {
        existingHandles = JSON.parse(person.handles_json || '{}');
      } catch {
        existingHandles = {};
      }
      for (const [key, value] of Object.entries(wantedHandles)) {
        const existingValue = existingHandles[key];
        if (existingValue && String(existingValue).toLowerCase() === value) {
          mergePerson(person, candidate, wantedHandles);
          return person.id;
        }
      }
    }
  }

  const normalized = normalizeName(candidate.name);
  const nameMatches = allPeople.filter((p) => normalizeName(p.canonical_name) === normalized);

  if (nameMatches.length === 1) {
    mergePerson(nameMatches[0], candidate, wantedHandles);
    return nameMatches[0].id;
  }

  if (nameMatches.length >= 2) {
    const resolvedId = await disambiguateWithLlm(candidate, nameMatches);
    if (resolvedId) {
      const match = nameMatches.find((p) => p.id === resolvedId);
      if (match) {
        mergePerson(match, candidate, wantedHandles);
        return match.id;
      }
    }
  }

  return createPerson(candidate, wantedHandles);
}

function mergePerson(person: PersonRow, candidate: PersonCandidate, wantedHandles: Record<string, string>) {
  const db = getDb();
  let existingHandles: Record<string, string> = {};
  try {
    existingHandles = JSON.parse(person.handles_json || '{}');
  } catch {
    existingHandles = {};
  }
  const mergedHandles = { ...wantedHandles, ...existingHandles };
  db.prepare('UPDATE people SET handles_json = ?, bio = COALESCE(bio, ?), location = COALESCE(location, ?) WHERE id = ?').run(
    JSON.stringify(mergedHandles),
    candidate.bio ?? null,
    candidate.location ?? null,
    person.id
  );
}

function createPerson(candidate: PersonCandidate, wantedHandles: Record<string, string>): string {
  const db = getDb();
  const id = randomUUID();
  db.prepare(
    `INSERT INTO people (id, canonical_name, handles_json, bio, location, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    candidate.name,
    JSON.stringify(wantedHandles),
    candidate.bio ?? null,
    candidate.location ?? null,
    new Date().toISOString()
  );
  return id;
}

async function disambiguateWithLlm(candidate: PersonCandidate, matches: PersonRow[]): Promise<string | null> {
  try {
    const result = await llm<{ person_id: string | null; reason: string }>({
      model: 'haiku',
      step: 'entity_resolution',
      prompt: `A new signal names a person "${candidate.name}"${
        candidate.bio ? ` (bio: ${candidate.bio})` : ''
      }${candidate.location ? ` (location: ${candidate.location})` : ''}. There are ${
        matches.length
      } existing people in Memory with the same normalized name:\n${matches
        .map((m, i) => `${i + 1}. id=${m.id} bio=${m.bio ?? 'none'} location=${m.location ?? 'none'} handles=${m.handles_json}`)
        .join('\n')}\n\nDecide whether the new signal refers to one of these existing people, or to a new, distinct person.`,
      schemaDescription: '{"person_id": string | null, "reason": string} — person_id is one of the listed ids if it is the same person, or null if this is a new distinct person.',
    });
    return result.person_id;
  } catch {
    return null;
  }
}
