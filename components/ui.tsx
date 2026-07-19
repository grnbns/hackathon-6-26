'use client';
// Shared presentational primitives for the VC Brain experience layer (T8, §6).
import Link from 'next/link';
import { useState } from 'react';
import type { ReactNode } from 'react';

// ---------------------------------------------------------------------------
// Hover hint — native title tooltip, no client JS required
// ---------------------------------------------------------------------------

export function Hint({ text, children, className = '' }: { text: string; children: ReactNode; className?: string }) {
  return (
    <span title={text} className={`cursor-help ${className}`}>
      {children}
    </span>
  );
}

// Dotted-underline variant for labels that should visibly hint "hover me" (column headers, abbreviations)
export function HintLabel({ text, children, className = '' }: { text: string; children: ReactNode; className?: string }) {
  return (
    <span title={text} className={`cursor-help underline decoration-dotted decoration-faint/60 underline-offset-2 ${className}`}>
      {children}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Trend arrow
// ---------------------------------------------------------------------------

export function TrendArrow({ trend, className = '' }: { trend: string | null; className?: string }) {
  if (trend === 'improving') return <span className={`text-pos ${className}`}>▲</span>;
  if (trend === 'declining') return <span className={`text-neg ${className}`}>▼</span>;
  return <span className={`text-faint ${className}`}>▬</span>;
}

// ---------------------------------------------------------------------------
// Axis chip — founder/idea are 0..100 numbers; market is bull|neutral|bear
// ---------------------------------------------------------------------------

const MARKET_TONE: Record<string, string> = {
  bull: 'text-pos',
  neutral: 'text-caution',
  bear: 'text-neg',
};

function scoreTone(n: number): string {
  if (n >= 75) return 'text-pos';
  if (n >= 50) return 'text-caution';
  return 'text-neg';
}

export function AxisChip({
  label,
  rating,
  trend,
  kind,
}: {
  label: string;
  rating: string;
  trend: string | null;
  kind: 'number' | 'market';
}) {
  const isNum = kind === 'number';
  const tone = isNum ? scoreTone(Number(rating)) : MARKET_TONE[rating] ?? 'text-muted';
  return (
    <div className="flex items-center gap-1" title={`${label}: ${rating} (${trend ?? 'stable'})`}>
      <span className={`num text-[13px] font-semibold ${tone}`}>{isNum ? rating : rating.toUpperCase().slice(0, 4)}</span>
      <TrendArrow trend={trend} className="text-[8px]" />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Track / status / cold-start badges
// ---------------------------------------------------------------------------

export function TrackBadge({ track }: { track: string }) {
  const inbound = track === 'inbound';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium border ${
        inbound ? 'border-accent/25 text-accent bg-accent/5' : 'border-cold/25 text-cold bg-cold/5'
      }`}
    >
      {inbound ? '↓ IN' : '↗ OUT'}
    </span>
  );
}

const STATUS_LABEL: Record<string, string> = {
  new: 'New',
  screened_out: 'Screened out',
  screened_in: 'Screened in',
  scored: 'Scored',
  diligence: 'Diligence',
  memo_ready: 'Memo ready',
  decided: 'Decided',
};

const STATUS_DESCRIPTION: Record<string, string> = {
  new: 'New — just landed, not yet screened against the active thesis.',
  screened_out: 'Screened out — thesis screen rejected this opportunity; no further scoring runs.',
  screened_in: 'Screened in — passed the thesis screen, axis scoring not yet run.',
  scored: 'Scored — Founder/Market/Idea axis scores computed; diligence (claim extraction) not yet run.',
  diligence: 'Diligence — claims extracted and trust-scored against evidence; memo not yet generated.',
  memo_ready: 'Memo ready — investment memo generated; awaiting an investor decision.',
  decided: 'Decided — an investor has recorded an Invest/Pass decision.',
};

export function StatusPill({ status, decision }: { status: string; decision?: string | null }) {
  if (status === 'decided' && decision) {
    const invest = decision === 'invest';
    return (
      <Hint text={STATUS_DESCRIPTION.decided}>
        <span className={`text-[11px] font-semibold ${invest ? 'text-pos' : 'text-neg'}`}>
          {invest ? 'INVEST' : 'PASS'}
        </span>
      </Hint>
    );
  }
  const tone =
    status === 'memo_ready'
      ? 'text-accent'
      : status === 'screened_out'
      ? 'text-faint'
      : status === 'new'
      ? 'text-cold'
      : 'text-muted';
  return (
    <Hint text={STATUS_DESCRIPTION[status] ?? status}>
      <span className={`text-[11px] ${tone}`}>{STATUS_LABEL[status] ?? status}</span>
    </Hint>
  );
}

export function ColdStartBadge() {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-md border border-cold/30 bg-cold/5 px-1.5 py-0.5 text-[10px] font-medium text-cold"
      title="Pre-track-record: scored on application-native signal"
    >
      ✦ cold-start
    </span>
  );
}

// ---------------------------------------------------------------------------
// Trust label chip (verified / plausible / unverifiable / contradicted)
// ---------------------------------------------------------------------------

const TRUST: Record<string, { tone: string; dot: string }> = {
  verified: { tone: 'text-pos border-pos/25 bg-pos/5', dot: 'bg-pos' },
  plausible: { tone: 'text-caution border-caution/25 bg-caution/5', dot: 'bg-caution' },
  unverifiable: { tone: 'text-unver border-unver/25 bg-unver/5', dot: 'bg-unver' },
  contradicted: { tone: 'text-neg border-neg/30 bg-neg/10', dot: 'bg-neg' },
};

export function TrustLabel({ label }: { label: string | null }) {
  const t = TRUST[label ?? ''] ?? { tone: 'text-faint border-border', dot: 'bg-faint' };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${t.tone}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${t.dot}`} />
      {label ?? 'unscored'}
    </span>
  );
}

export function TrustBar({ score }: { score: number | null }) {
  const pct = Math.round((score ?? 0) * 100);
  const tone = pct >= 70 ? 'bg-pos' : pct >= 40 ? 'bg-caution' : 'bg-neg';
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-border">
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${pct}%` }} />
      </div>
      <HintLabel text="Truth rating — 0 to 1 confidence that this claim is verified by the cited evidence (not how important the claim is)" className="num text-[11px] text-muted">
        {(score ?? 0).toFixed(2)}
      </HintLabel>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Decision clock — first_signal_at -> decided_at (or now)
// ---------------------------------------------------------------------------

export function elapsedLabel(fromISO: string, toISO?: string | null): string {
  const from = new Date(fromISO).getTime();
  const to = toISO ? new Date(toISO).getTime() : Date.now();
  const ms = Math.max(0, to - from);
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  if (h >= 24) {
    const d = Math.floor(h / 24);
    return `${d}d ${h % 24}h`;
  }
  return `${h}h ${m}m`;
}

export function DecisionClock({
  firstSignalAt,
  decidedAt,
  size = 'sm',
}: {
  firstSignalAt: string;
  decidedAt?: string | null;
  size?: 'sm' | 'lg';
}) {
  const label = elapsedLabel(firstSignalAt, decidedAt);
  const stopped = Boolean(decidedAt);
  const under24 = new Date(decidedAt ?? Date.now()).getTime() - new Date(firstSignalAt).getTime() < 86_400_000;
  if (size === 'lg') {
    return (
      <div className="flex items-baseline gap-2">
        <span className={`num text-2xl font-semibold ${under24 ? 'text-pos' : 'text-caution'}`}>{label}</span>
        <span className="eyebrow">{stopped ? 'signal → decision' : 'signal → now'}</span>
      </div>
    );
  }
  return (
    <span className={`num text-[11px] ${stopped ? 'text-muted' : 'text-accent'}`} title="first signal → decision">
      {!stopped && <span className="live-dot mr-1 inline-block h-1.5 w-1.5 rounded-full bg-accent align-middle" />}
      {label}
    </span>
  );
}

// ---------------------------------------------------------------------------
// SVG gauge arc (the one bespoke component §6 permits)
// ---------------------------------------------------------------------------

export function Gauge({
  value,
  label,
  trend,
  rationale,
  kind,
  hint,
}: {
  value: string;
  label: string;
  trend: string | null;
  rationale?: string | null;
  kind: 'number' | 'market';
  hint?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const isNum = kind === 'number';
  const pct = isNum ? Number(value) / 100 : value === 'bull' ? 0.85 : value === 'neutral' ? 0.5 : 0.2;
  const tone = isNum
    ? Number(value) >= 75
      ? '#34d399'
      : Number(value) >= 50
      ? '#fbbf24'
      : '#fb7185'
    : value === 'bull'
    ? '#34d399'
    : value === 'neutral'
    ? '#fbbf24'
    : '#fb7185';
  const R = 52;
  const CIRC = Math.PI * R; // half circle
  const dash = CIRC * pct;
  // "NEUTRAL" at this font size overlaps the arc's sides — abbreviate market labels only.
  const MARKET_ABBR: Record<string, string> = { bull: 'BULL', neutral: 'NEUT', bear: 'BEAR' };
  const displayValue = isNum ? value : MARKET_ABBR[value] ?? value.toUpperCase().slice(0, 4);
  // A character-count guess for "does this overflow 4 lines" is unreliable — it depends on the
  // actual card width/font-size, not just length, so text that should be expandable was silently
  // getting clamped with no way to read the rest. Always offer the toggle whenever there's any
  // rationale text; if it happens to already fit in 4 lines, "Show more" is just a no-op.
  const overflow = Boolean(rationale && rationale.trim().length > 0);

  return (
    <div className="panel flex flex-col p-5 transition-transform duration-300 hover:-translate-y-1">
      <div className="flex items-center justify-between">
        {hint ? (
          <HintLabel text={hint} className="eyebrow">
            {label}
          </HintLabel>
        ) : (
          <span className="eyebrow">{label}</span>
        )}
        <TrendArrow trend={trend} className="text-[10px]" />
      </div>
      <div className="relative mx-auto mt-2 h-[70px] w-[128px]">
        <svg viewBox="0 0 128 70" className="h-full w-full">
          <path d="M 8 64 A 52 52 0 0 1 120 64" fill="none" stroke="#dde1eb" strokeWidth="8" strokeLinecap="round" />
          <path
            d="M 8 64 A 52 52 0 0 1 120 64"
            fill="none"
            stroke={tone}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={`${dash} ${CIRC}`}
            style={{ filter: `drop-shadow(0 0 6px ${tone}55)` }}
          />
        </svg>
        <div className="absolute inset-x-0 bottom-0 text-center">
          <div className="num text-2xl font-semibold" style={{ color: tone }}>
            {displayValue}
          </div>
        </div>
      </div>
      {rationale && (
        <>
          <p className={`mt-3 text-[11px] leading-relaxed text-muted ${expanded ? '' : 'line-clamp-4'}`}>{rationale}</p>
          {overflow && (
            <button
              type="button"
              onClick={() => setExpanded((e) => !e)}
              className="mt-1 self-start text-[10px] font-medium text-accent hover:underline"
            >
              {expanded ? 'Show less' : 'Show more'}
            </button>
          )}
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Founder-score sparkline (history over time)
// ---------------------------------------------------------------------------

export function Sparkline({ points }: { points: { score: number; confidence: number }[] }) {
  if (points.length === 0) return null;
  const W = 220;
  const H = 44;
  const max = 100;
  const step = points.length > 1 ? W / (points.length - 1) : W;
  const coords = points.map((p, i) => [i * step, H - (p.score / max) * H]);
  const d = coords.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const last = points[points.length - 1];
  return (
    <div className="flex items-center gap-3">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-11 w-[220px] overflow-visible">
        <path d={`${d} L ${W} ${H} L 0 ${H} Z`} fill="url(#spark)" opacity="0.4" />
        <path d={d} fill="none" stroke="#7769e8" strokeWidth="1.5" />
        <circle cx={coords[coords.length - 1][0]} cy={coords[coords.length - 1][1]} r="2.5" fill="#7769e8" />
        <defs>
          <linearGradient id="spark" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7769e8" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#7769e8" stopOpacity="0" />
          </linearGradient>
        </defs>
      </svg>
      <div>
        <div className="num text-lg font-semibold text-accent">{last.score}</div>
        <div className="eyebrow">conf {last.confidence.toFixed(2)}</div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Layout atoms
// ---------------------------------------------------------------------------

export function Stat({ label, value, tone = 'text-ink' }: { label: string; value: ReactNode; tone?: string }) {
  return (
    <div className="panel px-4 py-3">
      <div className="eyebrow">{label}</div>
      <div className={`num mt-1 text-xl font-semibold ${tone}`}>{value}</div>
    </div>
  );
}

export function NavLink({ href, active, children }: { href: string; active: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      className={`rounded-md px-3 py-1.5 text-[12px] transition-colors ${
      active ? 'bg-accent/10 text-accent' : 'text-muted hover:text-ink hover:bg-white/60'
      }`}
    >
      {children}
    </Link>
  );
}
