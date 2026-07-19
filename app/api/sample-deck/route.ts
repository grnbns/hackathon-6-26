import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

// Serves the held-back overclaimer deck for the live /apply demo (seeded contradictions).
export async function GET() {
  try {
    const deck = fs.readFileSync(path.join(process.cwd(), 'fixtures/decks/c-ai-agentops.md'), 'utf-8');
    return NextResponse.json({
      companyName: 'Argus AI',
      founderName: 'Maya Chen',
      github: 'mayachen-dev',
      oneLiner: 'Observability for autonomous AI agents in production.',
      sector: 'AI infra',
      geography: 'San Francisco, US',
      stage: 'seed',
      deck,
    });
  } catch {
    return NextResponse.json({ error: 'sample not available' }, { status: 404 });
  }
}
