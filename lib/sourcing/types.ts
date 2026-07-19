import type { PersonCandidate } from './entity-resolution';

export interface SourcedSignal {
  source: 'github' | 'hackernews' | 'arxiv';
  sourceRef: string; // URL: every signal must be traceable
  signalType: string; // 'repo' | 'commit_activity' | 'profile' | 'hn_post' | 'paper'
  content: unknown; // JSON-serializable payload
  observedAt: string; // ISO-8601
  /** Primary person this signal is attributed to, resolved via entity resolution. */
  person?: PersonCandidate | null;
  /** Additional people to ensure exist in Memory (e.g. co-authors) without owning this signal. */
  extraPeople?: PersonCandidate[];
}

/** Interface every source module implements — adding a source is a one-file change. */
export interface SourcingModule {
  fetchSignals(): Promise<SourcedSignal[]>;
}
