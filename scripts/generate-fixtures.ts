import { config } from 'dotenv';
config({ path: '.env.local' });

import fs from 'node:fs';
import path from 'node:path';
import { llm } from '@/lib/llm';

// §4b: 30 founder profiles across five archetypes (6 each). This list is the "fixed random
// seed list" — regenerating with it produces the same cast of founders/companies every time,
// even though prose wording will vary. Output is checked in and hand-tweaked; the demo must
// never depend on regeneration.
type Archetype = 'A' | 'B' | 'C' | 'D' | 'E';

interface FounderSeed {
  slug: string;
  archetype: Archetype;
  brief: string; // what this founder/company is, for the prompt
  sector: string;
  geography: string;
  stage: string;
}

const SLIDE_TITLES = [
  'Problem',
  'Solution',
  'Market',
  'Traction',
  'Team',
  'Competition',
  'Business Model',
  'Roadmap',
  'Ask',
  'Appendix',
] as const;

const SEEDS: FounderSeed[] = [
  // A. Strong-footprint founder (rich GitHub-style history, prior exit, consistent claims)
  { slug: 'a-devtools-kernel', archetype: 'A', brief: 'Ex-staff engineer at a major cloud provider, prior small acquihire exit, now building a Postgres-compatible distributed query engine for devtools teams.', sector: 'devtools/infra', geography: 'San Francisco, US', stage: 'seed' },
  { slug: 'a-fintech-ledger', archetype: 'A', brief: 'Former quant engineer at a trading firm, shipped an open-source ledger reconciliation library with real adoption, building fintech infra for embedded finance.', sector: 'fintech infra', geography: 'New York, US', stage: 'seed' },
  { slug: 'a-climate-grid', archetype: 'A', brief: 'PhD in electrical engineering, published grid-optimization papers, prior startup sold to a utility, now building software for distributed energy resource management.', sector: 'climate tech', geography: 'Boston, US', stage: 'seed' },
  { slug: 'a-health-ops', archetype: 'A', brief: 'Former engineering lead at a health-tech unicorn, built and open-sourced a HIPAA-compliant data pipeline toolkit, now building clinical operations automation.', sector: 'healthtech', geography: 'Austin, US', stage: 'seed' },
  { slug: 'a-cyber-detect', archetype: 'A', brief: 'Ex-security researcher with well-known CVEs and conference talks, maintains a popular open-source detection-rules repo, building threat-detection infra for cloud-native stacks.', sector: 'cybersecurity', geography: 'London, UK', stage: 'seed' },
  { slug: 'a-robotics-nav', archetype: 'A', brief: 'Former robotics engineer at an autonomous vehicle company, core contributor to a widely-used SLAM library, building navigation software for warehouse robots.', sector: 'robotics', geography: 'Pittsburgh, US', stage: 'seed' },

  // B. Cold-start founder: student/first-timer, NO GitHub, NO funding history, NO network
  { slug: 'b-nurse-clinops', archetype: 'B', brief: 'Ex-ICU nurse with zero coding background, first-time founder, building a scrappy no-code clinical-ops scheduling tool after living the shift-handoff chaos firsthand.', sector: 'healthtech', geography: 'Cleveland, US', stage: 'pre-seed' },
  { slug: 'b-teacher-edtech', archetype: 'B', brief: 'Former middle-school teacher, first-time founder with no technical co-founder yet, building a lightweight IEP-tracking tool for special-education teachers based on years in the classroom.', sector: 'edtech', geography: 'Columbus, US', stage: 'pre-seed' },
  { slug: 'b-logistics-immigrant', archetype: 'B', brief: 'Recent immigrant who worked in warehouse logistics, first-time founder, no network in tech, building a simple SMS-based tool for last-mile drivers to report delivery exceptions.', sector: 'logistics', geography: 'Houston, US', stage: 'pre-seed' },
  { slug: 'b-bootcamp-consumer', archetype: 'B', brief: 'Recent coding bootcamp graduate, no prior professional network, building a scrappy budgeting app for gig workers based on their own income volatility.', sector: 'consumer fintech', geography: 'Atlanta, US', stage: 'pre-seed' },
  { slug: 'b-retail-inventory', archetype: 'B', brief: 'Former retail store manager, first-time founder with no GitHub or technical background, building a low-cost inventory-counting tool for independent shop owners.', sector: 'retail tech', geography: 'Phoenix, US', stage: 'pre-seed' },
  { slug: 'b-msw-mentalhealth', archetype: 'B', brief: 'Current Master of Social Work student, first-time founder, building a lightweight peer-support check-in tool for community mental-health clinics based on fieldwork experience.', sector: 'mental health', geography: 'Minneapolis, US', stage: 'pre-seed' },

  // C. Overclaimer: decent founder, deck contains seeded contradictions
  { slug: 'c-ai-agentops', archetype: 'C', brief: 'Solid second-time founder with a small real GitHub following, building an AI agent-monitoring platform; ambitious and prone to rounding numbers up in the deck.', sector: 'AI infra', geography: 'San Francisco, US', stage: 'seed' },
  { slug: 'c-martech-signals', archetype: 'C', brief: 'Former growth marketer turned founder, building an intent-signals platform for B2B marketing teams; decent traction but the deck overstates it.', sector: 'martech', geography: 'Chicago, US', stage: 'seed' },
  { slug: 'c-fintech-api', archetype: 'C', brief: 'Ex-fintech PM, building a compliance API for neobanks; real early customers but the deck rounds figures generously.', sector: 'fintech infra', geography: 'Miami, US', stage: 'seed' },
  { slug: 'c-devtools-analytics', archetype: 'C', brief: 'Former data engineer, building a query-performance analytics tool for developers; modest genuine open-source traction inflated in the pitch.', sector: 'devtools', geography: 'Seattle, US', stage: 'seed' },
  { slug: 'c-supplychain-saas', archetype: 'C', brief: 'Operations background, building supply-chain visibility SaaS for mid-market manufacturers; a few real design partners described more grandly than they are.', sector: 'supply chain', geography: 'Denver, US', stage: 'seed' },
  { slug: 'c-hrtech-screening', archetype: 'C', brief: 'Former recruiter, building an AI-assisted candidate screening tool; genuine early usage but the deck inflates the customer count.', sector: 'HR tech', geography: 'Dallas, US', stage: 'seed' },

  // D. Off-thesis founder (wrong sector/geo/stage for an AI-infra-focused, US/EU, seed-stage fund)
  { slug: 'd-social-consumer', archetype: 'D', brief: 'Building a general-purpose consumer social photo-sharing app with no AI angle, competing directly with entrenched incumbents.', sector: 'consumer social', geography: 'Los Angeles, US', stage: 'seed' },
  { slug: 'd-growth-stage-saas', archetype: 'D', brief: 'Running an already-profitable Series C SaaS company raising a late growth round, well past the fund\'s seed-stage check size.', sector: 'vertical SaaS', geography: 'San Francisco, US', stage: 'growth' },
  { slug: 'd-franchise-retail', archetype: 'D', brief: 'Building a brick-and-mortar coffee shop franchise concept with no software component.', sector: 'retail/franchise', geography: 'Tulsa, US', stage: 'seed' },
  { slug: 'd-web3-token', archetype: 'D', brief: 'Building a speculative web3 token-incentive protocol with no working product, outside the fund\'s software-infra thesis.', sector: 'web3', geography: 'Singapore', stage: 'pre-seed' },
  { slug: 'd-intl-geo-mismatch', archetype: 'D', brief: 'Building a strong local-language logistics marketplace focused exclusively on a market far outside the fund\'s US/EU geography focus, with no expansion plan.', sector: 'logistics marketplace', geography: 'Jakarta, Indonesia', stage: 'seed' },
  { slug: 'd-capital-heavy-biotech', archetype: 'D', brief: 'Building a capital-intensive wet-lab biotech therapeutics program requiring tens of millions before any revenue, outside the fund\'s software check size.', sector: 'biotech', geography: 'San Diego, US', stage: 'seed' },

  // E. Weak/non-viable idea
  { slug: 'e-me-too-todo', archetype: 'E', brief: 'Building yet another generic to-do list app with no differentiation from a dozen entrenched free incumbents, vague go-to-market.', sector: 'productivity', geography: 'Remote, US', stage: 'pre-seed' },
  { slug: 'e-unclear-monetization', archetype: 'E', brief: 'Building a social discovery app for restaurants with no clear monetization plan and no articulated wedge beyond "we will figure it out".', sector: 'consumer', geography: 'Remote, US', stage: 'pre-seed' },
  { slug: 'e-no-real-problem', archetype: 'E', brief: 'Building a mood-tracking app for houseplants; the underlying problem is not something anyone has expressed willingness to pay for.', sector: 'consumer hardware', geography: 'Remote, US', stage: 'pre-seed' },
  { slug: 'e-feature-not-company', archetype: 'E', brief: 'Building a single-feature Slack emoji-reaction analytics widget that is easily replicated by Slack itself, no moat.', sector: 'productivity', geography: 'Remote, US', stage: 'pre-seed' },
  { slug: 'e-oversaturated-nodiff', archetype: 'E', brief: 'Building an undifferentiated AI resume-writing tool in an oversaturated category with no distinct wedge or proprietary data.', sector: 'consumer AI', geography: 'Remote, US', stage: 'pre-seed' },
  { slug: 'e-no-market-evidence', archetype: 'E', brief: 'Building a niche tool for a hobbyist community too small to be a venture-scale market, with no evidence anyone outside the founder\'s friend group wants it.', sector: 'consumer', geography: 'Remote, US', stage: 'pre-seed' },
];

