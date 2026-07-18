## Slide 1: Problem

Embedded finance companies move money across banking partners, card processors, and internal wallets, but the reconciliation layer that keeps these systems in sync is almost always custom-built and fragile. Finance and eng teams spend 15-25% of engineering time on reconciliation tooling instead of core product. When reconciliation breaks, it's discovered days later during monthly close, creating audit risk and regulator scrutiny. We've spoken to 60+ fintech engineering leads; every one of them has a reconciliation horror story involving a multi-day balance mismatch.

## Slide 2: Solution

Cadence Ledger is a hosted reconciliation and ledger-of-record API that ingests transaction data from banking partners, processors, and internal systems, then continuously matches and flags discrepancies in near real-time. It builds directly on the matching engine architecture from ledgerkit, our open-source library with 4,200 GitHub stars and adoption across 150+ companies. Customers integrate via API or SDK in under two weeks instead of building this in-house over 6+ months.

## Slide 3: Market

The embedded finance market is projected to process over $7T in transaction volume by 2027, spanning BNPL, card issuing, marketplace payouts, and neobank wallets. Every one of these platforms needs ledger and reconciliation infrastructure, currently addressed by either in-house builds or legacy vendors like SS&C and Broadridge that were not designed for API-first fintechs. We estimate a $2.8B addressable market for reconciliation-as-a-service among the ~3,000 US fintechs currently moving money at scale.

## Slide 4: Traction

We have 6 paying design partners across card issuing and BNPL, generating $22K in MRR, up from $6K three months ago. Our open-source library ledgerkit has 4,200 stars, 90 contributors, and is in production at 150+ companies, which has become our primary inbound channel with 40 companies on a signup waitlist. Two design partners have signed LOIs to convert to annual contracts pending SOC 2 completion, expected next quarter.

## Slide 5: Team

Ravi Chandran (CEO) spent 6 years as a quant engineer at Halcyon Point Capital building trade settlement systems, and created ledgerkit. Priya Anand (CTO) previously led the payments infrastructure team at Vertex Pay, an issuer-processor platform, and has built ledger systems handling over $1B in monthly volume. Devon Marsh (Head of Compliance) spent 8 years in BSA/AML and financial controls at a regional bank and advises on our audit trail and regulatory design.

## Slide 6: Competition

Legacy reconciliation vendors (SS&C, Broadridge, ReconArt) serve large financial institutions with long implementation cycles measured in quarters and pricing that assumes seven-figure budgets, making them a poor fit for mid-sized fintechs. In-house builds are the default status quo but consume significant engineering time and rarely handle edge cases well. Our advantage is a developer-first API, a matching engine already proven in open-source production use, and pricing that scales with transaction volume rather than flat enterprise licensing.

## Slide 7: Business Model

Cadence Ledger charges a monthly platform fee plus usage-based pricing per reconciled transaction, tiered by volume. Current design partner contracts average $3,500/month with expected growth to $8-12K/month as they scale transaction volume. We also plan a compliance add-on (audit trail exports, SOC 2 evidence packages) as a higher-margin upsell once core reconciliation is embedded.

## Slide 8: Roadmap

Q1: complete SOC 2 Type II audit and convert current LOIs to signed annual contracts. Q2: launch multi-currency reconciliation support and expand integrations to 3 additional core banking partners. Q3: release a compliance reporting module for exam-ready audit trails. Q4: target 30 paying customers and $150K MRR.

## Slide 9: Ask

We are raising a $3.5M seed round to grow the engineering team from 3 to 9 people, complete SOC 2 Type II certification, and convert our design partner and waitlist pipeline into paying customers over the next 12 months. This funds approximately 18 months of runway to reach $150K MRR.

## Slide 10: Appendix

Additional detail available on request: ledgerkit GitHub metrics and contributor breakdown, design partner reference list, SOC 2 audit timeline with named auditor, and detailed unit economics per transaction tier. Cap table and prior angel note terms ($400K raised in 2022 at a $6M cap) available in data room.
