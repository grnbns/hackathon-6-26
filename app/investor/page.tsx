import { getPipeline, pipelineStats } from '@/lib/ui-queries';
import { PipelineBoard } from './PipelineBoard';

export const dynamic = 'force-dynamic';

export default function InvestorDashboard() {
  const rows = getPipeline();
  const stats = pipelineStats();

  return <PipelineBoard rows={rows} stats={stats} />;
}
