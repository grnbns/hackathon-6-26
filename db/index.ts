import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

// The bundled DB ships read-only on Vercel (filesystem outside /tmp is read-only there), so
// writes would throw on every request that touches the DB — which is nearly all of them,
// since every LLM call logs to reasoning_log. On Vercel, copy the seeded DB into /tmp (the one
// writable location) on cold start and operate on that copy instead. Each cold start begins
// from the clean seeded snapshot; the tradeoff is writes don't persist across cold starts,
// which is fine for a demo deploy and avoids ever corrupting the checked-in seed data.
const SEED_DB_PATH = path.join(process.cwd(), 'db', 'vcbrain.sqlite');
const DB_PATH = process.env.VERCEL ? path.join('/tmp', 'vcbrain.sqlite') : SEED_DB_PATH;
const MIGRATIONS_DIR = path.join(process.cwd(), 'db', 'migrations');

function ensureWritableDbCopy() {
  if (!process.env.VERCEL) return;
  if (fs.existsSync(DB_PATH)) return;
  fs.copyFileSync(SEED_DB_PATH, DB_PATH);
}

let _db: Database.Database | null = null;

function runMigrations(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS _migrations (
      name TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);

  const applied = new Set(
    db.prepare('SELECT name FROM _migrations').all().map((r: any) => r.name)
  );

  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf-8');
    db.exec(sql);
    db.prepare('INSERT INTO _migrations (name, applied_at) VALUES (?, ?)').run(
      file,
      new Date().toISOString()
    );
  }
}

export function getDb(): Database.Database {
  if (_db) return _db;
  ensureWritableDbCopy();
  _db = new Database(DB_PATH);
  _db.pragma('journal_mode = WAL');
  _db.pragma('foreign_keys = ON');
  runMigrations(_db);
  return _db;
}
