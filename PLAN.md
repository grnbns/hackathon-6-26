# VC BRAIN — 20-Hour Execution Plan & Architecture

This document is the single source of truth. Every decision is already made. Executors: do not
re-litigate stack, schema, or data-source choices — build exactly what is specified. Where a
section says "ACCEPTANCE", that is the definition of done for that task.

---

## 0. Product in one paragraph

A web app where (a) an investor configures a fund thesis, (b) founders apply inbound with a
deck + company name, (c) an outbound scanner continuously pulls real public signals (GitHub,
Hacker News, arXiv) and scores unknown builders the same way as applicants, (d) every
opportunity is scored on three independent axes (Founder / Market / Idea-vs-Market, never
averaged), backed by a persistent per-person **Founder Score** in Memory, (e) a diligence step
extracts every claim from the deck and assigns each a per-claim **Trust Score** with a link to
the exact evidence, and (f) the system emits an investment memo + $100K invest/pass
recommendation that a human could act on within 24 hours. A visible **decision clock** on every
opportunity (time from first signal → decision) instruments the "24-hour" promise.

Judging weights this must optimize for: Data Architecture 30%, Investment Utility 30%,
Analysis & Trust 25%, UX 15%. Sourcing depth and the **cold-start founder** (no GitHub, no
network) are explicitly graded — both have dedicated components below.

---

## 1. Locked technical decisions

| Decision | Choice | Why (do not revisit) |
|---|---|---|
| App framework | **Next.js 14 (App Router) + TypeScript**, single repo, API routes for backend | One deploy, one language, fastest path to polished UI |
| Database | **SQLite via `better-sqlite3`** with plain SQL migrations in `db/migrations/*.sql` | Zero infra, file-based, trivially seedable and resettable |
| LLM | **Google Gemini API (free tier)**. `gemini-2.5-flash` for scoring/memos/reasoning; `gemini-2.5-flash-lite` for bulk extraction (deck parsing, signal tagging). *Switched from Claude API mid-build to stop burning paid credits — free-tier quota is generous enough for the demo volume; `lib/llm.ts`'s interface didn't change, so nothing downstream had to move.* | Quality where it's graded, cheap where it's volume |
| LLM call pattern | All LLM calls go through one module `lib/llm.ts` that (1) forces JSON output via a passed-in schema description, (2) writes every call's prompt+response to the `reasoning_log` table | This IS the Agentic Traceability stretch goal — it must not be optional |
| Styling | Tailwind + shadcn/ui, one dark "terminal/Bloomberg" theme, no theme toggle | 15% UX weight — good defaults, zero custom design time |
| Deck input format | **Markdown or plain-text paste + optional PDF upload** (PDF parsed with `pdf-parse` to raw text; no layout analysis) | Deck *content* is what's graded, not PDF engineering |
| Auth | None. Two hardcoded modes via route: `/investor/*` and `/apply` | Hackathon |
| Outbound data | Live public APIs, **no scraping, no keys except one GitHub token**: GitHub REST, Hacker News (Algolia), arXiv | Real data = credibility in demo; these 3 need no paid access |
| Inbound data | **Synthetic**: 30 fictional founders + decks, generated ONCE by a script into checked-in JSON/MD fixtures (spec in §4) | Deterministic demo, seeded contradictions for the Trust Score to catch |
| Background jobs | None. Outbound "scan" is a button/endpoint (`POST /api/scan`) that runs a bounded fetch cycle; a `setInterval` in dev is optional garnish | No queues/cron in a 20h build |
| Entity resolution | Deterministic: normalize (lowercase, strip punctuation) name + any shared handle/email/URL → same person. LLM fallback only when a new signal has a name-collision with ≥2 existing people | Dedup is graded but must stay cheap |

Environment: `ANTHROPIC_API_KEY`, `GITHUB_TOKEN` in `.env.local`. Repo layout:

