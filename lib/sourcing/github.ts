import type { SourcedSignal, SourcingModule } from './types';

const GITHUB_API = 'https://api.github.com';
const REPO_LIMIT = 20;

function daysAgoISODate(days: number): string {
  const d = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

function authHeaders(accept = 'application/vnd.github+json'): Record<string, string> {
  const headers: Record<string, string> = { Accept: accept };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  return headers;
}

async function githubGet<T>(url: string, accept?: string): Promise<T | null> {
  const res = await fetch(url, { headers: authHeaders(accept) });
  if (!res.ok) return null;
  if (accept === 'application/vnd.github.raw+json') {
    return (await res.text()) as unknown as T;
  }
  return (await res.json()) as T;
}

interface GhOwner {
  login: string;
  type: 'User' | 'Organization';
  html_url: string;
}

interface GhRepo {
  full_name: string;
  name: string;
  html_url: string;
  description: string | null;
  stargazers_count: number;
  owner: GhOwner;
  created_at: string;
}

interface GhSearchRepos {
  items: GhRepo[];
}

interface GhUser {
  login: string;
  name: string | null;
  bio: string | null;
  location: string | null;
  followers: number;
  html_url: string;
  blog: string | null;
  twitter_username: string | null;
  email: string | null;
}

interface GhSearchCommits {
  total_count: number;
}

async function fetchRepos(): Promise<GhRepo[]> {
  const since = daysAgoISODate(90);
  const queries = [
    `topic:ai created:>${since}`,
    `llm agents in:readme created:>${since}`,
  ];

  const seen = new Map<string, GhRepo>();
  for (const q of queries) {
    const url = `${GITHUB_API}/search/repositories?q=${encodeURIComponent(q)}&sort=stars&order=desc&per_page=20`;
    const result = await githubGet<GhSearchRepos>(url);
    for (const repo of result?.items ?? []) {
      if (!seen.has(repo.full_name)) seen.set(repo.full_name, repo);
    }
  }
  return Array.from(seen.values()).slice(0, REPO_LIMIT);
}

async function fetchReadmeExcerpt(fullName: string): Promise<string | null> {
  const text = await githubGet<string>(
    `${GITHUB_API}/repos/${fullName}/readme`,
    'application/vnd.github.raw+json'
  );
  return text ? text.slice(0, 1500) : null;
}

async function fetchCommitsLast90Days(login: string): Promise<number> {
  const since = daysAgoISODate(90);
  const result = await githubGet<GhSearchCommits>(
    `${GITHUB_API}/search/commits?q=${encodeURIComponent(`author:${login} author-date:>${since}`)}&per_page=1`
  );
  return result?.total_count ?? 0;
}

export const githubSource: SourcingModule = {
  async fetchSignals(): Promise<SourcedSignal[]> {
    const now = new Date().toISOString();
    const repos = await fetchRepos();
    const signals: SourcedSignal[] = [];
    const processedOwners = new Set<string>();

    for (const repo of repos) {
      if (repo.owner.type !== 'User') continue; // skip orgs per §4a.1

      const readme = await fetchReadmeExcerpt(repo.full_name);
      signals.push({
        source: 'github',
        sourceRef: repo.html_url,
        signalType: 'repo',
        observedAt: repo.created_at || now,
        content: {
          name: repo.full_name,
          stars: repo.stargazers_count,
          description: repo.description,
          readme_excerpt: readme,
        },
        person: {
          name: repo.owner.login,
          githubHandle: repo.owner.login,
        },
      });

      if (processedOwners.has(repo.owner.login)) continue;
      processedOwners.add(repo.owner.login);

      const profile = await githubGet<GhUser>(`${GITHUB_API}/users/${repo.owner.login}`);
      if (!profile) continue;

      const personCandidate = {
        name: profile.name || profile.login,
        githubHandle: profile.login,
        bio: profile.bio ?? undefined,
        location: profile.location ?? undefined,
        twitterHandle: profile.twitter_username ?? undefined,
        email: profile.email ?? undefined,
      };

      signals.push({
        source: 'github',
        sourceRef: profile.html_url,
        signalType: 'profile',
        observedAt: now,
        content: {
          bio: profile.bio,
          location: profile.location,
          followers: profile.followers,
        },
        person: personCandidate,
      });

      const commits = await fetchCommitsLast90Days(profile.login);
      signals.push({
        source: 'github',
        sourceRef: `${profile.html_url}?commit_activity=90d`,
        signalType: 'commit_activity',
        observedAt: now,
        content: { commits_last_90_days: commits },
        person: personCandidate,
      });
    }

    return signals;
  },
};
