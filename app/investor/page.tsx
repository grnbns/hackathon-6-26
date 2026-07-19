import { getPipeline, pipelineStats, getActiveThesis } from '@/lib/ui-queries';
import { PipelineBoard } from './PipelineBoard';

export const dynamic = 'force-dynamic';

export default function InvestorDashboard() {
  const rows = getPipeline();
  const stats = pipelineStats();
  const thesis = getActiveThesis();
  const thesisName = thesis?.name ?? null;

  return <PipelineBoard rows={rows} stats={stats} thesisName={thesisName} />;
}
