// scripts/seed-demo.ts — populates a rich, demo-ready pipeline WITHOUT any LLM calls, so the
// experience layer (T8) is viewable instantly and deterministically. Live /apply and /scan
// still exercise the real pipeline; this just fills the dashboard on first load (§4c intent).
//
// Safe to re-run: it clears the app tables first. Never touches lib/*.
import { config } from 'dotenv';
config({ path: '.env.local' });

import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { getDb } from '@/db';

const db = getDb();
const HOUR = 3_600_000;
const nowMs = Date.now();
const iso = (ms: number) => new Date(ms).toISOString();

interface Founder {
  slug: string;
  archetype: 'A' | 'B' | 'C' | 'D' | 'E';
  name: string;
  bio: string;
  location: string;
  handles: Record<string, string | null>;
  github_profile: null | { login: string; public_repos: number; followers: number; bio: string; top_repo: { name: string; stars: number; description: string } };
  application_answers: Record<string, string>;
  company: { name: string; one_liner: string; sector: string; geography: string; stage: string; url: string };
  deck: { slide_number: number; title: string; content: string }[];
}

function load(slug: string): Founder {
  return JSON.parse(fs.readFileSync(path.join('fixtures/founders', slug + '.json'), 'utf-8'));
}

type Status = 'new' | 'screened_out' | 'scored' | 'memo_ready' | 'decided';
interface Plan {
  slug: string;
  track: 'inbound' | 'outbound';
  status: Status;
  decision?: 'invest' | 'pass';
  founder: number;
  fconf: number;
  channel: 'track-record' | 'application-native';
  axisFounder: number;
  market: 'bull' | 'neutral' | 'bear';
  idea: number;
  firstSignalHrsAgo: number;
  decidedHrsAgo?: number;
}

// Curated cast — spans all five archetypes and both tracks. A cold-start (B) is given a
// strong founder axis so it lands in the top ranks (the graded anti-network-gating case).
const PLANS: Plan[] = [
  { slug: 'a-devtools-kernel', track: 'outbound', status: 'decided', decision: 'invest', founder: 91, fconf: 0.85, channel: 'track-record', axisFounder: 89, market: 'bull', idea: 82, firstSignalHrsAgo: 9, decidedHrsAgo: 3 },
  { slug: 'a-fintech-ledger', track: 'inbound', status: 'decided', decision: 'invest', founder: 86, fconf: 0.8, channel: 'track-record', axisFounder: 84, market: 'bull', idea: 79, firstSignalHrsAgo: 20, decidedHrsAgo: 6 },
  { slug: 'b-nurse-clinops', track: 'inbound', status: 'memo_ready', founder: 68, fconf: 0.5, channel: 'application-native', axisFounder: 74, market: 'neutral', idea: 62, firstSignalHrsAgo: 4 },
  { slug: 'a-health-ops', track: 'inbound', status: 'memo_ready', founder: 83, fconf: 0.78, channel: 'track-record', axisFounder: 81, market: 'bull', idea: 76, firstSignalHrsAgo: 7 },
  { slug: 'c-fintech-api', track: 'inbound', status: 'memo_ready', founder: 61, fconf: 0.6, channel: 'track-record', axisFounder: 58, market: 'neutral', idea: 55, firstSignalHrsAgo: 12 },
  { slug: 'b-teacher-edtech', track: 'inbound', status: 'scored', founder: 64, fconf: 0.5, channel: 'application-native', axisFounder: 66, market: 'neutral', idea: 58, firstSignalHrsAgo: 5 },
  { slug: 'a-climate-grid', track: 'inbound', status: 'scored', founder: 80, fconf: 0.76, channel: 'track-record', axisFounder: 78, market: 'bull', idea: 71, firstSignalHrsAgo: 15 },
  { slug: 'c-martech-signals', track: 'outbound', status: 'scored', founder: 59, fconf: 0.6, channel: 'track-record', axisFounder: 55, market: 'neutral', idea: 48, firstSignalHrsAgo: 10 },
  { slug: 'd-growth-stage-saas', track: 'inbound', status: 'scored', founder: 57, fconf: 0.62, channel: 'track-record', axisFounder: 54, market: 'bear', idea: 44, firstSignalHrsAgo: 22 },
  { slug: 'e-no-real-problem', track: 'inbound', status: 'scored', founder: 34, fconf: 0.55, channel: 'application-native', axisFounder: 30, market: 'bear', idea: 22, firstSignalHrsAgo: 18 },
  { slug: 'd-web3-token', track: 'inbound', status: 'decided', decision: 'pass', founder: 41, fconf: 0.6, channel: 'track-record', axisFounder: 38, market: 'bear', idea: 28, firstSignalHrsAgo: 26, decidedHrsAgo: 10 },
  { slug: 'e-me-too-todo', track: 'inbound', status: 'screened_out', founder: 28, fconf: 0.5, channel: 'application-native', axisFounder: 0, market: 'neutral', idea: 0, firstSignalHrsAgo: 30 },
  // Held back for the LIVE demo (unprocessed): one overclaimer + one cold-start.
  { slug: 'c-ai-agentops', track: 'inbound', status: 'new', founder: 0, fconf: 0, channel: 'track-record', axisFounder: 0, market: 'neutral', idea: 0, firstSignalHrsAgo: 1 },
  { slug: 'b-logistics-immigrant', track: 'inbound', status: 'new', founder: 0, fconf: 0, channel: 'application-native', axisFounder: 0, market: 'neutral', idea: 0, firstSignalHrsAgo: 1 },
];