```
app/                # Next.js routes (investor dashboard, apply, opportunity detail)
app/api/            # API routes (all business logic entry points)
lib/                # llm.ts, scoring.ts, sourcing/, diligence.ts, memo.ts, thesis.ts
db/                 # schema.sql, migrations, seed.ts, vcbrain.sqlite
fixtures/           # synthetic founders + decks (checked in, generated once)
scripts/            # generate-fixtures.ts, seed-db.ts
```

---

## 2. Architecture — three layers, one funnel

```
            INBOUND                          OUTBOUND
   /apply: deck + company name      POST /api/scan → GitHub, HN, arXiv
              │                                │
              ▼                                ▼
      ┌────────────────────────────────────────────────┐
      │ MEMORY LAYER (SQLite)                          │
      │  signals (source-tagged, timestamped, deduped) │
      │  people ←── entity resolution ──→ companies    │
      │  founder_scores (persistent, append-only)      │
      └────────────────────┬───────────────────────────┘
                           ▼
      ┌────────────────────────────────────────────────┐
      │ INTELLIGENCE LAYER                             │
      │  1. Screen: fast pass/reject (haiku)           │
      │  2. 3-axis score vs Thesis (sonnet)            │
      │     Founder | Market | Idea-vs-Market + trends │
      │  3. Diligence: claim extraction → per-claim    │
      │     Trust Score + evidence links + Validator   │
      │  4. Memo + $100K recommendation                │
      │  All calls logged to reasoning_log             │
      └────────────────────┬───────────────────────────┘
                           ▼
      ┌────────────────────────────────────────────────┐
      │ EXPERIENCE LAYER                               │
      │  Investor dashboard: ranked pipeline + clock   │
      │  Opportunity page: axes, claims, memo, trace   │
      │  NL query bar (multi-attribute reasoning)      │
      │  Thesis config page                            │
      └────────────────────────────────────────────────┘
```

Both inbound applications and outbound discoveries become the same row type — an
**opportunity** — and flow through the identical screen → score → diligence → memo pipeline.
This "one funnel" property is explicitly graded; do not build two pipelines.

---

## 3. Data model (`db/schema.sql`)

Executors: create these tables exactly. All timestamps ISO-8601 TEXT. All `evidence` /
`meta` columns are JSON TEXT.

```sql
people(id, canonical_name, handles_json,        -- {github, twitter, linkedin, email}
       bio, location, created_at)

companies(id, name, one_liner, sector, geography, stage, url, created_at)

-- The atomic unit of Memory. NOTHING is discarded; enrichment adds rows, never edits.
signals(id, person_id NULL, company_id NULL,
        source,            -- 'github' | 'hackernews' | 'arxiv' | 'deck' | 'application' | 'manual'
        source_ref,        -- URL or fixture path: every signal must be traceable
        signal_type,       -- 'repo' | 'commit_activity' | 'hn_post' | 'paper' | 'deck_slide' | ...
        content,           -- raw text/JSON payload
        observed_at, ingested_at,
        dedup_key UNIQUE)  -- source + source_ref + signal_type; INSERT OR IGNORE = dedup

founder_scores(id, person_id, score INTEGER,     -- 0..100
        confidence REAL,                         -- 0..1
        rationale, evidence_signal_ids_json,
        computed_at)
-- Append-only: current score = latest row; the row history IS the "trend over time".
-- Persists across opportunities. NEVER reset or delete rows.

theses(id, name, sectors_json, stages_json, geographies_json,
       check_size, ownership_target, risk_appetite,  -- 'conservative'|'balanced'|'aggressive'
       is_active)

opportunities(id, company_id, person_id,
        track,             -- 'inbound' | 'outbound'
        status,            -- 'new'|'screened_out'|'screened_in'|'scored'|'diligence'|'memo_ready'|'decided'
        first_signal_at,   -- start of the decision clock
        decided_at,        -- clock stop; UI shows elapsed time prominently
        decision,          -- 'invest' | 'pass' | NULL
        created_at)

axis_scores(id, opportunity_id,
        axis,              -- 'founder' | 'market' | 'idea_vs_market'  (NEVER averaged)
        rating,            -- founder/idea: 0..100; market: 'bull'|'neutral'|'bear'
        trend,             -- 'improving' | 'stable' | 'declining'
        rationale, evidence_signal_ids_json, computed_at)

claims(id, opportunity_id,
        claim_text, category,   -- 'traction'|'revenue'|'team'|'market'|'product'|'other'
        trust_score REAL,       -- 0..1, PER CLAIM (this is the graded Trust Score)
        trust_label,            -- 'verified' | 'plausible' | 'unverifiable' | 'contradicted'
        evidence_signal_ids_json,
        contradiction_note NULL)

memos(id, opportunity_id, content_md, recommendation, created_at)

outreach(id, person_id, opportunity_id, draft_md, status, created_at)  -- 'draft'|'sent(simulated)'

reasoning_log(id, opportunity_id NULL, step,   -- 'screen'|'axis:founder'|'claims'|'validator'|'memo'|...
        model, prompt, response, created_at)   -- powers the Trace tab
```