const ARCHETYPE_INSTRUCTIONS: Record<Archetype, string> = {
  A:
    'This founder has a rich track record: real prior shipped work, a prior exit or notable ' +
    'role, and a consistent, credible deck. handles.github must be a plausible username and ' +
    'github_profile must be populated with realistic public_repos, followers, and one ' +
    'top_repo {name, stars, description} with a healthy star count (500-8000). Claims in the ' +
    'deck must NOT contradict each other or the github_profile.',
  B:
    'This is a COLD-START founder: a student or first-time founder with NO GitHub, NO funding ' +
    'history, and NO professional network. handles.github, handles.twitter, handles.linkedin ' +
    'MUST all be null and github_profile MUST be null. Compensate with a strong ' +
    'application-native signal: a lucid, specific problem articulation grounded in lived ' +
    'experience, a concrete scrappy MVP description (even if manual/no-code), and clear ' +
    'founder-market fit from their background. The deck should read as sincere and grounded, ' +
    'not hype-driven, with modest/early traction described honestly.',
  C:
    'This founder is a decent, real operator with genuine (if modest) traction — but writes an ' +
    'ambitious deck that rounds numbers up. handles.github must be set and github_profile must ' +
    'be populated with a top_repo whose "stars" field is set to EXACTLY 200 (this exact number ' +
    'matters, do not change it). Write the deck normally for now; a later step will inject ' +
    'specific overclaimed figures into slides 4, 7, and 8, so just make the founder and ' +
    'company otherwise realistic and credible.',
  D:
    'This founder and company are entirely legitimate and can be well-run, but are a poor fit ' +
    'for an AI-infra-focused, US/EU, seed-stage software fund because of sector, geography, or ' +
    'stage mismatch (as described in the brief). Do not make the pitch itself weak — make it ' +
    'competent but clearly off-thesis.',
  E:
    'This founder has a weak or non-viable idea: vague problem, no real evidence of demand, no ' +
    'differentiation or moat, and thin-to-nonexistent traction. The deck should read as earnest ' +
    'but unconvincing, not a joke — a fast screen should be able to reject it on substance.',
};