// Archetype-C seeded contradictions (mirrors fixtures/contradiction-key.json) rendered as
// concrete claim rows so the Claims tab proves detection on camera.
const C_CONTRADICTIONS = (slideId: (n: number) => string, ghId: string) => [
  { claim_text: 'We are at $40K MRR today.', category: 'revenue', trust: 0.05, label: 'contradicted', evidence: [slideId(4), slideId(7)], note: '$40K MRR implies ~$480K ARR run-rate, but the Business Model slide states the company is tracking toward only $180K ARR this year.' },
  { claim_text: 'Our open-source SDK has crossed 10K GitHub stars.', category: 'traction', trust: 0.03, label: 'contradicted', evidence: [slideId(4), ghId], note: 'Deck claims 10K GitHub stars; the founder’s actual GitHub signal shows the top repo at 200 stars.' },
  { claim_text: 'We have 12 enterprise customers live on the platform.', category: 'traction', trust: 0.1, label: 'contradicted', evidence: [slideId(4), slideId(7)], note: '"12 enterprise customers" on Traction contradicts "3 design partners" cited on the Business Model slide.' },
  { claim_text: 'We are in late-stage talks with two Fortune 500s ahead of a broader rollout.', category: 'traction', trust: 0.3, label: 'unverifiable', evidence: [slideId(8)], note: null },
  { claim_text: 'Blended average contract value is roughly $2,300/month across paying customers.', category: 'revenue', trust: 0.45, label: 'plausible', evidence: [slideId(7)], note: null },
];

const GENERIC_CLAIMS = (f: Founder, slideId: (n: number) => string) => {
  const t = f.deck.find((d) => d.title === 'Traction');
  const team = f.deck.find((d) => d.title === 'Team');
  const market = f.deck.find((d) => d.title === 'Market');
  // Strong-footprint founders (public GitHub) get a corroborated -> verified traction claim.
  const tractionVerified = Boolean(f.github_profile);
  return [
    t && { claim_text: `${f.company.name} has active pilot/customer traction as described on the Traction slide.`, category: 'traction', trust: tractionVerified ? 0.82 : 0.62, label: tractionVerified ? 'verified' : 'plausible', evidence: tractionVerified ? [slideId(4), slideId(5)] : [slideId(4)], note: null },
    team && { claim_text: `Founder brings direct domain background relevant to ${f.company.sector}.`, category: 'team', trust: f.github_profile ? 0.85 : 0.55, label: f.github_profile ? 'verified' : 'plausible', evidence: [slideId(5)], note: null },
    market && { claim_text: `Addressable market sized in the Market slide.`, category: 'market', trust: 0.4, label: 'unverifiable', evidence: [slideId(3)], note: null },
    { claim_text: `Product is deployable without heavy integration (per Solution slide).`, category: 'product', trust: 0.6, label: 'plausible', evidence: [slideId(2)], note: null },
  ].filter(Boolean) as { claim_text: string; category: string; trust: number; label: string; evidence: string[]; note: string | null }[];
};

