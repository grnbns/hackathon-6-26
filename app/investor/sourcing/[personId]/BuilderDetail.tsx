'use client';
import { useState } from 'react';
import { Sparkline, HintLabel } from '@/components/ui';
import type { BuilderSummary } from '@/lib/builderSummary';
import { renderSignalContent, stripEvidenceTag } from '@/lib/signalFormat';

type Person = { id: string; canonical_name: string; bio: string | null; location: string | null; created_at: string };
type Signal = { id: string; source: string; source_ref: string; signal_type: string; content: string; observed_at: string };
type FounderPt = { score: number; confidence: number; rationale: string | null; computed_at: string };
type OutreachRow = { id: string; draft_md: string; status: string; email: string | null };

const SOURCE_LABEL: Record<string, string> = { github: 'GitHub', hackernews: 'Hacker News', arxiv: 'arXiv', deck: 'Pitch deck', application: 'Application' };

export function BuilderDetail({
  person,
  handles,
  signals,
  founderHistory,
  outreach,
  summary,
}: {
  person: Person;
  handles: Record<string, string>;
  signals: Signal[];
  founderHistory: FounderPt[];
  outreach: OutreachRow[];
  summary: BuilderSummary | null;
}) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const bySource: Record<string, Signal[]> = {};
  for (const s of signals) (bySource[s.source] ??= []).push(s);

  return (
    <div className="mt-4 pb-16">
      {/* header */}
      <div className="flex flex-wrap items-start justify-between gap-8">
        <div className="min-w-0">
          <h1 className="display-serif mt-3 text-5xl font-medium leading-none tracking-tight text-ink">{person.canonical_name}</h1>
          <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-muted">{person.bio ?? 'No bio on file.'}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-faint">
            <span>{person.location ?? '—'}</span>
            {handles.github && (
              <>
                <span>·</span>
                <a href={`https://github.com/${handles.github}`} target="_blank" rel="noreferrer" className="text-accent hover:underline">
                  @{handles.github}
                </a>
              </>
            )}
            {handles.twitter && (
              <>
                <span>·</span>
                <span>{handles.twitter}</span>
              </>
            )}
            {handles.linkedin && (
              <>
                <span>·</span>
                <span>{handles.linkedin}</span>
              </>
            )}
            {handles.email && (
              <>
                <span>·</span>
                <span className="num">{handles.email}</span>
              </>
            )}
          </div>
        </div>
        {founderHistory.length > 0 && (
          <div className="ink-card rounded-[22px] px-6 py-5">
            <HintLabel text="Founder Score — persistent, cross-opportunity score that follows this person across every deal" className="eyebrow">
              Founder Score
            </HintLabel>
            <div className="mt-2">
              <Sparkline points={founderHistory} />
            </div>
          </div>
        )}
      </div>

      {/* summary */}
      <div className="mt-8">
        <div className="mb-2 eyebrow">Builder summary · synthesized from their public signals</div>
        {!summary ? (
          <div className="panel px-6 py-10 text-center text-[13px] text-muted">
            {signals.length === 0 ? 'No signals on file yet.' : 'Could not generate a summary for this builder.'}
          </div>
        ) : (
          <div className="panel p-6 space-y-4">
            {summary.historyNote && <p className="text-[13px] leading-relaxed text-ink">{stripEvidenceTag(summary.historyNote)}</p>}
            {summary.traits.length > 0 && (
              <div>
                <div className="eyebrow mb-1.5">Traits</div>
                <ul className="space-y-1">
                  {summary.traits.map((t, i) => (
                    <li key={i} className="text-[12px] leading-relaxed text-muted">
                      · {stripEvidenceTag(t)}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {summary.notableProjects.length > 0 && (
              <div>
                <div className="eyebrow mb-1.5">Notable projects</div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {summary.notableProjects.map((p, i) => (
                    <div key={i} className="rounded-md border border-border bg-panel-2 px-3 py-2">
                      <div className="text-[12px] font-semibold text-ink">{p.name}</div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{stripEvidenceTag(p.description)}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* outreach */}
      {outreach.length > 0 && (
        <div className="mt-6">
          <div className="mb-2 eyebrow">Outreach draft</div>
          {outreach.map((o) => (
            <div key={o.id} className="panel p-4">
              <div className="flex items-center justify-between">
                <span className={`text-[11px] ${o.status.includes('sent') ? 'text-pos' : 'text-faint'}`}>{o.status}</span>
                <span className={`num text-[11px] ${o.email ? 'text-muted' : 'text-faint italic'}`}>{o.email ?? 'no public email on file'}</span>
              </div>
              <p className="mt-2 text-[12px] leading-relaxed text-muted">{o.draft_md}</p>
            </div>
          ))}
        </div>
      )}

      {/* signals by source */}
      <div className="mt-6">
        <div className="mb-2 eyebrow">
          Signals · {signals.length} total, from {Object.keys(bySource).length} source{Object.keys(bySource).length !== 1 ? 's' : ''}
        </div>
        {signals.length === 0 ? (
          <div className="panel px-6 py-10 text-center text-[13px] text-muted">No signals on file.</div>
        ) : (
          <div className="space-y-4">
            {Object.entries(bySource).map(([source, rows]) => (
              <div key={source} className="panel overflow-hidden">
                <div className="border-b border-border px-5 py-2.5">
                  <span className="eyebrow">
                    {SOURCE_LABEL[source] ?? source} · {rows.length}
                  </span>
                </div>
                {rows.map((s) => {
                  const readable = renderSignalContent(s.source, s.signal_type, s.content);
                  const overflow = readable.length > 300;
                  const isOpen = expanded.has(s.id);
                  const text = !overflow || isOpen ? readable : readable.slice(0, 300) + '…';
                  return (
                    <div key={s.id} className="border-b border-border/60 px-5 py-3 last:border-0">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-accent">{s.signal_type}</span>
                        <span className="num text-[10px] text-faint" title={s.source_ref}>
                          {new Date(s.observed_at).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="mt-1 whitespace-pre-wrap text-[11px] leading-relaxed text-muted">{text}</p>
                      {overflow && (
                        <button type="button" onClick={() => toggle(s.id)} className="mt-1 text-[10px] font-medium text-accent hover:underline">
                          {isOpen ? 'Show less' : 'Show more'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
