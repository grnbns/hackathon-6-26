'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { PipelineRow } from '@/lib/ui-queries';
import { AxisChip, TrackBadge, StatusPill, ColdStartBadge, DecisionClock, Hint, HintLabel } from '@/components/ui';

type Stats = { total: number; decided: number; invested: number; flags: number; people: number };
type Filter = 'all' | 'inbound' | 'outbound';

const COLUMN_HINTS = [
  { label: 'Company', hint: 'Company name and sector' },
  { label: 'Founder', hint: "The founder's name and Founder Score (FS) — a persistent score that follows them across every deal. Not the same as the Team axis to the right, which is this specific deal's own rating." },
  { label: 'Track', hint: 'Inbound = they applied to you. Outbound = sourced by scanning GitHub/HN/arXiv.' },
  { label: 'Flags', hint: 'Number of claims marked contradicted by evidence during diligence' },
  { label: 'Clock', hint: 'Time elapsed from first signal to decision (or to now, if undecided)' },
];

const AXIS_HINTS = [
  { label: 'Team', hint: "Team axis (not the same as FS) — this deal's own 0-100 rating of the founder's track record and personal traits, informed by but independent from the persistent Founder Score shown under their name" },
  { label: 'Market', hint: 'Market axis — bull/neutral/bear read on the competitive market this company is entering' },
  { label: 'Idea', hint: 'Idea-vs-Market axis — 0-100 rating of how well this idea fits the market opportunity' },
];

