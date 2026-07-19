import type { SourcedSignal, SourcingModule } from './types';

const ARXIV_API = 'http://export.arxiv.org/api/query';
const PAPER_LIMIT = 20;
const LOOKBACK_DAYS = 30;

interface ArxivEntry {
  id: string;
  title: string;
  summary: string;
  published: string;
  authors: string[];
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function extractTag(block: string, tag: string): string | null {
  const match = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`));
  return match ? decodeXmlEntities(match[1]).trim() : null;
}

/** Minimal Atom feed parser — arXiv's response shape is stable enough that a
 * regex-based extractor avoids pulling in an XML dependency for a hackathon build. */
function parseAtomEntries(xml: string): ArxivEntry[] {
  const entries: ArxivEntry[] = [];
  const entryMatches = xml.match(/<entry>[\s\S]*?<\/entry>/g) ?? [];

  for (const block of entryMatches) {
    const id = extractTag(block, 'id');
    const title = extractTag(block, 'title')?.replace(/\s+/g, ' ');
    const summary = extractTag(block, 'summary')?.replace(/\s+/g, ' ');
    const published = extractTag(block, 'published');
    const authors = Array.from(block.matchAll(/<author>\s*<name>([\s\S]*?)<\/name>/g)).map((m) =>
      decodeXmlEntities(m[1]).trim()
    );

    if (id && title && summary && published) {
      entries.push({ id, title, summary, published, authors });
    }
  }
  return entries;
}

export const arxivSource: SourcingModule = {
  async fetchSignals(): Promise<SourcedSignal[]> {
    const url = `${ARXIV_API}?search_query=cat:cs.AI+OR+cat:cs.LG&sortBy=submittedDate&sortOrder=descending&max_results=${PAPER_LIMIT}`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const xml = await res.text();
    const entries = parseAtomEntries(xml);

    const cutoff = Date.now() - LOOKBACK_DAYS * 24 * 60 * 60 * 1000;
    const recent = entries.filter((e) => new Date(e.published).getTime() >= cutoff);

    return recent.slice(0, PAPER_LIMIT).map((entry): SourcedSignal => {
      const [firstAuthor, ...coAuthors] = entry.authors;
      return {
        source: 'arxiv',
        sourceRef: entry.id,
        signalType: 'paper',
        observedAt: entry.published,
        content: {
          title: entry.title,
          abstract: entry.summary,
          authors: entry.authors,
        },
        // Authors become low-confidence people rows — deliberately thin
        // profiles that exercise the cold-start path (§4a.3).
        person: firstAuthor ? { name: firstAuthor } : null,
        extraPeople: coAuthors.map((name) => ({ name })),
      };
    });
  },
};
