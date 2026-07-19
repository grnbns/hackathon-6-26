import type { SourcedSignal, SourcingModule } from './types';

const HN_API = 'https://hn.algolia.com/api/v1/search_by_date';
const POST_LIMIT = 20;

interface HnHit {
  objectID: string;
  title: string;
  url: string | null;
  author: string;
  points: number;
  num_comments: number;
  created_at: string;
}

interface HnSearchResult {
  hits: HnHit[];
}

/** Extracts a GitHub username from a github.com URL, if present. */
function githubHandleFromUrl(url: string | null): string | undefined {
  if (!url) return undefined;
  const match = url.match(/^https?:\/\/(?:www\.)?github\.com\/([A-Za-z0-9-]+)(?:\/|$)/i);
  if (!match) return undefined;
  const handle = match[1];
  if (['orgs', 'topics', 'search', 'marketplace', 'sponsors'].includes(handle.toLowerCase())) {
    return undefined;
  }
  return handle;
}

export const hackernewsSource: SourcingModule = {
  async fetchSignals(): Promise<SourcedSignal[]> {
    const url = `${HN_API}?tags=show_hn&numericFilters=points%3E20&hitsPerPage=${POST_LIMIT}`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const result = (await res.json()) as HnSearchResult;

    return result.hits.map((hit): SourcedSignal => {
      // A Show HN linking a github.com repo attaches to the same person as the
      // GitHub profile signal — this exercises entity resolution on real data (§4a.2).
      const githubHandle = githubHandleFromUrl(hit.url);

      return {
        source: 'hackernews',
        sourceRef: `https://news.ycombinator.com/item?id=${hit.objectID}`,
        signalType: 'hn_post',
        observedAt: hit.created_at,
        content: {
          title: hit.title,
          points: hit.points,
          num_comments: hit.num_comments,
          url: hit.url,
          author: hit.author,
        },
        person: {
          name: githubHandle ?? hit.author,
          githubHandle,
        },
      };
    });
  },
};
