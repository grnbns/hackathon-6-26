'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import type { PipelineRow } from '@/lib/ui-queries';
import { AxisChip, TrackBadge, StatusPill, ColdStartBadge, DecisionClock } from '@/components/ui';

type Stats = { total: number; decided: number; invested: number; flags: number; people: number };
type Filter = 'all' | 'inbound' | 'outbound';

export function PipelineBoard({ rows, stats, thesisName }: { rows: PipelineRow[]; stats: Stats; thesisName: string | null }) {
  const [track, setTrack] = useState<Filter>('all');
  const [showScreenedOut, setShowScreenedOut] = useState(false);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(false);
  const [queryResult, setQueryResult] = useState<null | { ids: Set<string>; why: Map<string, string>; note: string | null }>(null);

  async function runQuery(e: React.FormEvent) {
    e.preventDefault();
    if (!q.trim()) {
      setQueryResult(null);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/query', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: q }) });
      const data = await res.json();
      const ids = new Set<string>((data.results ?? []).map((r: { opportunityId: string }) => r.opportunityId));
      const why = new Map<string, string>((data.results ?? []).map((r: { opportunityId: string; whyItMatches: string }) => [r.opportunityId, r.whyItMatches]));
      setQueryResult({ ids, why, note: data.filter?.notes ?? null });
    } catch {
      setQueryResult({ ids: new Set(), why: new Map(), note: 'query failed' });
    } finally {
      setLoading(false);
    }
  }

  function clearQuery() {
    setQ('');
    setQueryResult(null);
  }

  const visible = useMemo(() => {
    let r = rows;
    if (track !== 'all') r = r.filter((x) => x.track === track);
    if (!showScreenedOut) r = r.filter((x) => x.status !== 'screened_out');
    if (queryResult) r = r.filter((x) => queryResult.ids.has(x.id));
    return r;
  }, [rows, track, showScreenedOut, queryResult]);

  return (
    <div className="animate-fade-up">
      {/* header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow">{thesisName ? `Filtered through — ${thesisName}` : 'Pipeline'}</div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Deal Pipeline</h1>
        </div>
        <div className="grid grid-cols-4 gap-2">
          <MiniStat label="Tracked" value={stats.people} />
          <MiniStat label="Decided" value={stats.decided} />
          <MiniStat label="Invested" value={stats.invested} tone="text-pos" />
          <MiniStat label="Trust flags" value={stats.flags} tone={stats.flags ? 'text-neg' : 'text-muted'} />
        </div>
      </div>

      {/* query bar */}
      <form onSubmit={runQuery} className="glow-focus mt-6 flex items-center gap-3 rounded-xl border border-border bg-panel px-4 py-3 transition-shadow">
        <span className="text-accent">⌕</span>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Ask anything — e.g. technical founder, healthcare, real traction, no prior VC backing"
          className="num flex-1 bg-transparent text-[13px] text-[#e6edf3] placeholder:text-faint focus:outline-none"
        />
        {queryResult && (
          <button type="button" onClick={clearQuery} className="text-[11px] text-faint hover:text-muted">
            clear
          </button>
        )}
        <button type="submit" disabled={loading} className="rounded-md border border-accent/30 bg-accent/10 px-3 py-1 text-[12px] text-accent hover:bg-accent/20 disabled:opacity-50">
          {loading ? <span className="spin inline-block">◍</span> : 'Query'}
        </button>
      </form>
      {queryResult && (
        <div className="mt-2 flex items-center gap-2 text-[11px] text-muted">
          <span className="text-accent">{visible.length}</span> match this compound query in one pass.
          {queryResult.note && <span className="text-faint">· {queryResult.note}</span>}
        </div>
      )}

      {/* filters */}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {(['all', 'inbound', 'outbound'] as Filter[]).map((t) => (
          <button
            key={t}
            onClick={() => setTrack(t)}
            className={`rounded-md px-2.5 py-1 text-[11px] transition-colors ${
              track === t ? 'bg-white/8 text-[#e6edf3]' : 'text-faint hover:text-muted'
            }`}
          >
            {t === 'all' ? 'All tracks' : t}
          </button>
        ))}
        <span className="mx-1 h-4 w-px bg-border" />
        <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-faint hover:text-muted">
          <input type="checkbox" checked={showScreenedOut} onChange={(e) => setShowScreenedOut(e.target.checked)} className="accent-accent" />
          show screened-out
        </label>
      </div>

      {/* table */}
      <div className="panel mt-4 overflow-hidden">
        <div className="grid grid-cols-[1.6fr_0.9fr_0.5fr_1.5fr_0.6fr_0.7fr] gap-4 border-b border-border px-5 py-2.5">
          {['Company', 'Founder', 'Track', 'Founder · Market · Idea', 'Flags', 'Clock'].map((h) => (
            <span key={h} className="eyebrow">
              {h}
            </span>
          ))}
        </div>
        <div>
          {visible.map((r) => (
            <Link
              key={r.id}
              href={`/investor/opportunity/${r.id}`}
              className="row-hover grid grid-cols-[1.6fr_0.9fr_0.5fr_1.5fr_0.6fr_0.7fr] items-center gap-4 border-b border-border/60 px-5 py-3 last:border-0"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-[13px] font-medium text-[#e6edf3]">{r.company_name}</span>
                  <StatusPill status={r.status} decision={r.decision} />
                </div>
                <div className="truncate text-[11px] text-faint">{r.sector ?? '—'}</div>
              </div>
              <div className="min-w-0">
                <div className="truncate text-[12px] text-muted">{r.person_name ?? '—'}</div>
                {r.cold_start ? <ColdStartBadge /> : <span className="text-[10px] text-faint">{r.founder_score != null ? `FS ${r.founder_score}` : ''}</span>}
              </div>
              <TrackBadge track={r.track} />
              <div className="flex items-center gap-4">
                {r.axis_founder != null ? (
                  <>
                    <AxisChip label="Founder" rating={r.axis_founder} trend={r.axis_founder_trend} kind="number" />
                    <AxisChip label="Market" rating={r.axis_market ?? 'neutral'} trend={r.axis_market_trend} kind="market" />
                    <AxisChip label="Idea" rating={r.axis_idea ?? '0'} trend={r.axis_idea_trend} kind="number" />
                  </>
                ) : (
                  <span className="text-[11px] text-faint">not scored</span>
                )}
              </div>
              <div>
                {r.trust_flags > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-neg/30 bg-neg/10 px-1.5 py-0.5 text-[11px] font-semibold text-neg">
                    ⚑ {r.trust_flags}
                  </span>
                ) : (
                  <span className="text-[11px] text-faint">—</span>
                )}
              </div>
              <div className="flex items-center justify-between gap-2">
                <DecisionClock firstSignalAt={r.first_signal_at} decidedAt={r.decided_at} />
                {queryResult?.why.get(r.id) && <span className="text-accent">✦</span>}
              </div>
              {queryResult?.why.get(r.id) && (
                <div className="col-span-6 -mt-1 pl-0 text-[11px] text-accent/80">↳ {queryResult.why.get(r.id)}</div>
              )}
            </Link>
          ))}
          {visible.length === 0 && (
            <div className="px-5 py-16 text-center text-[12px] text-faint">
              {queryResult ? 'No opportunities match this query.' : 'No opportunities yet — run a scan or take an inbound application.'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function MiniStat({ label, value, tone = 'text-[#e6edf3]' }: { label: string; value: number; tone?: string }) {
  return (
    <div className="rounded-lg border border-border bg-panel px-3 py-1.5 text-right">
      <div className="eyebrow">{label}</div>
      <div className={`num text-lg font-semibold ${tone}`}>{value}</div>
    </div>
  );
}
