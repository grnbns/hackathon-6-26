import { NextRequest, NextResponse } from 'next/server';
import { simulateApplication } from '@/lib/outreach';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { outreachId?: string } | null;
  if (!body?.outreachId) {
    return NextResponse.json({ error: 'outreachId is required' }, { status: 400 });
  }
  try {
    const result = simulateApplication(body.outreachId);
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