---

## 4. Dataset decision — exactly what data and from where

### 4a. Outbound: three real, free, keyless-or-one-token APIs

Executors implement one module per source in `lib/sourcing/`, each returning normalized
`signals` rows. Bound every scan cycle to ≤30 new candidate people so demos are fast.

1. **GitHub** (`GITHUB_TOKEN`, REST API):
   - Query: `GET /search/repositories?q=topic:ai+created:>2026-04-01&sort=stars` plus
     `q=llm+agents+in:readme+created:>2026-04-01`. Take top 20 repos not yet in `signals`.
   - For each repo owner (skip orgs): fetch profile, repo list, recent commit activity.
   - Emit signals: `repo` (name, stars, description, README first 1500 chars),
     `commit_activity` (commits last 90 days), `profile` (bio, location, followers).
2. **Hacker News** (Algolia API, no key): `http://hn.algolia.com/api/v1/search_by_date?tags=show_hn&numericFilters=points>20`.
   Emit `hn_post` signals (title, points, comment count, URL). Match author → GitHub handle
   when the URL is a github.com link (this exercises entity resolution on real data).
3. **arXiv** (public Atom API, no key): query `cat:cs.AI+OR+cat:cs.LG`, last 30 days,
   max 20 results. Emit `paper` signals (title, abstract, authors). Authors become
   low-confidence `people` rows — deliberately thin profiles that exercise the cold-start path.

Explicitly **not** used: Crunchbase, LinkedIn, ProductHunt, Twitter (paywalled, ToS-hostile, or
unstable to scrape in a hackathon). The brief permits choosing sources; we choose depth on
three reliable ones. If judges ask: the sourcing module interface (`fetchSignals(): Signal[]`)
makes adding a source a one-file change.

### 4b. Inbound: synthetic fixture set, generated once by `scripts/generate-fixtures.ts`

The script calls sonnet with a fixed random seed list and writes to `fixtures/` — run it once
early, check the output in, and hand-tweak; the demo must never depend on regeneration.

**Exactly 30 founder profiles** across five archetypes (6 each):

| Archetype | Purpose |
|---|---|
| A. Strong-footprint founder (rich GitHub-style history, prior exit, consistent claims) | Should score high, high trust |
| B. **Cold-start founder**: student/first-timer, NO GitHub, NO funding history, NO network; only a deck + short written application | The graded cold-start case; ≥1 of these must be a top-5 recommendation in the demo |
| C. Overclaimer: decent founder, deck contains **seeded contradictions** (see below) | Trust Score must catch these on camera |
| D. Off-thesis founder (wrong sector/geo/stage) | Thesis Engine visibly filters |
| E. Weak/non-viable idea | Fast screen rejects; shows the funnel isn't a rubber stamp |

