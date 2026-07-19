import { getActiveThesis } from '@/lib/ui-queries';
import { ThesisForm } from './ThesisForm';

export const dynamic = 'force-dynamic';

function parse(json: string | undefined): string[] {
  if (!json) return [];
  try {
    return JSON.parse(json) as string[];
  } catch {
    return [];
  }
}

export default function ThesisPage() {
  const t = getActiveThesis();
  return (
    <div className="animate-fade-up mx-auto max-w-3xl pb-16">
      <div className="eyebrow text-accent">Fund lens</div>
      <h1 className="display-serif mt-3 text-5xl font-medium leading-none text-ink sm:text-6xl">Investment Thesis</h1>
      <p className="mt-5 max-w-xl text-[14px] leading-7 text-muted">
        Live filter behind screening, scoring, and ranking on the Startups page — saving re-applies it immediately.
      </p>
      <ThesisForm
        initial={{
          sectors: parse(t?.sectors_json),
          stages: parse(t?.stages_json),
          geographies: parse(t?.geographies_json),
          check_size: t?.check_size ?? '$100K',
          ownership_target: t?.ownership_target ?? '8%',
          risk_appetite: t?.risk_appetite ?? 'balanced',
        }}
      />
    </div>
  );
}