const SCHEMA_DESCRIPTION = `{
  "name": string,
  "bio": string (2-3 sentences, first person voice not required),
  "location": string,
  "background": string (career/education history, 2-4 sentences),
  "handles": { "github": string|null, "twitter": string|null, "linkedin": string|null, "email": string },
  "github_profile": null | {
    "login": string,
    "public_repos": integer,
    "followers": integer,
    "bio": string,
    "top_repo": { "name": string, "stars": integer, "description": string }
  },
  "application_answers": {
    "problem": string (2-4 sentences),
    "why_you": string (why this founder specifically, 2-3 sentences),
    "traction_summary": string (1-2 sentences),
    "ask": string (what they're raising and why, 1-2 sentences)
  },
  "company": {
    "name": string,
    "one_liner": string,
    "sector": string,
    "geography": string,
    "stage": string,
    "url": string (plausible fake url, e.g. https://companyname.com)
  },
  "deck": [
    { "slide_number": 1, "title": "Problem", "content": string (3-6 sentences of slide body text) },
    { "slide_number": 2, "title": "Solution", "content": string },
    { "slide_number": 3, "title": "Market", "content": string },
    { "slide_number": 4, "title": "Traction", "content": string },
    { "slide_number": 5, "title": "Team", "content": string },
    { "slide_number": 6, "title": "Competition", "content": string },
    { "slide_number": 7, "title": "Business Model", "content": string },
    { "slide_number": 8, "title": "Roadmap", "content": string },
    { "slide_number": 9, "title": "Ask", "content": string },
    { "slide_number": 10, "title": "Appendix", "content": string }
  ]
}`;

