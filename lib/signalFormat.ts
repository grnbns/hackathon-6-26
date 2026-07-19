// lib/signalFormat.ts — turns a signal's raw content (a JSON blob for github/hackernews/arxiv,
// or already-plain text for deck/application) into a human-readable string for display.
// Pure/shared so it can run in both server and client components.

interface GithubProfileContent {
  bio?: string | null;
  location?: string | null;
  followers?: number;
}
interface GithubRepoContent {
  name?: string;
  stars?: number;
  description?: string | null;
  readme_excerpt?: string | null;
}
interface GithubCommitActivityContent {
  commits_last_90_days?: number;
}
interface HackernewsPostContent {
  title?: string;
  points?: number;
  num_comments?: number;
  url?: string | null;
  author?: string;
}
interface ArxivPaperContent {
  title?: string;
  abstract?: string;
  authors?: string[];
}

// Every llm() call is instructed to "cite the signal IDs you relied on", so evidence-tagged
// parentheticals — "(signal <uuid>)", or just a bare "(<uuid>)" — can show up anywhere in a
// sentence, not only as a trailing bullet suffix. Useful for the underlying data, but raw
// UUIDs are noise for a viewer, so strip every occurrence for display only; the untrimmed
// text is still what's stored in the DB.
const UUID_RE = '[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}';
const EVIDENCE_TAG_RE = new RegExp(`\\s*\\((?:signal\\s+)?(?:${UUID_RE}|assumption|inference)\\)`, 'gi');

export function stripEvidenceTag(text: string): string {
  return text.replace(EVIDENCE_TAG_RE, '').replace(/\s+([.,;:])/g, '$1');
}

export function renderSignalContent(source: string, signalType: string, rawContent: string): string {
  // deck/application signals are already plain "Slide N (Title): ..." / "key: value" text.
  if (source === 'deck' || source === 'application') return rawContent;

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawContent);
  } catch {
    return rawContent;
  }
  if (!parsed || typeof parsed !== 'object') return rawContent;

  if (source === 'github' && signalType === 'profile') {
    const c = parsed as GithubProfileContent;
    const parts = [
      c.bio ? `"${c.bio}"` : null,
      c.location ? `based in ${c.location}` : null,
      c.followers != null ? `${c.followers} followers` : null,
    ].filter(Boolean);
    return parts.length ? parts.join(' · ') : 'No public bio, location, or follower count.';
  }
  if (source === 'github' && signalType === 'repo') {
    const c = parsed as GithubRepoContent;
    const header = `${c.name ?? 'Repo'} — ${c.stars ?? 0} stars${c.description ? `: ${c.description}` : ''}`;
    return c.readme_excerpt ? `${header}\n\nREADME excerpt: ${c.readme_excerpt}` : header;
  }
  if (source === 'github' && signalType === 'commit_activity') {
    const c = parsed as GithubCommitActivityContent;
    return `${c.commits_last_90_days ?? 0} commits in the last 90 days`;
  }
  if (source === 'hackernews') {
    const c = parsed as HackernewsPostContent;
    return `"${c.title ?? '?'}" — ${c.points ?? 0} points, ${c.num_comments ?? 0} comments (by ${c.author ?? '?'})${c.url ? ` · ${c.url}` : ''}`;
  }
  if (source === 'arxiv') {
    const c = parsed as ArxivPaperContent;
    const authors = Array.isArray(c.authors) && c.authors.length ? `Authors: ${c.authors.join(', ')}\n\n` : '';
    return `${c.title ?? '?'}\n\n${authors}${c.abstract ?? ''}`;
  }

  // Unknown shape — fall back to a readable key: value listing instead of raw JSON.
  return Object.entries(parsed as Record<string, unknown>)
    .map(([k, v]) => `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`)
    .join('\n');
}
