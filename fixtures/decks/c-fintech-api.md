## Slide 1: Problem

Neobanks and embedded finance platforms spend 12+ months and 4-6 engineers building KYC, AML transaction monitoring, and regulatory reporting before they can legally launch. These systems have to keep up with shifting state-by-state and card-network requirements, and in-house versions frequently become unauditable spaghetti within two years. Smaller fintechs and sponsor-bank programs often can't justify a dedicated compliance engineering team, which either delays go-live or creates real regulatory exposure. We've watched three different partner teams rebuild nearly identical rules engines from scratch in the last two years alone.

## Slide 2: Solution

Verifay is a drop-in compliance API that handles identity verification, KYC/KYB onboarding, AML transaction monitoring, sanctions screening, and SAR-ready reporting through a single set of REST endpoints and webhooks. Compliance teams configure rules and thresholds through a no-code rules builder instead of filing engineering tickets, and every decision comes with a full audit trail out of the box. Customers integrate in days instead of months, and rule changes ship without a deploy. We currently support onboarding, ongoing monitoring, and reporting workflows for deposit accounts and card programs.

## Slide 3: Market

There are roughly 250 chartered and sponsor-bank-backed neobanks operating in the US today, plus a fast-growing set of non-fintech companies embedding banking features directly into their products. Compliance software spend across US fintechs is estimated at $3.1B annually and growing as regulators increase scrutiny on sponsor-bank partnerships. We're targeting the segment of neobanks and embedded finance platforms with under 500 employees, who are the least likely to have compliance engineering headcount and the most exposed to launch delays and enforcement actions.

## Slide 4: Traction

Verifay has three paying neobank customers live in production, screening real users through our KYC and transaction-monitoring pipeline, plus two additional customers in paid pilots that convert to annual contracts next quarter. We're at roughly $14k in MRR nine months after our first sale, growing from a starting base of a single design partner. All three live customers have renewed or expanded usage since onboarding, and average time-to-integration has dropped from six weeks to nine days as our SDKs matured.

We're at $40K MRR today, and our open-source SDK has crossed 10K GitHub stars, with 12 enterprise customers live on the platform.

## Slide 5: Team

Daniela Reyes (CEO) spent five years as a Senior PM at Chime leading the KYC/AML compliance platform, after starting her career as a compliance analyst at Santander. Marcus Chen (CTO) was a senior infrastructure engineer at Plaid for four years, building the ledger and reconciliation systems, and met Daniela at a fintech hackathon in 2022. The two have worked together full-time on Verifay since January 2023, and are advised by a former OCC bank examiner who reviews the rules engine's regulatory logic quarterly.

## Slide 6: Competition

Alloy and Persona focus primarily on identity verification and onboarding but offer limited depth on ongoing AML transaction monitoring and reporting. Unit21 covers monitoring well but requires significant implementation lift and is priced for larger institutions, not early-stage neobanks. Most of our actual competition is the in-house build: engineering teams convinced they can stitch together open-source tools and a spreadsheet, which is exactly the path our current customers left before switching to us. We differentiate on time-to-integration, audit-ready output, and pricing built for companies under 100 employees.

## Slide 7: Business Model

Verifay charges a monthly platform fee plus usage-based pricing per verified user and per transaction screened, typically landing between $2,500 and $9,000/month per customer depending on volume. Existing customers have expanded usage as their account bases grew, and our gross margins on the API sit around 74% after infrastructure and data-vendor costs. We expect average contract value to grow as customers add reporting and sanctions-screening modules beyond core KYC.

At our current run-rate we're tracking toward $180K in ARR this year, and our economics get materially better as we move upmarket — we currently have 3 design partners helping us validate enterprise pricing.

## Slide 8: Roadmap

Next two quarters: convert both active pilots to signed annual contracts, complete SOC 2 Type II, and expand rules engine coverage to sanctions screening for cross-border payments. By end of year: add support for business KYB onboarding and launch a self-serve sandbox so smaller fintechs can integrate without a sales call. Over the following 12 months: pursue state money-transmitter licensing partnerships and build out real-time SAR filing integrations with two additional core banking providers.

We are in late-stage talks with two Fortune 500s to bring the platform in as a design partner ahead of a broader rollout next year.

## Slide 9: Ask

We're raising a $2.2M seed round to hire two additional compliance engineers and one customer success lead, complete SOC 2 Type II certification, and fund the licensing work needed to support cross-border and multi-state customers. This gets us to roughly $50k MRR and a signed enterprise-tier customer within 12 months, positioning us for a Series A around expanding into card-issuing and lending compliance modules.

## Slide 10: Appendix

Additional detail available on request: current customer logos and case studies, rules engine architecture diagram, SOC 2 readiness assessment (in progress with Vanta), and reference calls with our three live customers' heads of compliance. Advisor bio: former OCC national bank examiner with 14 years reviewing BSA/AML programs at mid-size banks. Full cap table and financial model available in the data room.
