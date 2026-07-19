import { notFound } from 'next/navigation';
import Link from 'next/link';
import {
  getOpportunity,
  getAxisScores,
  getFounderHistory,
  getClaims,
  getSignalsByIds,
  getMemo,
  getTrace,
} from '@/lib/ui-queries';
import { OpportunityTabs } from './OpportunityTabs';

export const dynamic = 'force-dynamic';

export default function OpportunityPage({ params }: { params: { id: string } }) {
  const opp = getOpportunity(params.id);
  if (!opp) return notFound();

  const axes = getAxisScores(params.id);
  const founderHistory = getFounderHistory(opp.person_id);
  const claims = getClaims(params.id);
  const memo = getMemo(params.id);
  const trace = getTrace(params.id);

  // resolve every evidence signal referenced by any claim
  const evidenceIds = new Set<string>();
  for (const c of claims) {
    try {
      for (const sid of JSON.parse(c.evidence_signal_ids_json) as string[]) evidenceIds.add(sid);
    } catch {
      /* ignore */
    }
  }
  const signalMap = getSignalsByIds([...evidenceIds]);
  const signals = Object.fromEntries(signalMap);

  return (
    <div className="animate-fade-up">
      <Link href="/investor" className="text-[11px] text-faint hover:text-muted">
        ← Pipeline
      </Link>
      <OpportunityTabs opp={opp} axes={axes} founderHistory={founderHistory} claims={claims} signals={signals} memo={memo ?? null} trace={trace} />
    </div>
  );
}
