'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { HintLabel } from '@/components/ui';

type Stats = { bySource: { source: string; c: number }[]; outboundPeople: number; totalSignals: number };
type Person = { id: string; canonical_name: string; location: string | null; founder_score: number | null; founder_confidence: number | null; signal_count: number; github: string | null };
type Outreach = { id: string; person_name: string | null; founder_score: number | null; draft_md: string; status: string; email: string | null }[];

type ScanResult = {
  fetched?: Record<string, number>;
  signals_inserted?: number;
  signals_inserted_by_source?: Record<string, number>;
  duplicates_skipped?: number;
  new_people_created?: number;
  errors?: string[];
};

const CLIENT_SCAN_TIMEOUT_MS = 90_000;

export function SourcingConsole({ stats, people, outreach }: { stats: Stats; people: Person[]; outreach: Outreach }) {
  const router = useRouter();
  const [scanning, setScanning] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);

  async function send(outreachId: string) {
    setBusyId(outreachId);
    try {
      await fetch('/api/outreach/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ outreachId }),
      });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function simulateApply(outreachId: string) {
    setBusyId(outreachId);
    try {
      const res = await fetch('/api/outreach/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ outreachId }),
      });
      const data = await res.json();
      router.refresh();
      if (data?.opportunityId) router.push(`/investor/opportunity/${data.opportunityId}`);
    } finally {
      setBusyId(null);
    }
  }

  async function runScan() {
    setScanning(true);
    setResult(null);
    setElapsed(0);
    setLog(['→ opening connections to GitHub · Hacker News · arXiv…']);
    const tick = (s: string) => setLog((l) => [...l, s]);
    const timers = [
      setTimeout(() => tick('· GitHub — searching topic:ai repos created since 2026-04-01…'), 500),
      setTimeout(() => tick('· Hacker News — Algolia show_hn, points > 20…'), 1100),
      setTimeout(() => tick('· arXiv — cs.AI / cs.LG, last 30 days…'), 1700),
      setTimeout(() => tick('· resolving entities (name + shared handle → same person)…'), 2400),
    ];
    const elapsedTimer = setInterval(() => setElapsed((e) => e + 1), 1000);
    const controller = new AbortController();
    const abortTimer = setTimeout(() => controller.abort(), CLIENT_SCAN_TIMEOUT_MS);
    try {
      const res = await fetch('/api/scan', { method: 'POST', signal: controller.signal });
      const data: ScanResult = await res.json();
      timers.forEach(clearTimeout);
      setResult(data);
      tick(`✓ scan complete — ${data.signals_inserted ?? 0} new signals, ${data.duplicates_skipped ?? 0} dedup hits, ${data.new_people_created ?? 0} new builders`);
      if (data.errors?.length) data.errors.forEach((e) => tick(`⚠ ${e}`));
      router.refresh();
    } catch (e) {
      timers.forEach(clearTimeout);
      if ((e as Error)?.name === 'AbortError') {
        tick(`⚠ scan aborted after ${CLIENT_SCAN_TIMEOUT_MS / 1000}s with no response — the server may still be finishing; refresh in a moment to check for new results`);
      } else {
        tick('⚠ scan failed — check GITHUB_TOKEN / network');
      }
    } finally {
      clearTimeout(abortTimer);
      clearInterval(elapsedTimer);
      setScanning(false);
    }
  }

  return (
    <div className="animate-fade-up pb-16">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-2xl">
          <div className="eyebrow text-accent">Outbound engine</div>
          <h1 className="display-serif mt-3 text-5xl font-medium leading-[0.95] text-ink sm:text-6xl">Sourcing Console</h1>
          <p className="mt-5 text-[14px] leading-7 text-muted">Real public signals in — unknown builders scored the same way as applicants.</p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <button
            onClick={runScan}
            disabled={scanning}
            className="rounded-full bg-ink px-5 py-3 text-[13px] font-semibold text-white shadow-[0_15px_28px_-18px_rgba(11,27,69,0.8)] transition-transform hover:-translate-y-0.5 disabled:opacity-50"
          >
            {scanning ? (
              <span className="flex items-center gap-2">
                <span className="spin inline-block">◍</span> scanning… {elapsed}s
              </span>
            ) : (
              '▶ Run scan'
            )}
          </button>
          <span className="text-[10px] text-faint">Also runs automatically once a day — this is a manual, on-demand trigger.</span>
        </div>
      </div>

      {/* stat row */}
      <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Signals stored" value={stats.totalSignals} hint="Total raw signals ever ingested from GitHub, Hacker News, and arXiv, across all scans" />
        <Stat label="Builders tracked" value={stats.outboundPeople} hint="Distinct people identified from those signals (entity-resolved — same person across sources counts once)" />
        <Stat label="Sources live" value={3} sub="GitHub · HN · arXiv" hint="The three public data sources this scan pulls from" />
        <Stat label="Dedup" value={result?.duplicates_skipped ?? 0} sub="this cycle" hint="Signals skipped as duplicates in the most recent scan only — resets to 0 each run, not a running total" />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        {/* live log */}
        <div className="panel flex flex-col p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="eyebrow">Ingest log</span>
            {scanning && <span className="live-dot h-1.5 w-1.5 rounded-full bg-accent" />}
          </div>
          <div className="num max-h-[140px] flex-1 space-y-1 overflow-y-auto text-[11px] leading-relaxed">
            {log.length === 0 ? (
              <span className="text-faint">Idle. Hit “Run scan” to pull live signals.</span>
            ) : (
              log.map((l, i) => (
                <div key={i} className={l.startsWith('✓') ? 'text-pos' : l.startsWith('⚠') ? 'text-neg' : 'text-muted'}>
                  {l}
                </div>
              ))
            )}
          </div>
          {result?.signals_inserted_by_source && (
            <div className="mt-3 flex gap-3 border-t border-border pt-3 text-[11px]">
              {Object.entries(result.signals_inserted_by_source).map(([s, n]) => (
                <span key={s} className="text-muted">
                  {s} <span className="num text-accent">{n}</span>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* discovered builders */}
        <div className="panel overflow-hidden">
          <div className="border-b border-border px-5 py-4">
            <span className="eyebrow">Discovered builders · scored</span>
          </div>
          {people.length === 0 ? (
            <div className="px-5 py-12 text-center text-[12px] text-faint">No outbound builders yet — run a scan.</div>
          ) : (
            people.map((p) => (
              <Link
                key={p.id}
                href={`/investor/sourcing/${p.id}`}
                className="row-hover flex items-center gap-3 border-b border-border/60 px-5 py-2.5 last:border-0"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-semibold text-ink">{p.canonical_name}</div>
                  <div className="truncate text-[11px] text-faint">
                    {p.github ? `@${p.github}` : p.location ?? '—'} · {p.signal_count} signals
                  </div>
                </div>
                {p.founder_score != null ? (
                  <div className="text-right">
                    <div className="num text-[15px] font-semibold text-accent">{p.founder_score}</div>
                    <HintLabel
                      text="Founder Score (FS) — persistent, cross-opportunity score, 0-100, plus confidence (0-1)"
                      className="eyebrow"
                    >
                      FS{p.founder_confidence != null ? ` ·${p.founder_confidence.toFixed(1)}` : ''}
                    </HintLabel>
                  </div>
                ) : (
                  <span className="text-[11px] text-faint">unscored</span>
                )}
              </Link>
            ))
          )}
        </div>
      </div>

      {/* outreach */}
      <div className="mt-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="eyebrow">Outreach drafts · cold outreach, not cold investment</span>
        </div>
        {outreach.length === 0 ? (
          <div className="panel px-5 py-8 text-center text-[12px] text-faint">
            No drafts yet. Builders crossing Founder Score ≥ 70 get a personalized outreach draft.
          </div>
        ) : (
          <div className="space-y-2">
            {outreach.map((o) => (
              <div key={o.id} className="panel flex items-start gap-4 p-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-semibold text-ink">{o.person_name}</span>
                    {o.founder_score != null && <span className="num text-[11px] text-accent">FS {o.founder_score}</span>}
                    <span className={`num text-[11px] ${o.email ? 'text-muted' : 'text-faint italic'}`}>
                      {o.email ?? 'no public email on file'}
                    </span>
                  </div>
                  <p className="mt-1 text-[12px] leading-relaxed text-muted">{o.draft_md}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-2">
                  <span className={`text-[11px] ${o.status.includes('sent') ? 'text-pos' : 'text-faint'}`}>{o.status}</span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => send(o.id)}
                      disabled={busyId === o.id || o.status.includes('sent')}
                      className="rounded-full border border-border px-2.5 py-1 text-[11px] text-muted hover:text-ink disabled:opacity-40"
                    >
                      Send
                    </button>
                    <button
                      onClick={() => simulateApply(o.id)}
                      disabled={busyId === o.id}
                      className="rounded border border-accent/40 bg-accent/10 px-2.5 py-1 text-[11px] text-accent hover:bg-accent/20 disabled:opacity-40"
                    >
                      Simulate: founder applies
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, sub, hint }: { label: string; value: number; sub?: string; hint: string }) {
  return (
    <HintLabel text={hint} className="panel block px-4 py-3">
      <div className="eyebrow">{label}</div>
      <div className="num mt-1 text-xl font-semibold text-ink">{value}</div>
      {sub && <div className="mt-0.5 text-[10px] text-faint">{sub}</div>}
    </HintLabel>
  );
}