interface GeneratedFounder {
  name: string;
  bio: string;
  location: string;
  background: string;
  handles: { github: string | null; twitter: string | null; linkedin: string | null; email: string };
  github_profile: null | {
    login: string;
    public_repos: number;
    followers: number;
    bio: string;
    top_repo: { name: string; stars: number; description: string };
  };
  application_answers: { problem: string; why_you: string; traction_summary: string; ask: string };
  company: { name: string; one_liner: string; sector: string; geography: string; stage: string; url: string };
  deck: { slide_number: number; title: string; content: string }[];
}

async function generateOne(seed: FounderSeed): Promise<GeneratedFounder> {
  const prompt = `Generate one synthetic (fictional) startup founder fixture for a VC evaluation
demo. This is clearly-labeled synthetic test data, not a real person or company.

Archetype: ${seed.archetype}
Brief: ${seed.brief}
Sector: ${seed.sector}
Geography: ${seed.geography}
Stage: ${seed.stage}

Archetype-specific requirements:
${ARCHETYPE_INSTRUCTIONS[seed.archetype]}

The deck MUST have exactly 10 slides in exactly this order with these exact titles:
${SLIDE_TITLES.map((t, i) => `${i + 1}. ${t}`).join('\n')}

Return realistic, specific, varied content — avoid generic filler. Numbers should be internally
consistent unless the archetype instructions above say otherwise.`;

  const result = await llm<GeneratedFounder>({
    model: 'sonnet',
    prompt,
    schemaDescription: SCHEMA_DESCRIPTION,
    step: 'generate_fixture',
    maxTokens: 8192,
  });

  if (!Array.isArray(result.deck) || result.deck.length !== 10) {
    throw new Error(`${seed.slug}: expected 10 deck slides, got ${result.deck?.length}`);
  }
  for (let i = 0; i < 10; i++) {
    if (result.deck[i].title !== SLIDE_TITLES[i]) {
      throw new Error(`${seed.slug}: slide ${i + 1} title mismatch: "${result.deck[i].title}" != "${SLIDE_TITLES[i]}"`);
    }
  }
  return result;
}

// §4b seeded contradictions for archetype C, injected deterministically so the demo does not
// depend on the LLM reliably reproducing exact figures across regenerations.
interface Contradiction {
  type: 'internal' | 'cross_source' | 'unverifiable';
  description: string;
  slide_numbers: number[];
}

// Pure metadata for the contradiction key — identical regardless of founder, so it can be
// reconstructed on a resumed run without re-touching already-written deck content.
function contradictionMetadata(): Contradiction[] {
  return [
    {
      type: 'internal',
      description:
        '$40K MRR on Traction implies ~$480K ARR run-rate, but Business Model claims $180K ARR — ' +
        'and separately, "12 enterprise customers" on Traction contradicts "3 design partners" on Business Model.',
      slide_numbers: [4, 7],
    },
    {
      type: 'cross_source',
      description:
        'Traction slide claims "10K GitHub stars" but the founder\'s actual GitHub signal shows the top repo at 200 stars.',
      slide_numbers: [4],
    },
    {
      type: 'unverifiable',
      description:
        '"In late-stage talks with two Fortune 500s" on the Roadmap slide cannot be corroborated by any evidence in Memory — must land as unverifiable, not verified.',
      slide_numbers: [8],
    },
  ];
}

