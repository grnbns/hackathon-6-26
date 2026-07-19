'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

const STEPS = ['Screening', 'Scoring', 'Diligence', 'Memo'] as const;

type Phase = 'form' | 'running' | 'done' | 'screened_out' | 'error';

export default function ApplyPage() {
  const [companyName, setCompanyName] = useState('');
  const [founderName, setFounderName] = useState('');
  const [github, setGithub] = useState('');
  const [email, setEmail] = useState('');
  const [deck, setDeck] = useState('');
  const [phase, setPhase] = useState<Phase>('form');
  const [step, setStep] = useState(0);
  const [result, setResult] = useState<{ opportunityId?: string; recommendation?: string; reason?: string; error?: string } | null>(null);

  // advance the visual stepper while the (single, long) request is in flight
  useEffect(() => {
    if (phase !== 'running') return;
    const timers = [
      setTimeout(() => setStep(1), 6000),
      setTimeout(() => setStep(2), 16000),
      setTimeout(() => setStep(3), 34000),
    ];
    return () => timers.forEach(clearTimeout);
  }, [phase]);

  async function loadSample() {
    const r = await fetch('/api/sample-deck');
    if (!r.ok) return;
    const d = await r.json();
    setCompanyName(d.companyName);
    setFounderName(d.founderName);
    setGithub(d.github);
    setDeck(d.deck);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!companyName.trim() || !deck.trim()) return;
    setPhase('running');
    setStep(0);
    try {
      const res = await fetch('/api/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ companyName, founderName, github, email, deck }),
      });
      const data = await res.json();
      setResult(data);
      if (data.error) setPhase('error');
      else if (data.screened === false) setPhase('screened_out');
      else {
        setStep(4);
        setPhase('done');
      }
    } catch (err) {
      setResult({ error: String(err) });
      setPhase('error');
    }
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-border">
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-2.5 px-6">
          <span className="grid h-6 w-6 place-items-center rounded-md bg-accent/15 text-accent text-[13px]">◈</span>
          <span className="text-[13px] font-semibold tracking-[0.2em]">VC BRAIN</span>
          <span className="ml-auto text-[11px] text-faint">Founder application</span>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-6 py-12">
        {phase === 'form' && (
          <form onSubmit={submit} className="animate-fade-up">
            <h1 className="text-2xl font-semibold tracking-tight">Apply for investment</h1>
            <p className="mt-1.5 text-[13px] text-muted">
              Paste your deck. Our system screens, scores three ways, fact-checks every claim, and drafts a memo — usually in under a minute.
            </p>

            <div className="mt-8 space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <L label="Company name" required>
                  <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} required className={inputCls} placeholder="Acme AI" />
                </L>
                <L label="Founder name">
                  <input value={founderName} onChange={(e) => setFounderName(e.target.value)} className={inputCls} placeholder="Jane Doe" />
                </L>
                <L label="GitHub handle" hint="optional">
                  <input value={github} onChange={(e) => setGithub(e.target.value)} className={inputCls} placeholder="janedoe" />
                </L>
                <L label="Email / URL" hint="optional">
                  <input value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} placeholder="jane@acme.ai" />
                </L>
              </div>

              <L label="Deck" hint="markdown — use ## Slide N: headers" required>
                <textarea
                  value={deck}
                  onChange={(e) => setDeck(e.target.value)}
                  required
                  rows={12}
                  className={`${inputCls} num resize-y leading-relaxed`}
                  placeholder={'## Slide 1: Problem\n...\n\n## Slide 2: Solution\n...'}
                />
              </L>
            </div>

            <div className="mt-6 flex items-center gap-3">
              <button type="submit" className="rounded-md border border-accent/40 bg-accent/10 px-5 py-2.5 text-[13px] font-medium text-accent hover:bg-accent/20">
                Submit application →
              </button>
              <button type="button" onClick={loadSample} className="text-[12px] text-faint hover:text-muted">
                or load a sample deck
              </button>
            </div>
          </form>
        )}

        {(phase === 'running' || phase === 'done') && (
          <div className="animate-fade-up">
            <h1 className="text-2xl font-semibold tracking-tight">{phase === 'done' ? 'Analysis complete' : 'Analyzing your application'}</h1>
            <p className="mt-1.5 text-[13px] text-muted">{companyName}</p>

            <div className="mt-10 space-y-1">
              {STEPS.map((s, i) => {
                const state = step > i || phase === 'done' ? 'done' : step === i ? 'active' : 'pending';
                return (
                  <div key={s} className="flex items-center gap-4 py-2.5">
                    <span
                      className={`grid h-7 w-7 place-items-center rounded-full border text-[12px] ${
                        state === 'done'
                          ? 'border-pos/40 bg-pos/10 text-pos'
                          : state === 'active'
                          ? 'border-accent/50 bg-accent/10 text-accent'
                          : 'border-border text-faint'
                      }`}
                    >
                      {state === 'done' ? '✓' : state === 'active' ? <span className="spin inline-block">◍</span> : i + 1}
                    </span>
                    <span className={`text-[14px] ${state === 'pending' ? 'text-faint' : 'text-[#e6edf3]'}`}>{s}</span>
                    {state === 'active' && <span className="num text-[11px] text-faint">working…</span>}
                  </div>
                );
              })}
            </div>

            {phase === 'done' && (
              <div className="mt-8 rounded-xl border border-accent/25 bg-accent/[0.06] p-5">
                <div className="eyebrow">Decision pending — memo ready</div>
                <p className="mt-1 text-[13px] text-muted">
                  The system recommends{' '}
                  <span className={result?.recommendation === 'INVEST $100K' ? 'text-pos font-semibold' : 'text-neg font-semibold'}>{result?.recommendation}</span>. An
                  investor makes the call.
                </p>
                <Link
                  href={`/investor/opportunity/${result?.opportunityId}`}
                  className="mt-4 inline-block rounded-md border border-accent/30 bg-accent/10 px-4 py-2 text-[12px] text-accent hover:bg-accent/20"
                >
                  View the memo & trace →
                </Link>
              </div>
            )}
          </div>
        )}

        {phase === 'screened_out' && (
          <Result title="Screened out" tone="neg">
            <p className="text-[13px] text-muted">{result?.reason}</p>
            <p className="mt-2 text-[11px] text-faint">Nothing is discarded — this stays visible in the pipeline with its reason.</p>
          </Result>
        )}
        {phase === 'error' && (
          <Result title="Something went wrong" tone="neg">
            <p className="num text-[12px] text-muted">{result?.error}</p>
          </Result>
        )}
      </main>
    </div>
  );
}

const inputCls =
  'w-full rounded-md border border-border bg-panel px-3 py-2 text-[13px] text-[#e6edf3] placeholder:text-faint focus:border-accent/50 focus:outline-none';

function L({ label, hint, required, children }: { label: string; hint?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center gap-2">
        <span className="eyebrow">{label}</span>
        {required && <span className="text-[10px] text-accent">required</span>}
        {hint && <span className="text-[10px] text-faint">· {hint}</span>}
      </div>
      {children}
    </div>
  );
}

function Result({ title, tone, children }: { title: string; tone: 'neg' | 'pos'; children: React.ReactNode }) {
  return (
    <div className="animate-fade-up">
      <h1 className={`text-2xl font-semibold tracking-tight ${tone === 'neg' ? 'text-neg' : 'text-pos'}`}>{title}</h1>
      <div className="mt-4 panel p-5">{children}</div>
      <Link href="/investor" className="mt-4 inline-block text-[12px] text-faint hover:text-muted">
        ← Back to pipeline
      </Link>
    </div>
  );
}
