import fs from 'node:fs';
import path from 'node:path';
import { getDb } from '@/db';

// Ensures the DB file exists and all migrations (db/migrations/*.sql) have run.
// Fixture loading (fixtures/founders, fixtures/decks -> signals/people/companies/opportunities)
// is implemented once fixtures exist (see scripts/generate-fixtures.ts).
function main() {
  const db = getDb();

  const foundersDir = path.join(process.cwd(), 'fixtures', 'founders');
  const hasFixtures = fs.existsSync(foundersDir) && fs.readdirSync(foundersDir).length > 0;

  const opportunityCount = (
    db.prepare('SELECT COUNT(*) as n FROM opportunities').get() as { n: number }
  ).n;

  console.log(`DB ready at db/vcbrain.sqlite (${opportunityCount} opportunities).`);
  if (!hasFixtures) {
    console.log('No fixtures found yet — schema and migrations are seeded; fixture load is a no-op.');
  }
}

main();