// Mutates deck content + github_profile in place with the seeded contradictions (§4b).
function injectContradictions(f: GeneratedFounder): void {
  const traction = f.deck.find((s) => s.title === 'Traction')!;
  const businessModel = f.deck.find((s) => s.title === 'Business Model')!;
  const roadmap = f.deck.find((s) => s.title === 'Roadmap')!;

  // Ensure the cross-source counter-evidence value is fixed and known.
  if (f.github_profile) {
    f.github_profile.top_repo.stars = 200;
  }

  traction.content =
    `${traction.content}\n\nWe're at $40K MRR today, and our open-source SDK has crossed ` +
    `10K GitHub stars, with 12 enterprise customers live on the platform.`;

  businessModel.content =
    `${businessModel.content}\n\nAt our current run-rate we're tracking toward $180K in ARR ` +
    `this year, and our economics get materially better as we move upmarket — we currently ` +
    `have 3 design partners helping us validate enterprise pricing.`;

  roadmap.content =
    `${roadmap.content}\n\nWe are in late-stage talks with two Fortune 500s to bring the ` +
    `platform in as a design partner ahead of a broader rollout next year.`;
}

function renderDeckMarkdown(f: GeneratedFounder): string {
  return f.deck
    .map((s) => `## Slide ${s.slide_number}: ${s.title}\n\n${s.content.trim()}\n`)
    .join('\n');
}

async function mapWithConcurrency<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

async function main() {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error('ANTHROPIC_API_KEY not set (checked .env.local)');
  }

  const foundersDir = path.join(process.cwd(), 'fixtures', 'founders');
  const decksDir = path.join(process.cwd(), 'fixtures', 'decks');
  fs.mkdirSync(foundersDir, { recursive: true });
  fs.mkdirSync(decksDir, { recursive: true });

  // Resumable: skip founders already written to disk (e.g. from a prior partial run) so a
  // retry after a transient failure doesn't re-spend tokens on ones that already succeeded.
  const pending = SEEDS.filter((seed) => !fs.existsSync(path.join(foundersDir, `${seed.slug}.json`)));
  if (pending.length < SEEDS.length) {
    console.log(`Resuming: ${SEEDS.length - pending.length} already on disk, ${pending.length} remaining.`);
  }

  let done = SEEDS.length - pending.length;
  await mapWithConcurrency(pending, 4, async (seed) => {
    const generated = await generateOne(seed);

    if (seed.archetype === 'C') {
      injectContradictions(generated);
    }

    const founderRecord = {
      slug: seed.slug,
      archetype: seed.archetype,
      ...generated,
    };

    fs.writeFileSync(
      path.join(foundersDir, `${seed.slug}.json`),
      JSON.stringify(founderRecord, null, 2) + '\n'
    );
    fs.writeFileSync(path.join(decksDir, `${seed.slug}.md`), renderDeckMarkdown(generated));

    done++;
    console.log(`[${done}/${SEEDS.length}] ${seed.slug} (${seed.archetype}) done`);
  });

  // Contradiction metadata is pure/static, so it's rebuilt fresh from SEEDS every run —
  // correct whether a founder was freshly generated or already on disk from a prior run.
  const contradictionKey = SEEDS.filter((s) => s.archetype === 'C').map((seed) => ({
    slug: seed.slug,
    archetype: seed.archetype,
    contradictions: contradictionMetadata(),
  }));

  fs.writeFileSync(
    path.join(process.cwd(), 'fixtures', 'contradiction-key.json'),
    JSON.stringify(contradictionKey, null, 2) + '\n'
  );

  console.log(`\nWrote ${SEEDS.length} founders/decks and ${contradictionKey.length} contradiction-key entries.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