Each profile = `fixtures/founders/<slug>.json` (name, bio, background, handles-or-absence,
application answers) + `fixtures/decks/<slug>.md` — a 10-slide deck as markdown with `##
Slide N:` headers (Problem, Solution, Market, Traction, Team, Competition, Business Model,
Roadmap, Ask, Appendix).

**Seeded contradictions** (archetype C, ~3 per deck, listed in a checked-in answer key
`fixtures/contradiction-key.json` so the demo can prove detection, and so the Validator can be
spot-checked):
- Internal: Traction slide says "$40K MRR", Financials slide implies $180K ARR run-rate that
  contradicts it; "12 enterprise customers" vs "3 design partners" elsewhere.
- Cross-source: deck claims "10K GitHub stars" while the founder's fixture GitHub signal shows 200.
- Unverifiable-by-construction: "in late-stage talks with two Fortune 500s" (no possible
  evidence → must land as `unverifiable`, not `verified`).

**Cold-start founders (B) must still be winnable**: give them strong *application-native*
signal — a lucid problem articulation, a concrete scrappy MVP described in the deck, domain
insight from lived experience (e.g. an ex-nurse building clinical-ops tooling). The scoring
method in §5 is designed so this is enough.

### 4c. Seeding

`scripts/seed-db.ts`: loads all fixtures as `signals` (source `'application'`/`'deck'`, one
signal **per deck slide** — slide-level granularity is what makes claim→evidence citation
work), creates people/companies/opportunities for archetypes A–E, and pre-runs the pipeline on
25 of the 30 so the dashboard is full on first load. Keep 5 unprocessed (incl. one cold-start,
one overclaimer) to run live in the demo.

---

## 5. Intelligence layer — scoring specifications

All functions live in `lib/scoring.ts` / `lib/diligence.ts` and call `lib/llm.ts`. Every
prompt must instruct: *"Cite the signal IDs you relied on. If evidence is missing, lower your
confidence and say what is missing — do not invent facts."* Every response is JSON.

### 5.1 Founder Score (persistent, per-person, in Memory)

`computeFounderScore(personId)` — sonnet, input = ALL signals for the person + all *previous*
founder_scores rows. Output `{score 0-100, confidence 0-1, rationale, evidence_signal_ids}`.
Append a new row (never update). Recompute whenever new signals attach to the person.

**Cold-start rule (must be implemented, not vibes):** the prompt scores two named channels and
takes the max, reporting which channel won:
- *Track-record channel*: shipped repos, papers, launches, prior companies. Missing entirely →
  this channel is null, NOT zero.
- *Application-native channel*: clarity of problem articulation, specificity of the wedge,
  evidence of scrappy execution described in the deck, founder-market fit from bio.
A cold-start founder is scored on channel 2 with `confidence` capped at 0.5 — the UI renders
low-confidence scores with a wide band and a "pre-track-record: scored on application-native
signal" badge, not a small number. This is the explicit anti-network-gating mechanism; call it
out in the demo.

### 5.2 Fast screen

`screen(opportunityId)` — haiku. Input: one-liner + deck summary + active thesis. Output
`{pass: bool, reason}`. Only rejects the clearly non-viable/off-thesis; borderline → pass.
Rejected opportunities remain visible under a "Screened out" filter with the reason (nothing
discarded).

### 5.3 Three-axis screening (independent, never averaged, no composite anywhere)

One sonnet call per axis (three calls, parallel), each with axis-specific instructions:
- **Founder axis**: input = person signals + current Founder Score row (the Founder Score is
  one *input*, not the axis itself). Output 0–100 + trend + rationale + evidence IDs.
- **Market axis**: input = deck market/competition slides + thesis. Output `bull|neutral|bear`
  + SWOT bullets (each bullet tagged with evidence ID or `assumption`) + trend.
- **Idea-vs-Market axis**: "Does the idea survive scrutiny as-is? If not, is this team strong
  enough to pivot?" Output 0–100 + explicit `pivot_thesis` sentence + trend.

