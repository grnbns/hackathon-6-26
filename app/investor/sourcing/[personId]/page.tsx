import { notFound } from 'next/navigation';
import Link from 'next/link';
import { getPerson, getPersonSignals, getFounderHistory, getOutreach } from '@/lib/ui-queries';
import { generateBuilderSummary } from '@/lib/builderSummary';
import { BuilderDetail } from './BuilderDetail';

export const dynamic = 'force-dynamic';

export default async function BuilderPage({ params }: { params: { personId: string } }) {
  const person = getPerson(params.personId);
  if (!person) return notFound();

  const signals = getPersonSignals(params.personId);
  const founderHistory = getFounderHistory(params.personId);
  const outreach = getOutreach().filter((o) => o.person_id === params.personId);
  const summary = await generateBuilderSummary(params.personId).catch(() => null);

  let handles: Record<string, string> = {};
  try {
    handles = JSON.parse(person.handles_json || '{}');
  } catch {
    /* ignore */
  }

  return (
    <div className="animate-fade-up">
      <Link href="/investor/sourcing" className="text-[11px] text-faint hover:text-muted">
        ← Sourcing
      </Link>
      <BuilderDetail person={person} handles={handles} signals={signals} founderHistory={founderHistory} outreach={outreach} summary={summary} />
    </div>
  );
}