export function PipelineBoard({ rows, stats }: { rows: PipelineRow[]; stats: Stats }) {
  const router = useRouter();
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
    <div className="animate-fade-up pb-16">
      {/* header */}
      <div className="max-w-2xl">
        <div className="eyebrow text-accent">Startups</div>
        <h1 className="display-serif mt-3 text-5xl font-medium leading-[0.95] text-ink sm:text-6xl">Deal Pipeline</h1>
      </div>

      {/* stats — subtle inline row, not big cards */}
      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-1.5 text-[11px] text-faint">
        <Hint text="Total people tracked across inbound applications and sourced builders" className="flex items-baseline gap-1.5">
          <span className="num font-semibold text-ink">{stats.people}</span> tracked
        </Hint>
        <Hint text="Opportunities where an investor has recorded an Invest/Pass decision" className="flex items-baseline gap-1.5">
          <span className="num font-semibold text-ink">{stats.decided}</span> decided
        </Hint>
        <Hint text="Opportunities decided as Invest" className="flex items-baseline gap-1.5">
          <span className="num font-semibold text-pos">{stats.invested}</span> invested
        </Hint>
        <Hint text="Claims marked 'contradicted' by evidence during diligence" className="flex items-baseline gap-1.5">
          <span className={`num font-semibold ${stats.flags ? 'text-neg' : 'text-ink'}`}>{stats.flags}</span> trust flags
        </Hint>
      </div>

      {/* query bar */}
      <form onSubmit={runQuery} className="glow-focus mt-10 flex items-center gap-3 rounded-[18px] border border-border bg-white/85 px-5 py-4 transition-shadow">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-[#ece9ff] text-accent">⌕</span>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Describe who you want to find — e.g. 'technical founder, healthcare, real traction, no prior VC backing'"
          className="num flex-1 bg-transparent text-[13px] text-ink placeholder:text-faint focus:outline-none"
        />
        {queryResult && (
          <button type="button" onClick={clearQuery} className="text-[11px] text-faint hover:text-muted">
            clear
          </button>
        )}
        <button type="submit" disabled={loading} className="rounded-full bg-ink px-4 py-2 text-[12px] font-semibold text-white transition-transform hover:-translate-y-0.5 disabled:opacity-50">
          {loading ? <span className="spin inline-block">◍</span> : 'Query'}
        </button>
      </form>
      <div className="mt-2 text-[11px] text-faint">
        Filters the pipeline below by meaning, not keywords — each query runs a live model call (a few seconds, longer if a new phrasing), so it's best for one-off questions. This is separate from your standing <Link href="/investor/thesis" className="text-accent hover:underline">Thesis</Link> settings, which already re-rank every opportunity automatically.
      </div>
      {queryResult && (
        <div className="mt-2 flex items-center gap-2 text-[11px] text-muted">
          <span className="text-accent">{visible.length}</span> match this compound query in one pass.
          {queryResult.note && <span className="text-faint">· {queryResult.note}</span>}
        </div>
      )}

      {/* filters */}
      <div className="mt-7 flex flex-wrap items-center gap-2">
        {(['all', 'inbound', 'outbound'] as Filter[]).map((t) => (
          <button
            key={t}
            onClick={() => setTrack(t)}
            className={`rounded-md px-2.5 py-1 text-[11px] transition-colors ${
              track === t ? 'rounded-full bg-ink text-white' : 'text-faint hover:text-ink'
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
        <div className="grid grid-cols-[1.6fr_0.9fr_0.5fr_1.5fr_0.6fr_0.7fr] gap-4 border-b border-border px-5 py-3">
          {COLUMN_HINTS.slice(0, 3).map(({ label, hint }) => (
            <HintLabel key={label} text={hint} className="eyebrow">
              {label}
            </HintLabel>
          ))}
          <div className="grid grid-cols-3 gap-4">
            {AXIS_HINTS.map(({ label, hint }) => (
              <HintLabel key={label} text={hint} className="eyebrow text-center">
                {label}
              </HintLabel>
            ))}
          </div>
          {COLUMN_HINTS.slice(3).map(({ label, hint }) => (
            <HintLabel key={label} text={hint} className="eyebrow">
              {label}
            </HintLabel>
          ))}
        </div>
        <div>
          {visible.map((r) => (
            <div
              key={r.id}
              onClick={() => router.push(`/investor/opportunity/${r.id}`)}
              className="row-hover grid cursor-pointer grid-cols-[1.6fr_0.9fr_0.5fr_1.5fr_0.6fr_0.7fr] items-center gap-4 border-b border-border/60 px-5 py-3 last:border-0"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-[13px] font-semibold text-ink">{r.company_name}</span>
                  <StatusPill status={r.status} decision={r.decision} />
                </div>
                <div className="flex items-center gap-1.5 truncate text-[11px] text-faint">
                  <span className="truncate">{r.sector ?? '—'}</span>
                  {r.on_thesis === 1 && (
                    <Hint text="Matches a sector in your active Thesis — ranked above non-matching rows, not filtered from the list">
                      <span className="shrink-0 rounded-full border border-accent/30 bg-accent/10 px-1.5 py-0.5 text-[9px] font-medium text-accent">on thesis</span>
                    </Hint>
                  )}
                </div>
              </div>
              <div className="min-w-0">
                {r.person_id ? (
                  <Link
                    href={`/investor/sourcing/${r.person_id}`}
                    onClick={(e) => e.stopPropagation()}
                    className="block truncate text-[12px] text-muted hover:text-accent hover:underline"
                  >
                    {r.person_name ?? '—'}
                  </Link>
                ) : (
                  <div className="truncate text-[12px] text-muted">{r.person_name ?? '—'}</div>
                )}
                {r.cold_start ? (
                  <ColdStartBadge />
                ) : (
                  r.founder_score != null && (
                    <HintLabel text="Founder Score — persistent, cross-opportunity score (0-100) that follows this person across every deal, independent of any single thesis" className="text-[10px] text-faint">
                      FS {r.founder_score}
                    </HintLabel>
                  )
                )}
              </div>
              <TrackBadge track={r.track} />
              <div className="grid grid-cols-3 gap-4">
                {r.axis_founder != null ? (
                  <>
                    <div className="flex justify-center">
                      <AxisChip label="Team" rating={r.axis_founder} trend={r.axis_founder_trend} kind="number" />
                    </div>
                    <div className="flex justify-center">
                      <AxisChip label="Market" rating={r.axis_market ?? 'neutral'} trend={r.axis_market_trend} kind="market" />
                    </div>
                    <div className="flex justify-center">
                      <AxisChip label="Idea" rating={r.axis_idea ?? '0'} trend={r.axis_idea_trend} kind="number" />
                    </div>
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
            </div>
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
