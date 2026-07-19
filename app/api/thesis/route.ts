import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/db';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return NextResponse.json({ error: 'invalid body' }, { status: 400 });

  const db = getDb();
  const existing = db.prepare('SELECT id FROM theses WHERE is_active = 1 ORDER BY rowid DESC LIMIT 1').get() as { id: string } | undefined;

  const fields = {
    name: String(b.name || 'Fund Thesis'),
    sectors_json: JSON.stringify(Array.isArray(b.sectors) ? b.sectors : []),
    stages_json: JSON.stringify(Array.isArray(b.stages) ? b.stages : []),
    geographies_json: JSON.stringify(Array.isArray(b.geographies) ? b.geographies : []),
    check_size: b.check_size ? String(b.check_size) : null,
    ownership_target: b.ownership_target ? String(b.ownership_target) : null,
    risk_appetite: b.risk_appetite ? String(b.risk_appetite) : null,
  };

  if (existing) {
    db.prepare(
      `UPDATE theses SET name=?, sectors_json=?, stages_json=?, geographies_json=?, check_size=?, ownership_target=?, risk_appetite=? WHERE id=?`
    ).run(fields.name, fields.sectors_json, fields.stages_json, fields.geographies_json, fields.check_size, fields.ownership_target, fields.risk_appetite, existing.id);
    return NextResponse.json({ id: existing.id, ...fields, updated: true });
  }

  const id = randomUUID();
  db.prepare(
    `INSERT INTO theses (id, name, sectors_json, stages_json, geographies_json, check_size, ownership_target, risk_appetite, is_active) VALUES (?,?,?,?,?,?,?,?,1)`
  ).run(id, fields.name, fields.sectors_json, fields.stages_json, fields.geographies_json, fields.check_size, fields.ownership_target, fields.risk_appetite);
  return NextResponse.json({ id, ...fields, created: true });
}
