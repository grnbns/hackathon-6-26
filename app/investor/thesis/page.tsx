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
    <div className="animate-fade-up mx-auto max-w-3xl">
      <div className="eyebrow">Fund lens</div>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight">Investment Thesis</h1>
      <p className="mt-1.5 text-[12px] text-muted">Everything downstream — screening, scoring, ranking — is filtered through this.</p>
      <ThesisForm
        initial={{
          name: t?.name ?? 'Frontier Seed Fund',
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
