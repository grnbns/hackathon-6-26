-- 0001_init.sql
-- Full schema per PLAN.md §3. All timestamps ISO-8601 TEXT. All evidence/meta columns are JSON TEXT.

CREATE TABLE IF NOT EXISTS people (
  id TEXT PRIMARY KEY,
  canonical_name TEXT NOT NULL,
  handles_json TEXT NOT NULL DEFAULT '{}', -- {github, twitter, linkedin, email}
  bio TEXT,
  location TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS companies (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  one_liner TEXT,
  sector TEXT,
  geography TEXT,
  stage TEXT,
  url TEXT,
  created_at TEXT NOT NULL
);

-- The atomic unit of Memory. NOTHING is discarded; enrichment adds rows, never edits.
CREATE TABLE IF NOT EXISTS signals (
  id TEXT PRIMARY KEY,
  person_id TEXT REFERENCES people(id),
  company_id TEXT REFERENCES companies(id),
  source TEXT NOT NULL,       -- 'github' | 'hackernews' | 'arxiv' | 'deck' | 'application' | 'manual'
  source_ref TEXT NOT NULL,   -- URL or fixture path: every signal must be traceable
  signal_type TEXT NOT NULL,  -- 'repo' | 'commit_activity' | 'hn_post' | 'paper' | 'deck_slide' | ...
  content TEXT NOT NULL,      -- raw text/JSON payload
  observed_at TEXT NOT NULL,
  ingested_at TEXT NOT NULL,
  dedup_key TEXT UNIQUE       -- source + source_ref + signal_type; INSERT OR IGNORE = dedup
);

-- Append-only: current score = latest row; the row history IS the "trend over time".
-- Persists across opportunities. NEVER reset or delete rows.
CREATE TABLE IF NOT EXISTS founder_scores (
  id TEXT PRIMARY KEY,
  person_id TEXT NOT NULL REFERENCES people(id),
  score INTEGER NOT NULL,     -- 0..100
  confidence REAL NOT NULL,   -- 0..1
  rationale TEXT,
  evidence_signal_ids_json TEXT NOT NULL DEFAULT '[]',
  computed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS theses (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  sectors_json TEXT NOT NULL DEFAULT '[]',
  stages_json TEXT NOT NULL DEFAULT '[]',
  geographies_json TEXT NOT NULL DEFAULT '[]',
  check_size TEXT,
  ownership_target TEXT,
  risk_appetite TEXT,         -- 'conservative'|'balanced'|'aggressive'
  is_active INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS opportunities (
  id TEXT PRIMARY KEY,
  company_id TEXT REFERENCES companies(id),
  person_id TEXT REFERENCES people(id),
  track TEXT NOT NULL,        -- 'inbound' | 'outbound'
  status TEXT NOT NULL,       -- 'new'|'screened_out'|'screened_in'|'scored'|'diligence'|'memo_ready'|'decided'
  first_signal_at TEXT NOT NULL, -- start of the decision clock
  decided_at TEXT,            -- clock stop; UI shows elapsed time prominently
  decision TEXT,              -- 'invest' | 'pass' | NULL
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS axis_scores (
  id TEXT PRIMARY KEY,
  opportunity_id TEXT NOT NULL REFERENCES opportunities(id),
  axis TEXT NOT NULL,         -- 'founder' | 'market' | 'idea_vs_market'  (NEVER averaged)
  rating TEXT NOT NULL,       -- founder/idea: 0..100; market: 'bull'|'neutral'|'bear'
  trend TEXT,                 -- 'improving' | 'stable' | 'declining'
  rationale TEXT,
  evidence_signal_ids_json TEXT NOT NULL DEFAULT '[]',
  computed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS claims (
  id TEXT PRIMARY KEY,
  opportunity_id TEXT NOT NULL REFERENCES opportunities(id),
  claim_text TEXT NOT NULL,
  category TEXT,              -- 'traction'|'revenue'|'team'|'market'|'product'|'other'
  trust_score REAL,           -- 0..1, PER CLAIM (this is the graded Trust Score)
  trust_label TEXT,           -- 'verified' | 'plausible' | 'unverifiable' | 'contradicted'
  evidence_signal_ids_json TEXT NOT NULL DEFAULT '[]',
  contradiction_note TEXT
);

CREATE TABLE IF NOT EXISTS memos (
  id TEXT PRIMARY KEY,
  opportunity_id TEXT NOT NULL REFERENCES opportunities(id),
  content_md TEXT NOT NULL,
  recommendation TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS outreach (
  id TEXT PRIMARY KEY,
  person_id TEXT NOT NULL REFERENCES people(id),
  opportunity_id TEXT REFERENCES opportunities(id),
  draft_md TEXT NOT NULL,
  status TEXT NOT NULL,       -- 'draft'|'sent(simulated)'
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reasoning_log (
  id TEXT PRIMARY KEY,
  opportunity_id TEXT REFERENCES opportunities(id),
  step TEXT NOT NULL,         -- 'screen'|'axis:founder'|'claims'|'validator'|'memo'|...
  model TEXT NOT NULL,
  prompt TEXT NOT NULL,
  response TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_signals_person ON signals(person_id);
CREATE INDEX IF NOT EXISTS idx_signals_company ON signals(company_id);
CREATE INDEX IF NOT EXISTS idx_founder_scores_person ON founder_scores(person_id);
CREATE INDEX IF NOT EXISTS idx_axis_scores_opportunity ON axis_scores(opportunity_id);
CREATE INDEX IF NOT EXISTS idx_claims_opportunity ON claims(opportunity_id);
CREATE INDEX IF NOT EXISTS idx_reasoning_log_opportunity ON reasoning_log(opportunity_id);