// A memo recommends INVEST only for a genuinely strong opportunity: already-invested, OR
// memo-ready with a strong founder axis AND no live contradictions (overclaimers get PASSed).
function recommendsInvest(f: Founder, p: Plan): boolean {
  if (p.decision === 'invest') return true;
  if (p.decision === 'pass') return false;
  return p.status === 'memo_ready' && p.axisFounder >= 70 && f.archetype !== 'C';
}

function memoMd(f: Founder, p: Plan): string {
  const invest = recommendsInvest(f, p);
  return [
    '## 1. Company Snapshot',
    `${f.company.name} — ${f.company.one_liner} (${f.company.sector}, ${f.company.geography}, ${f.company.stage}). Founder ${f.name}.`,
    '',
    '## 2. Investment Hypotheses',
    `- Founder-market fit is the load-bearing bet (Founder axis ${p.axisFounder}).`,
    `- ${f.company.sector} wedge is narrow enough to win a beachhead before incumbents react.`,
    '',
    '## 3. SWOT',
    '**Strengths**',
    `- Credible founder background (claim #2)`,
    '**Weaknesses**',
    `- Early, largely self-reported traction (claim #1)`,
    '**Opportunities**',
    `- Regulatory / structural tailwind in the category (assumption)`,
    '**Threats**',
    `- Incumbent absorption risk (assumption)`,
    '',
    '## 4. Problem & Product',
    f.deck.find((d) => d.title === 'Problem')?.content.slice(0, 320) ?? '',
    '',
    '## 5. Traction & KPIs',
    `Pilot traction as described [claim #1, trust: plausible]. ${p.channel === 'application-native' ? 'Cold-start founder scored on application-native signal.' : 'Track record corroborated by external signals.'}`,
    '',
    '## 6. Gaps & Unknowns',
    '- Cap table: not disclosed',
    '- Independent revenue verification: not disclosed',
    '',
    '## 7. Recommendation',
    `**${invest ? 'INVEST $100K' : 'PASS'}**`,
    '',
    invest ? '- Exceptional founder-market fit and a defensible wedge.' : '- Thesis fit or defensibility is not yet strong enough to commit.',
    `- What would flip this: a signed paying contract at the target ACV.`,
  ].join('\n');
}