Trend rule: compare against any prior axis_scores rows for the same person/company; if none,
derive from signal recency (e.g. accelerating commits → improving) else `stable`.
UI shows three separate gauges. The ranked dashboard sorts by a display-only ordering
(thesis-fit filter, then Founder axis, then Idea-vs-Market) — implemented in SQL, never shown
as a merged number.

### 5.4 Diligence: claims + per-claim Trust Score + Validator

1. `extractClaims(opportunityId)` — haiku, over deck slide signals. Output: every factual
   assertion as `{claim_text, category, source_signal_id}` (typically 10–20 per deck).
2. `scoreClaim(claim)` — sonnet, input = claim + ALL signals for this person/company. Output
   `{trust_score 0-1, trust_label, evidence_signal_ids, contradiction_note?}`. Labels:
   `verified` (independent signal corroborates), `plausible` (consistent, uncorroborated),
   `unverifiable` (no evidence could exist in Memory), `contradicted` (conflicting signal —
   MUST cite both signal IDs).
3. **Validator agent** (stretch #2, cheap here): one extra sonnet pass over all scored claims
   pairwise-summarized: "find internal inconsistencies between claims and mislabeled trust
   labels; return corrections". Apply corrections, log to reasoning_log as step `validator`.

ACCEPTANCE: on archetype-C fixtures, ≥2 of the 3 seeded contradictions per deck land as
`contradicted` with both signal IDs cited, per `contradiction-key.json`.

### 5.5 Memo + decision

`generateMemo(opportunityId)` — sonnet. Inputs: axis scores, claims with trust labels, founder
score, thesis. Output markdown with EXACTLY these sections (required set from the brief):
1. Company snapshot (one paragraph)
2. Investment hypotheses (bullets)
3. SWOT (evidence-tagged bullets)
4. Problem & product
5. Traction & KPIs — every number annotated `[claim #N, trust: X]`
6. Gaps & unknowns — hard rule in prompt: **missing data is flagged ("Cap table: not
   disclosed"), never invented**; padding is penalized, brevity rewarded
7. Recommendation: `INVEST $100K` or `PASS`, with the 2–3 load-bearing reasons and what single
   new fact would flip the decision.

Setting `decision` stamps `decided_at`; the opportunity header shows "first signal →
decision: 4h 12m" (the instrumentation the Utility criterion asks for).

### 5.6 Multi-attribute NL query

`POST /api/query` — sonnet translates a query like *"technical founder, Berlin, AI infra,
enterprise traction, no prior VC backing"* into a JSON filter object
`{must:[{field,op,value}...], soft:[...]}` against a documented field list (sector, geo,
axis scores, founder score, signal predicates like `has_signal(type='repo')`, negations).
`lib/queryFilter.ts` compiles it to SQL. Response = ranked matching opportunities, each with a
one-line "why it matches" (rendered from the matched conditions — no second LLM call).
Resolves compound queries in ONE pass; that is the graded behavior.

### 5.7 Outreach (outbound activation)

For outbound people crossing Founder Score ≥70: `draftOutreach(personId)` — sonnet writes a
3-sentence personalized email referencing their specific work (cite signal), inviting them to
apply — "cold outreach, not cold investment". Stored in `outreach`, shown in UI with a
simulated "Send" button that flips status and creates an inbound application from their
fixtures... no — for real outbound people it just marks `sent(simulated)`. One demo-only
bridge: a "Simulate: founder applies" button on an outreach row creates an inbound opportunity
for that person, demonstrating the converged funnel live.

---

## 6. Experience layer — pages (exactly these five)

1. `/investor` — **Pipeline dashboard**: table of opportunities; columns: company, founder
   (+cold-start badge), track badge (inbound/outbound), status, three axis chips with trend
   arrows, top trust flags count, decision-clock elapsed. NL query bar on top. Filters:
   status, track, screened-out toggle.
2. `/investor/opportunity/[id]` — **Opportunity detail**, four tabs:
   - *Overview*: snapshot, three axis gauges + trends + rationales, Founder Score history
     sparkline (the persistent-score story), decision clock.
   - *Claims*: table of claims — text, category, trust label (color-coded), trust score bar,
     expandable evidence (linked signals w/ source URL), contradiction notes highlighted red.
   - *Memo*: rendered markdown + INVEST/PASS banner + "Decide" buttons.
   - *Trace*: reasoning_log steps for this opportunity, expandable prompt/response — the
     Agentic Traceability stretch goal, surfaced.
3. `/investor/thesis` — Thesis config form (sectors multi-select, stages, geos, check size,
   ownership %, risk appetite radio). Saving re-runs thesis-fit on scored opportunities.
4. `/investor/sourcing` — Outbound console: "Run scan" button, live-ish log of signals
   ingested this cycle, newly discovered people w/ Founder Scores, outreach drafts + simulate
   buttons. Small stat row: signals by source, dedup hits, people tracked.
5. `/apply` — Public form: company name (required), deck (markdown paste or PDF upload,
   required), founder name, optional email/URL/GitHub. On submit: creates records, kicks the
   full pipeline inline (~30–60s with a progress stepper: Screening → Scoring → Diligence →
   Memo), then shows "Decision pending — memo ready" (investor makes the call; the system
   recommends). This end-to-end run is the demo climax.

Design language: dark background, mono numerals, dense tables, generous whitespace in
detail views. shadcn defaults; no custom components beyond gauges (use simple SVG arcs).

---

## 7. Hour-by-hour plan (20h, two parallel tracks where possible)

Track A = pipeline/backend-heavy, Track B = data/UI-heavy. Solo builder: follow the same order,
A-item then B-item within each block.

| Hours | Track A | Track B |
|---|---|---|
| **0–1** | Scaffold: Next.js + Tailwind + shadcn + better-sqlite3; `schema.sql`; `lib/llm.ts` with JSON-forcing + reasoning_log write. | `.env`, repo layout, commit hooks off, deploy target (Vercel w/ SQLite in /tmp is fine for demo; else run locally). |
| **1–3** | `lib/sourcing/github.ts` + `hackernews.ts` + entity resolution + `POST /api/scan`. | Run `generate-fixtures.ts` (write it first): 30 founders + decks + contradiction key. Eyeball & hand-fix worst outputs. |
| **3–4** | `arxiv.ts` source; dedup verified (rerun scan → 0 duplicate signals). | `seed-db.ts` loading fixtures as slide-level signals. |
| **4–6** | Founder Score incl. cold-start dual-channel rule; screen(). | Thesis config page + `theses` CRUD; `/apply` form (paste path only; PDF later). |
| **6–9** | Three-axis scoring + trends; ranked pipeline SQL. | Dashboard page rendering real scored rows (run pipeline on ~10 fixtures to have data). |
| **9–12** | Claims extraction + per-claim Trust Score + Validator pass; verify against contradiction key, tune prompts until ACCEPTANCE in §5.4 passes. | Opportunity detail: Overview + Claims tabs. |
| **12–14** | Memo generation + decision endpoint + decision clock. | Memo tab + Trace tab (reasoning_log viewer). |
| **14–15.5** | NL query → filter compiler + endpoint. | Query bar UI with "why it matches" lines. |
| **15.5–17** | Outreach drafts + simulate-application bridge; full pre-run of pipeline on 25 fixtures (leave 5 live). | Sourcing console page; PDF upload path on /apply. |
| **17–18.5** | **Full dress rehearsal of demo script (§8) — fix what breaks.** Freeze features. | Polish pass: empty states, loading steppers, cold-start badges, trust-label colors. |
| **18.5–20** | Buffer (something WILL have slipped — spend it on §5.4 acceptance or demo flow, in that order). | README + 60-sec architecture diagram slide + record backup demo video. |

Hard rules: features not started by hour 15.5 are cut. The §5.4 contradiction-detection
acceptance and the live /apply run are the two things that must never be cut.

**Cut order if behind** (reverse-priority, cut from top): PDF upload (keep paste) → Sourcing
console page (keep the API + show via dashboard) → Validator pass (keep per-claim scoring) →
arXiv source (keep GitHub+HN) → NL query (LAST resort — it's a named MVP requirement).

---

## 8. Demo script (7 minutes — build toward this from hour 0)

1. (30s) Thesis page: "here's the fund's lens — everything downstream is filtered through it."
2. (60s) Sourcing console: run a live scan; real GitHub/HN/arXiv signals ingest; a real person
   gets a Founder Score; show an outreach draft citing their actual repo. "Cold outreach, not
   cold investment."
3. (90s) Dashboard: ranked pipeline, three independent axes with trends ("never averaged —
   the disagreement is the signal"), decision clocks. Fire one NL compound query.
4. (2m) **Live inbound**: paste the held-back overclaimer deck into /apply; watch the stepper;
   open Claims tab → seeded contradiction caught, both evidence signals cited; open Trace tab
   → the exact reasoning step that caught it.
5. (90s) Open the pre-run **cold-start founder** ranked top-5: "no GitHub, no network — scored
   on application-native signal with honest confidence bands. This is the anti-network-gating
   mechanism, and it's the case the brief says everyone else will miss."
6. (30s) Memo: gaps flagged not fabricated, per-claim trust annotations, INVEST $100K, clock
   reads under 24h. Close on the 30/30/25/15 mapping slide.

---

## 9. Delegation task cards (hand these to executor models verbatim)

Each card is independent given §1–§5 of this file. Always read §1 (locked decisions) and §3
(schema) first.

- **T1 Scaffold+Memory**: §1 repo layout, §3 schema, `lib/llm.ts` per §1. ACCEPTANCE: `npm run
  seed` creates the DB; an `llm()` call returns parsed JSON and a reasoning_log row exists.
- **T2 Fixtures**: implement §4b generator + write output to `fixtures/`. ACCEPTANCE: 30
  founders / 5 archetypes, decks with `## Slide N:` headers, contradiction key lists 3 seeded
  contradictions per archetype-C deck with slide numbers.
- **T3 Sourcing**: §4a modules + entity resolution + `/api/scan`. ACCEPTANCE: two consecutive
  scans → second inserts 0 duplicates; an HN post linking a GitHub repo attaches to the same
  person as the GitHub profile signal.
- **T4 Scoring**: §5.1–5.3. ACCEPTANCE: archetype-B fixture gets a Founder Score with
  confidence ≤0.5, channel = application-native; three axis rows exist per opportunity; no
  composite score anywhere in code or UI.
- **T5 Diligence**: §5.4. ACCEPTANCE: the §5.4 contradiction test passes on all 6 archetype-C
  fixtures.
- **T6 Memo+Decision**: §5.5. ACCEPTANCE: memo contains the 7 sections in order; a fixture
  with no financials produces "not disclosed" flags; deciding stamps the clock.
- **T7 NL Query**: §5.6. ACCEPTANCE: the example compound query returns only matching rows in
  one request, each with a why-line.
- **T8 UX**: §6 pages against existing APIs. ACCEPTANCE: demo script §8 is clickable
  end-to-end without touching a terminal.
- **T9 Outreach**: §5.7. ACCEPTANCE: outbound person ≥70 has a draft citing a real signal;
  simulate button creates an inbound opportunity that appears in the dashboard funnel.

Global executor rules: (1) never average the three axes; (2) never invent data to fill a memo
gap — flag it; (3) every LLM output that asserts a fact must carry evidence_signal_ids; (4)
all LLM calls go through `lib/llm.ts` — no direct API calls; (5) if a prompt underperforms,
tune the prompt, don't add code complexity.
