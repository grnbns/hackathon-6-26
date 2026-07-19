'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { OppDetail, ClaimRow } from '@/lib/ui-queries';
import {
  Gauge,
  Sparkline,
  TrackBadge,
  StatusPill,
  ColdStartBadge,
  DecisionClock,
  TrustLabel,
  TrustBar,
} from '@/components/ui';
import { renderSignalContent, stripEvidenceTag } from '@/lib/signalFormat';

type Signal = { id: string; source: string; source_ref: string; signal_type: string; content: string };
type Axis = { axis: string; rating: string; trend: string | null; rationale: string | null };
type FounderPt = { score: number; confidence: number; rationale: string | null; computed_at: string };
type Memo = { content_md: string; recommendation: string | null; created_at: string } | null;
type Trace = { step: string; model: string; prompt: string; response: string; created_at: string }[];

const TABS = ['Overview', 'Claims', 'Memo', 'Trace'] as const;
type Tab = (typeof TABS)[number];

export function OpportunityTabs({
  opp,
  axes,
  founderHistory,
  claims,
  signals,
  memo,
  trace,
}: {
  opp: OppDetail;
  axes: Axis[];
  founderHistory: FounderPt[];
  claims: ClaimRow[];
  signals: Record<string, Signal>;
  memo: Memo;
  trace: Trace;
}) {
  const [tab, setTab] = useState<Tab>('Overview');
  const coldStart = founderHistory.length > 0 && founderHistory[founderHistory.length - 1].confidence <= 0.5;
  const flags = claims.filter((c) => c.trust_label === 'contradicted').length;

  return (
    <div className="mt-4 pb-16">
      {/* header */}
      <div className="flex flex-wrap items-start justify-between gap-8">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <h1 className="display-serif mt-3 text-5xl font-medium leading-none tracking-tight text-ink">{opp.company_name}</h1>
            <TrackBadge track={opp.track} />
            <StatusPill status={opp.status} decision={opp.decision} />
          </div>
          <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-muted">{opp.one_liner ?? 'No one-liner provided.'}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-faint">
            {opp.person_id ? (
              <Link href={`/investor/sourcing/${opp.person_id}`} className="hover:text-accent hover:underline">
                {opp.person_name}
              </Link>
            ) : (
              <span>{opp.person_name}</span>
            )}
            {coldStart && <ColdStartBadge />}
            <span>·</span>
            <span>{opp.sector ?? '—'}</span>
            <span>·</span>
            <span>{opp.geography ?? opp.location ?? '—'}</span>
            <span>·</span>
            <span>{opp.stage ?? '—'}</span>
          </div>
        </div>
        <div className="ink-card rounded-[22px] px-6 py-5 text-right">
          <div className="eyebrow">Decision clock</div>
          <div className="mt-1">
            <DecisionClock firstSignalAt={opp.first_signal_at} decidedAt={opp.decided_at} size="lg" />
          </div>
        </div>
      </div>

      {/* tabs */}
      <div className="mt-10 flex items-center gap-1 border-b border-border">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`relative px-4 py-2.5 text-[12px] transition-colors ${
              tab === t ? 'text-ink' : 'text-faint hover:text-ink'
            }`}
          >
            {t}
            {t === 'Claims' && flags > 0 && <span className="ml-1.5 text-neg">⚑{flags}</span>}
            {tab === t && <span className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-accent" />}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {tab === 'Overview' && <Overview opp={opp} axes={axes} founderHistory={founderHistory} />}
        {tab === 'Claims' && <Claims claims={claims} signals={signals} />}
        {tab === 'Memo' && <MemoView opp={opp} memo={memo} />}
        {tab === 'Trace' && <TraceView trace={trace} />}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------------

// Axis rationales embed labeled sections (e.g. "Traits:\n- ...") after a plain-text summary —
// split them apart so the UI can render structured groups instead of one dense paragraph.
const SECTION_LABELS = ['Traits', 'Competitors', 'SWOT', 'Evidence', 'Pivot thesis'];

function parseAxisSections(rationale: string | null): { summary: string; sections: { label: string; items: string[] }[] } {
  if (!rationale) return { summary: '', sections: [] };
  const pattern = new RegExp(`\\n\\n(?=(?:${SECTION_LABELS.join('|')}):)`);
  const blocks = rationale.split(pattern);
  const summary = stripEvidenceTag(blocks[0] ?? '');
  const sections = blocks.slice(1).map((b) => {
    const lines = b.split('\n');
    const head = lines[0];
    const inlineMatch = head.match(/^([^:]+):\s*(.+)$/);
    if (inlineMatch && lines.length === 1) {
      return { label: inlineMatch[1], items: [stripEvidenceTag(inlineMatch[2])] };
    }
    const label = head.replace(/:$/, '');
    return { label, items: lines.slice(1).filter(Boolean).map((l) => stripEvidenceTag(l.replace(/^-\s*/, ''))) };
  });
  return { summary, sections };
}

function AxisSections({ sections }: { sections: { label: string; items: string[] }[] }) {
  if (sections.length === 0) return null;
  return (
    <div className="panel mt-2 space-y-2.5 p-4">
      {sections.map((s) => (
        <div key={s.label}>
          <div className="eyebrow">{s.label}</div>
          <ul className="mt-1 space-y-1">
            {s.items.map((item, i) => (
              <li key={i} className="text-[11px] leading-relaxed text-muted">
                {s.label === 'Pivot thesis' ? item : `· ${item}`}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function Overview({ opp, axes, founderHistory }: { opp: OppDetail; axes: Axis[]; founderHistory: FounderPt[] }) {
  const byAxis = (a: string) => axes.find((x) => x.axis === a);
  const founder = byAxis('founder');
  const market = byAxis('market');
  const idea = byAxis('idea_vs_market');
  const founderParsed = parseAxisSections(founder?.rationale ?? null);
  const marketParsed = parseAxisSections(market?.rationale ?? null);
  const ideaParsed = parseAxisSections(idea?.rationale ?? null);

  if (axes.length === 0) {
    return (
      <div className="panel px-6 py-16 text-center">
        <div className="text-[13px] text-muted">This opportunity hasn’t been scored yet.</div>
        <div className="mt-1 text-[11px] text-faint">It’s held in the pipeline as evidence — nothing is discarded.</div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {founder && (
            <div>
              <Gauge
                kind="number"
                label="Team"
                value={founder.rating}
                trend={founder.trend}
                rationale={founderParsed.summary}
                hint="Team axis (not the same as Founder Score) — this deal's own 0-100 rating of the founder's track record and personal traits, informed by but independent from the persistent Founder Score shown below — independent of Market and Idea too"
              />
              <AxisSections sections={founderParsed.sections} />
            </div>
          )}
          {market && (
            <div>
              <Gauge
                kind="market"
                label="Market"
                value={market.rating}
                trend={market.trend}
                rationale={marketParsed.summary}
                hint="Bull/neutral/bear read on the competitive market this company sits in — independent of Founder and Idea"
              />
              <AxisSections sections={marketParsed.sections} />
            </div>
          )}
          {idea && (
            <div>
              <Gauge
                kind="number"
                label="Idea vs Market"
                value={idea.rating}
                trend={idea.trend}
                rationale={ideaParsed.summary}
                hint="0-100 rating of how well this specific idea fits the market opportunity, evidence-tagged where possible — independent of Founder and Market"
              />
              <AxisSections sections={ideaParsed.sections} />
            </div>
          )}
        </div>
      </div>

      {founderHistory.length > 0 && (
        <div className="panel p-5">
          <div className="flex items-center justify-between">
            <span className="eyebrow">Founder Score — persistent, across opportunities</span>
            <span className="text-[10px] text-faint">{founderHistory.length} snapshot{founderHistory.length > 1 ? 's' : ''}</span>
          </div>
          <div className="mt-3">
            <Sparkline points={founderHistory} />
          </div>
          <p className="mt-3 border-t border-border pt-3 text-[11px] leading-relaxed text-muted">
            {stripEvidenceTag(founderHistory[founderHistory.length - 1].rationale ?? '')}
          </p>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Claims
// ---------------------------------------------------------------------------

function Claims({ claims, signals }: { claims: ClaimRow[]; signals: Record<string, Signal> }) {
  const [open, setOpen] = useState<string | null>(null);
  const [expandedEvidence, setExpandedEvidence] = useState<Set<string>>(new Set());
  function toggleEvidence(key: string) {
    setExpandedEvidence((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }
  if (claims.length === 0) {
    return <div className="panel px-6 py-16 text-center text-[13px] text-muted">No claims extracted yet.</div>;
  }
  return (
    <div className="panel overflow-hidden">
      {claims.map((c) => {
        let ids: string[] = [];
        try {
          ids = JSON.parse(c.evidence_signal_ids_json);
        } catch {
          /* ignore */
        }
        const isOpen = open === c.id;
        const contradicted = c.trust_label === 'contradicted';
        return (
          <div key={c.id} className={`border-b border-border/60 last:border-0 ${contradicted ? 'bg-neg/[0.04]' : ''}`}>
            <button onClick={() => setOpen(isOpen ? null : c.id)} className="row-hover flex w-full items-center gap-4 px-5 py-3 text-left">
              <span className="eyebrow w-16 shrink-0">{c.category}</span>
              <span className="flex-1 text-[13px] font-medium text-ink">{c.claim_text}</span>
              <TrustBar score={c.trust_score} />
              <div className="w-28 shrink-0 text-right">
                <TrustLabel label={c.trust_label} />
              </div>
              <span className={`shrink-0 text-faint transition-transform ${isOpen ? 'rotate-90' : ''}`}>›</span>
            </button>
            {isOpen && (
              <div className="space-y-2 px-5 pb-4 pl-[84px]">
                {contradicted && c.contradiction_note && (
                  <div className="rounded-md border border-neg/30 bg-neg/10 px-3 py-2 text-[12px] text-neg">
                    <span className="eyebrow !text-neg">contradiction</span>
                    <p className="mt-1 leading-relaxed">{c.contradiction_note}</p>
                  </div>
                )}
                <div className="eyebrow">Evidence · {ids.length} signal{ids.length !== 1 ? 's' : ''} cited</div>
                {ids.map((sid) => {
                  const s = signals[sid];
                  const evKey = `${c.id}:${sid}`;
                  const readable = s ? renderSignalContent(s.source, s.signal_type, s.content) : '';
                  const overflow = Boolean(s && readable.length > 300);
                  const expanded = expandedEvidence.has(evKey);
                  const text = s ? (!overflow || expanded ? readable : readable.slice(0, 300) + '…') : `signal ${sid} (not found)`;
                  return (
                    <div key={sid} className="rounded-md border border-border bg-panel-2 px-3 py-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-accent">{s ? `${s.source} · ${s.signal_type}` : 'signal'}</span>
                        {s && (
                          <span className="num text-[10px] text-faint" title={s.source_ref}>
                            {s.source_ref.length > 46 ? s.source_ref.slice(0, 46) + '…' : s.source_ref}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 whitespace-pre-wrap text-[11px] leading-relaxed text-muted">{text}</p>
                      {overflow && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleEvidence(evKey);
                          }}
                          className="mt-1 text-[10px] font-medium text-accent hover:underline"
                        >
                          {expanded ? 'Show less' : 'Show more'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Memo
// ---------------------------------------------------------------------------

function renderMemo(md: string): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const lines = md.split('\n');
  let html = '';
  let inList = false;
  const inline = (s: string) =>
    esc(s)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\[(claim #\d+, trust: [^\]]+)\]/gi, '<span class="rounded bg-accent/10 px-1 text-accent text-[11px]">[$1]</span>');
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (/^##\s+/.test(line)) {
      if (inList) {
        html += '</ul>';
        inList = false;
      }
      html += `<h2>${inline(line.replace(/^##\s+/, ''))}</h2>`;
    } else if (/^-\s+/.test(line)) {
      if (!inList) {
        html += '<ul>';
        inList = true;
      }
      html += `<li>${inline(line.replace(/^-\s+/, ''))}</li>`;
    } else if (line.trim() === '') {
      if (inList) {
        html += '</ul>';
        inList = false;
      }
    } else {
      if (inList) {
        html += '</ul>';
        inList = false;
      }
      html += `<p>${inline(line)}</p>`;
    }
  }
  if (inList) html += '</ul>';
  return html;
}

function MemoView({ opp, memo }: { opp: OppDetail; memo: Memo }) {
  const router = useRouter();
  const [busy, setBusy] = useState<null | 'invest' | 'pass'>(null);

  async function decide(decision: 'invest' | 'pass') {
    setBusy(decision);
    try {
      await fetch('/api/decide', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ opportunityId: opp.id, decision }) });
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  if (!memo) {
    return <div className="panel px-6 py-16 text-center text-[13px] text-muted">No memo generated yet.</div>;
  }
  const invest = memo.recommendation === 'INVEST $100K';
  const decided = opp.status === 'decided';

  return (
    <div className="space-y-4">
      {/* recommendation banner */}
      <div className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border px-5 py-4 ${invest ? 'border-pos/30 bg-pos/[0.06]' : 'border-neg/30 bg-neg/[0.06]'}`}>
        <div>
          <div className="eyebrow">System recommendation</div>
          <div className={`num mt-0.5 text-xl font-semibold ${invest ? 'text-pos' : 'text-neg'}`}>{memo.recommendation}</div>
        </div>
        {decided ? (
          <div className="text-right">
            <div className="eyebrow">Investor decision</div>
            <div className={`mt-0.5 text-lg font-semibold ${opp.decision === 'invest' ? 'text-pos' : 'text-neg'}`}>
              {opp.decision === 'invest' ? 'INVEST' : 'PASS'} · clock stopped
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button onClick={() => decide('invest')} disabled={!!busy} className="rounded-md border border-pos/40 bg-pos/10 px-4 py-2 text-[12px] font-medium text-pos hover:bg-pos/20 disabled:opacity-50">
              {busy === 'invest' ? '…' : 'Invest $100K'}
            </button>
            <button onClick={() => decide('pass')} disabled={!!busy} className="rounded-md border border-neg/40 bg-neg/10 px-4 py-2 text-[12px] font-medium text-neg hover:bg-neg/20 disabled:opacity-50">
              {busy === 'pass' ? '…' : 'Pass'}
            </button>
          </div>
        )}
      </div>

      <div className="panel px-7 py-6">
        <div className="prose-memo" dangerouslySetInnerHTML={{ __html: renderMemo(memo.content_md) }} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Trace
// ---------------------------------------------------------------------------

const STEP_TONE: Record<string, string> = {
  screen: 'text-cold',
  founder_score: 'text-accent',
  'axis:founder': 'text-accent',
  'axis:market': 'text-accent',
  'axis:idea_vs_market': 'text-accent',
  claims: 'text-caution',
  validator: 'text-neg',
  memo: 'text-pos',
  outreach: 'text-accent',
};

const AXIS_LABEL: Record<string, string> = {
  'axis:founder': 'Team',
  'axis:market': 'Market',
  'axis:idea_vs_market': 'Idea vs Market',
};

// Every LLM call's raw JSON response is comprehensible to a developer but not to an investor
// browsing the trace — translate it into one plain-language sentence per step, without a
// second LLM call (deterministic, per-step formatting keyed on the known response shape).
function summarizeTraceStep(step: string, response: string): string {
  let r: Record<string, unknown> = {};
  try {
    r = JSON.parse(response);
  } catch {
    return 'Model call completed (response was not structured JSON).';
  }
  if (step === 'screen') {
    return `Screened against the active thesis — ${r.pass ? 'passed' : 'rejected'}${r.reason ? `: ${r.reason}` : ''}`;
  }
  if (step === 'founder_score') {
    return `Computed the persistent Founder Score: ${r.score}/100 (confidence ${r.confidence})${r.winning_channel ? `, via ${r.winning_channel}` : ''}`;
  }
  if (step in AXIS_LABEL) {
    return `Scored the ${AXIS_LABEL[step]} axis — rated ${r.rating}${r.trend ? `, trend ${r.trend}` : ''}`;
  }
  if (step === 'claims') {
    return `Extracted ${r.extracted ?? '?'} factual claims from the deck and application signals`;
  }
  if (step === 'validator') {
    return `Ran a validation pass — ${r.corrections ?? 0} correction(s)${r.note ? `: ${r.note}` : ''}`;
  }
  if (step === 'memo') {
    return `Generated the investment memo — system recommendation: ${r.recommendation ?? '?'}`;
  }
  if (step === 'outreach') {
    return `Drafted a personalized outreach email${r.cited_signal_id ? ` citing signal ${r.cited_signal_id}` : ''}`;
  }
  if (step === 'builder_summary') {
    return 'Synthesized a summary of this builder from their public signals';
  }
  return `Model call for step "${step}" completed`;
}

function TraceView({ trace }: { trace: Trace }) {
  const [open, setOpen] = useState<number | null>(trace.length ? 0 : null);
  if (trace.length === 0) {
    return <div className="panel px-6 py-16 text-center text-[13px] text-muted">No reasoning steps logged yet.</div>;
  }
  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <span className="eyebrow">Agentic trace · every LLM call, logged</span>
        <span className="text-[10px] text-faint">{trace.length} steps</span>
      </div>
      <div className="relative space-y-2 pl-5">
        <div className="absolute left-[7px] top-2 bottom-2 w-px bg-border" />
        {trace.map((t, i) => {
          const isOpen = open === i;
          return (
            <div key={i} className="relative">
              <span className={`absolute -left-5 top-3 h-2.5 w-2.5 rounded-full border-2 border-bg ${STEP_TONE[t.step]?.replace('text-', 'bg-') ?? 'bg-muted'}`} />
              <div className="panel overflow-hidden">
                <button onClick={() => setOpen(isOpen ? null : i)} className="row-hover flex w-full items-start gap-3 px-4 py-2.5 text-left">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-3">
                      <span className={`text-[12px] font-medium ${STEP_TONE[t.step] ?? 'text-muted'}`}>{t.step}</span>
                      <span className="num text-[10px] text-faint">{t.model}</span>
                      <span className="ml-auto num text-[10px] text-faint">{new Date(t.created_at).toLocaleTimeString()}</span>
                      <span className={`text-faint transition-transform ${isOpen ? 'rotate-90' : ''}`}>›</span>
                    </div>
                    <p className="mt-1 text-[12px] leading-relaxed text-muted">{summarizeTraceStep(t.step, t.response)}</p>
                  </div>
                </button>
                {isOpen && (
                  <div className="border-t border-border px-4 py-3">
                    <div className="mb-2 eyebrow">Raw prompt &amp; response — for debugging, not for reading</div>
                    <div className="grid gap-3 md:grid-cols-2">
                      <div>
                        <div className="eyebrow mb-1">prompt</div>
                        <pre className="num max-h-52 overflow-auto whitespace-pre-wrap rounded-md bg-panel-2 p-3 text-[11px] leading-relaxed text-muted">{t.prompt}</pre>
                      </div>
                      <div>
                        <div className="eyebrow mb-1">response</div>
                        <pre className="num max-h-52 overflow-auto whitespace-pre-wrap rounded-md bg-panel-2 p-3 text-[11px] leading-relaxed text-muted">{t.response}</pre>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
