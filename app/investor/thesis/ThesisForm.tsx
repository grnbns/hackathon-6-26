'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

const SECTORS = ['AI infra', 'devtools', 'healthtech', 'fintech infra', 'climate', 'cybersecurity', 'robotics', 'consumer', 'edtech', 'logistics'];
const STAGES = ['pre-seed', 'seed', 'series A'];
const GEOS = ['US', 'UK', 'EU', 'Asia', 'Global'];
const RISK = ['conservative', 'balanced', 'aggressive'] as const;

interface Initial {
  name: string;
  sectors: string[];
  stages: string[];
  geographies: string[];
  check_size: string;
  ownership_target: string;
  risk_appetite: string;
}

export function ThesisForm({ initial }: { initial: Initial }) {
  const router = useRouter();
  const [f, setF] = useState(initial);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const toggle = (key: 'sectors' | 'stages' | 'geographies', v: string) =>
    setF((s) => ({ ...s, [key]: s[key].includes(v) ? s[key].filter((x) => x !== v) : [...s[key], v] }));

  async function save() {
    setBusy(true);
    setSaved(false);
    try {
      await fetch('/api/thesis', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) });
      setSaved(true);
      router.refresh();
      setTimeout(() => setSaved(false), 2500);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="panel mt-6 space-y-7 p-7">
      <Field label="Fund name">
        <input
          value={f.name}
          onChange={(e) => setF({ ...f, name: e.target.value })}
          className="w-full rounded-md border border-border bg-panel-2 px-3 py-2 text-[13px] text-[#e6edf3] focus:border-accent/50 focus:outline-none"
        />
      </Field>

      <Field label="Sectors" hint="multi-select">
        <Chips options={SECTORS} selected={f.sectors} onToggle={(v) => toggle('sectors', v)} />
      </Field>

      <div className="grid gap-7 sm:grid-cols-2">
        <Field label="Stages" hint="multi-select">
          <Chips options={STAGES} selected={f.stages} onToggle={(v) => toggle('stages', v)} />
        </Field>
        <Field label="Geographies" hint="multi-select">
          <Chips options={GEOS} selected={f.geographies} onToggle={(v) => toggle('geographies', v)} />
        </Field>
      </div>

      <div className="grid gap-7 sm:grid-cols-2">
        <Field label="Check size">
          <input
            value={f.check_size}
            onChange={(e) => setF({ ...f, check_size: e.target.value })}
            className="w-full rounded-md border border-border bg-panel-2 px-3 py-2 text-[13px] text-[#e6edf3] focus:border-accent/50 focus:outline-none num"
          />
        </Field>
        <Field label="Ownership target">
          <input
            value={f.ownership_target}
            onChange={(e) => setF({ ...f, ownership_target: e.target.value })}
            className="w-full rounded-md border border-border bg-panel-2 px-3 py-2 text-[13px] text-[#e6edf3] focus:border-accent/50 focus:outline-none num"
          />
        </Field>
      </div>

      <Field label="Risk appetite">
        <div className="flex gap-2">
          {RISK.map((r) => (
            <button
              key={r}
              onClick={() => setF({ ...f, risk_appetite: r })}
              className={`flex-1 rounded-md border px-3 py-2 text-[12px] capitalize transition-colors ${
                f.risk_appetite === r ? 'border-accent/40 bg-accent/10 text-accent' : 'border-border text-muted hover:text-[#e6edf3]'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </Field>

      <div className="flex items-center gap-3 border-t border-border pt-5">
        <button onClick={save} disabled={busy} className="rounded-md border border-accent/30 bg-accent/10 px-4 py-2 text-[12px] font-medium text-accent hover:bg-accent/20 disabled:opacity-50">
          {busy ? 'Saving…' : 'Save thesis'}
        </button>
        {saved && <span className="text-[12px] text-pos">✓ Saved — re-ranks scored opportunities</span>}
      </div>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <span className="eyebrow">{label}</span>
        {hint && <span className="text-[10px] text-faint">· {hint}</span>}
      </div>
      {children}
    </div>
  );
}

function Chips({ options, selected, onToggle }: { options: string[]; selected: string[]; onToggle: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = selected.includes(o);
        return (
          <button
            key={o}
            onClick={() => onToggle(o)}
            className={`rounded-md border px-2.5 py-1 text-[12px] transition-colors ${
              on ? 'border-accent/40 bg-accent/10 text-accent' : 'border-border text-muted hover:border-border-strong hover:text-[#e6edf3]'
            }`}
          >
            {on && '✓ '}
            {o}
          </button>
        );
      })}
    </div>
  );
}
