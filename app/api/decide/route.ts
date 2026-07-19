import { NextRequest, NextResponse } from 'next/server';
import { decideOpportunity } from '@/lib/memo';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { opportunityId?: string; decision?: string } | null;
  if (!body?.opportunityId || (body.decision !== 'invest' && body.decision !== 'pass')) {
    return NextResponse.json({ error: 'opportunityId and decision (invest|pass) required' }, { status: 400 });
  }
  const result = decideOpportunity(body.opportunityId, body.decision);
  return NextResponse.json(result);
}
