// POST /api/apply — inbound application. Creates person/company/opportunity + slide-level
// signals, then runs the full pipeline inline (screen → founder → axes → diligence → memo).
// This is the demo climax (§6.5). Uses the real lib pipeline; no logic is duplicated here.
import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/db';
import { computeFounderScore, screen, computeAxisScores } from '@/lib/scoring';
import { runDiligence } from '@/lib/diligence';
import { generateMemo } from '@/lib/memo';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/** Split a markdown deck into slides on "## Slide N:" / "## Slide N -" headers. */
function splitSlides(md: string): { n: number; title: string; content: string }[] {
  const re = /^##\s*Slide\s*(\d+)\s*[:\-–]?\s*(.*)$/gim;
  const marks: { n: number; title: string; idx: number; end: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(md))) marks.push({ n: Number(m[1]), title: m[2].trim(), idx: re.lastIndex, end: m.index });
  if (marks.length === 0) {
    // No slide headers — treat the whole paste as one slide.
    return [{ n: 1, title: 'Deck', content: md.trim() }];
  }
  return marks.map((mk, i) => ({
    n: mk.n,
    title: mk.title || `Slide ${mk.n}`,
    content: md.slice(mk.idx, i + 1 < marks.length ? marks[i + 1].end : undefined).trim(),
  }));
}

export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as
    | {
        companyName?: string;
        deck?: string;
        founderName?: string;
        email?: string;
        url?: string;
        github?: string;
        oneLiner?: string;
        sector?: string;
        geography?: string;
        stage?: string;
      }
    | null;
  if (!b?.companyName || !b?.deck) {
    return NextResponse.json({ error: 'companyName and deck are required' }, { status: 400 });
  }

  const db = getDb();
  const now = new Date().toISOString();
  const personId = randomUUID();
  const companyId = randomUUID();
  const oppId = randomUUID();

  const handles: Record<string, string> = {};
  if (b.github) handles.github = b.github.replace(/^@/, '').toLowerCase();
  if (b.email) handles.email = b.email.toLowerCase();
  if (b.url) handles.url = b.url.toLowerCase();

  db.prepare('INSERT INTO people (id, canonical_name, handles_json, bio, location, created_at) VALUES (?,?,?,?,?,?)')
    .run(personId, b.founderName || 'Applicant', JSON.stringify(handles), null, null, now);
  db.prepare('INSERT INTO companies (id, name, one_liner, sector, geography, stage, url, created_at) VALUES (?,?,?,?,?,?,?,?)')
    .run(companyId, b.companyName, b.oneLiner || null, b.sector || null, b.geography || null, b.stage || null, b.url || null, now);
  db.prepare('INSERT INTO opportunities (id, company_id, person_id, track, status, first_signal_at, created_at) VALUES (?,?,?,?,?,?,?)')
    .run(oppId, companyId, personId, 'inbound', 'new', now, now);

  const slides = splitSlides(b.deck);
  const sig = db.prepare('INSERT INTO signals (id, person_id, company_id, source, source_ref, signal_type, content, observed_at, ingested_at, dedup_key) VALUES (?,?,?,?,?,?,?,?,?,?)');
  for (const s of slides) {
    const id = randomUUID();
    sig.run(id, personId, companyId, 'deck', `apply://${oppId}#slide-${s.n}`, 'deck_slide', `Slide ${s.n} (${s.title}): ${s.content}`, now, now, id);
  }
  // capture the raw application as a signal too
  const appId = randomUUID();
  sig.run(appId, personId, companyId, 'application', `apply://${oppId}`, 'application', `Company: ${b.companyName}. Founder: ${b.founderName ?? ''}.`, now, now, appId);

  try {
    const scr = await screen(oppId);
    if (!scr.pass) {
      return NextResponse.json({ opportunityId: oppId, screened: false, reason: scr.reason });
    }
    await computeFounderScore(personId);
    await computeAxisScores(oppId);
    await runDiligence(oppId);
    const memo = await generateMemo(oppId);
    return NextResponse.json({ opportunityId: oppId, screened: true, recommendation: memo.recommendation });
  } catch (e) {
    return NextResponse.json({ opportunityId: oppId, error: (e as Error).message }, { status: 500 });
  }
}