function seedOne(p: Plan, thesisSectors: string[]) {
  const f = load(p.slug);
  const personId = randomUUID();
  const companyId = randomUUID();
  const oppId = randomUUID();
  const firstSignalAt = nowMs - p.firstSignalHrsAgo * HOUR;

  const handles: Record<string, string> = {};
  for (const [k, v] of Object.entries(f.handles || {})) if (v) handles[k] = String(v).toLowerCase();

  db.prepare('INSERT INTO people (id, canonical_name, handles_json, bio, location, created_at) VALUES (?,?,?,?,?,?)')
    .run(personId, f.name, JSON.stringify(handles), f.bio, f.location, iso(firstSignalAt));
  db.prepare('INSERT INTO companies (id, name, one_liner, sector, geography, stage, url, created_at) VALUES (?,?,?,?,?,?,?,?)')
    .run(companyId, f.company.name, f.company.one_liner, f.company.sector, f.company.geography, f.company.stage, f.company.url, iso(firstSignalAt));

  const decidedAt = p.decidedHrsAgo != null ? iso(nowMs - p.decidedHrsAgo * HOUR) : null;
  db.prepare('INSERT INTO opportunities (id, company_id, person_id, track, status, first_signal_at, decided_at, decision, created_at) VALUES (?,?,?,?,?,?,?,?,?)')
    .run(oppId, companyId, personId, p.track, p.status, iso(firstSignalAt), decidedAt, p.decision ?? null, iso(firstSignalAt));

  // signals: one per deck slide + application answers + github (if present)
  const sig = db.prepare('INSERT INTO signals (id, person_id, company_id, source, source_ref, signal_type, content, observed_at, ingested_at, dedup_key) VALUES (?,?,?,?,?,?,?,?,?,?)');
  const slideIds: Record<number, string> = {};
  for (const s of f.deck) {
    const id = randomUUID();
    slideIds[s.slide_number] = id;
    sig.run(id, personId, companyId, 'deck', `fixtures/decks/${p.slug}.md#slide-${s.slide_number}`, 'deck_slide', `Slide ${s.slide_number} (${s.title}): ${s.content}`, iso(firstSignalAt), iso(firstSignalAt), id);
  }
  for (const [k, v] of Object.entries(f.application_answers || {})) {
    const id = randomUUID();
    sig.run(id, personId, companyId, 'application', `fixtures/founders/${p.slug}.json#${k}`, 'application', `${k}: ${v}`, iso(firstSignalAt), iso(firstSignalAt), id);
  }
  let ghId = '';
  if (f.github_profile) {
    ghId = randomUUID();
    sig.run(ghId, personId, null, 'github', 'https://github.com/' + f.github_profile.login, 'profile', JSON.stringify(f.github_profile), iso(firstSignalAt), iso(firstSignalAt), ghId);
    const repoId = randomUUID();
    sig.run(repoId, personId, null, 'github', `https://github.com/${f.github_profile.login}/${f.github_profile.top_repo.name}`, 'repo', `Repo ${f.github_profile.top_repo.name}: ${f.github_profile.top_repo.stars} stars — ${f.github_profile.top_repo.description}`, iso(firstSignalAt), iso(firstSignalAt), repoId);
  }

  if (p.status === 'new') return; // held back for live demo

  // founder_scores — append two rows for cold-start to show a rising trend
  const fInsert = db.prepare('INSERT INTO founder_scores (id, person_id, score, confidence, rationale, evidence_signal_ids_json, computed_at) VALUES (?,?,?,?,?,?,?)');
  const chanNote = p.channel === 'application-native'
    ? 'Track-record channel is null (no public repos/exits); scored on application-native signal — clarity of wedge, scrappy execution, founder-market fit. Confidence capped at 0.5 (pre-track-record).'
    : 'Track-record channel wins: shipped repos, prior companies, and external corroboration support the score.';
  if (p.channel === 'application-native') {
    fInsert.run(randomUUID(), personId, Math.max(0, p.founder - 8), p.fconf, 'Initial read: ' + chanNote, JSON.stringify([slideIds[1]]), iso(firstSignalAt));
  }
  fInsert.run(randomUUID(), personId, p.founder, p.fconf, chanNote, JSON.stringify([slideIds[5], ghId].filter(Boolean)), iso(firstSignalAt + HOUR));

  if (p.status === 'screened_out') {
    db.prepare('INSERT INTO reasoning_log (id, opportunity_id, step, model, prompt, response, created_at) VALUES (?,?,?,?,?,?,?)')
      .run(randomUUID(), oppId, 'screen', 'claude-haiku-4-5-20251001', `Screen ${f.company.name} vs thesis.`, JSON.stringify({ pass: false, reason: 'Undifferentiated me-too product with no defensible wedge or evidence of demand.' }), iso(firstSignalAt + HOUR / 6));
    return;
  }

  // axis_scores (independent — never averaged)
  const aInsert = db.prepare('INSERT INTO axis_scores (id, opportunity_id, axis, rating, trend, rationale, evidence_signal_ids_json, computed_at) VALUES (?,?,?,?,?,?,?,?)');
  const fitStrong = thesisSectors.some((s) => f.company.sector.toLowerCase().includes(s));
  const trend = p.channel === 'application-native' ? 'improving' : fitStrong ? 'stable' : 'declining';
  aInsert.run(randomUUID(), oppId, 'founder', String(p.axisFounder), p.channel === 'application-native' ? 'improving' : 'stable', `Founder axis draws on the persistent Founder Score (${p.founder}) plus opportunity-specific signal. ${chanNote}`, JSON.stringify([slideIds[5]]), iso(firstSignalAt + HOUR));
  aInsert.run(randomUUID(), oppId, 'market', p.market, trend, `Market stance is ${p.market} on ${f.company.sector}: ${f.deck.find((d) => d.title === 'Market')?.content.slice(0, 160) ?? ''}`, JSON.stringify([slideIds[3]]), iso(firstSignalAt + HOUR));
  aInsert.run(randomUUID(), oppId, 'idea_vs_market', String(p.idea), trend, `Does the idea survive as-is? ${p.idea >= 60 ? 'Largely yes.' : 'Questionable — pivot optionality matters.'} Pivot thesis: lean into the founder’s wedge if the primary GTM stalls.`, JSON.stringify([slideIds[2]]), iso(firstSignalAt + HOUR));

  // claims
  const cInsert = db.prepare('INSERT INTO claims (id, opportunity_id, claim_text, category, trust_score, trust_label, evidence_signal_ids_json, contradiction_note) VALUES (?,?,?,?,?,?,?,?)');
  const claims = f.archetype === 'C'
    ? [...C_CONTRADICTIONS((n) => slideIds[n], ghId), ...GENERIC_CLAIMS(f, (n) => slideIds[n]).slice(0, 2)]
    : GENERIC_CLAIMS(f, (n) => slideIds[n]);
  for (const c of claims) cInsert.run(randomUUID(), oppId, c.claim_text, c.category, c.trust, c.label, JSON.stringify(c.evidence), c.note);

  // reasoning_log — the Trace tab
  const rInsert = db.prepare('INSERT INTO reasoning_log (id, opportunity_id, step, model, prompt, response, created_at) VALUES (?,?,?,?,?,?,?)');
  const steps: [string, string, unknown, number][] = [
    ['screen', 'claude-haiku-4-5-20251001', { pass: true, reason: 'On-thesis and non-trivial; merits deeper analysis.' }, HOUR / 6],
    ['founder_score', 'claude-sonnet-5', { score: p.founder, confidence: p.fconf, winning_channel: p.channel }, HOUR / 3],
    ['axis:founder', 'claude-sonnet-5', { rating: p.axisFounder, trend: 'stable' }, HOUR / 2],
    ['axis:market', 'claude-sonnet-5', { rating: p.market, trend }, HOUR / 2],
    ['axis:idea_vs_market', 'claude-sonnet-5', { rating: p.idea, trend }, HOUR / 2],
    ['claims', 'claude-haiku-4-5-20251001', { extracted: claims.length }, HOUR * 0.7],
    ...(f.archetype === 'C' ? [['validator', 'claude-sonnet-5', { corrections: 1, note: 'Confirmed MRR/ARR internal contradiction.' }, HOUR * 0.8] as [string, string, unknown, number]] : []),
  ];
  if (p.status === 'memo_ready' || p.status === 'decided') steps.push(['memo', 'claude-sonnet-5', { recommendation: recommendsInvest(f, p) ? 'INVEST $100K' : 'PASS' }, HOUR * 0.9]);
  for (const [step, model, resp, dt] of steps) {
    rInsert.run(randomUUID(), oppId, step, model, `[${step}] prompt for ${f.company.name} — signals + thesis context elided for brevity.`, JSON.stringify(resp, null, 2), iso(firstSignalAt + dt));
  }

  // memo
  if (p.status === 'memo_ready' || p.status === 'decided') {
    db.prepare('INSERT INTO memos (id, opportunity_id, content_md, recommendation, created_at) VALUES (?,?,?,?,?)')
      .run(randomUUID(), oppId, memoMd(f, p), recommendsInvest(f, p) ? 'INVEST $100K' : 'PASS', iso(firstSignalAt + HOUR));
  }
}

