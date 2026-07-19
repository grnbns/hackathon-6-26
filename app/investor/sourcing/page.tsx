import { sourcingStats, recentOutboundPeople, getOutreach } from '@/lib/ui-queries';
import { SourcingConsole } from './SourcingConsole';

export const dynamic = 'force-dynamic';

export default function SourcingPage() {
  const stats = sourcingStats();
  const people = recentOutboundPeople().map((p) => {
    let handles: Record<string, string> = {};
    try {
      handles = JSON.parse(p.handles_json || '{}');
    } catch {
      /* ignore */
    }
    return { ...p, github: handles.github ?? null };
  });
  const outreach = getOutreach();
  return <SourcingConsole stats={stats} people={people} outreach={outreach} />;
}