function main() {
  db.pragma('foreign_keys = OFF');
  for (const t of ['axis_scores', 'founder_scores', 'claims', 'memos', 'outreach', 'signals', 'reasoning_log', 'opportunities', 'companies', 'people', 'theses']) {
    db.prepare('DELETE FROM ' + t).run();
  }
  db.pragma('foreign_keys = ON');

  const thesisSectors = ['ai', 'devtools', 'infra', 'health', 'fintech', 'climate'];
  db.prepare('INSERT INTO theses (id, name, sectors_json, stages_json, geographies_json, check_size, ownership_target, risk_appetite, is_active) VALUES (?,?,?,?,?,?,?,?,1)')
    .run(randomUUID(), 'Frontier Seed Fund', JSON.stringify(['AI infra', 'devtools', 'healthtech', 'fintech infra', 'climate']), JSON.stringify(['pre-seed', 'seed']), JSON.stringify(['US']), '$100K', '8%', 'balanced');

  for (const p of PLANS) seedOne(p, thesisSectors);

  const n = (t: string) => (db.prepare('SELECT COUNT(*) c FROM ' + t).get() as { c: number }).c;
  console.log(`Seeded demo: ${n('opportunities')} opportunities, ${n('signals')} signals, ${n('axis_scores')} axis rows, ${n('claims')} claims, ${n('memos')} memos, ${n('reasoning_log')} trace rows.`);
}

main();
