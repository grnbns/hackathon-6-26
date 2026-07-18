## Slide 1: Problem

Interconnection queues for solar and storage now average 2-4 years at major US utilities, largely because utilities lack real-time visibility and control software for distributed energy resources (DERs). Existing SCADA and DMS systems were built for one-way power flow from centralized plants, not for millions of intermittent, bidirectional resources on the edge of the grid. The result: unnecessary curtailment of clean generation, voltage violations on saturated feeders, and utilities forced to say 'no' to new DER interconnections to avoid instability. This is now the primary bottleneck slowing grid decarbonization, not hardware cost or availability.

## Slide 2: Solution

Lattice Grid is a DERMS (Distributed Energy Resource Management System) platform that gives utility grid operators a real-time, feeder-level model of every connected DER and the optimization engine to dispatch them safely. Our core is a convex optimization engine (built on research from our founder's PhD and open-sourced in part as 'gridopt') that solves constrained power flow problems in under 200ms per feeder, enabling automated voltage regulation, curtailment minimization, and flexible capacity aggregation. Utilities plug into existing meter and inverter telemetry via our integration layer, avoiding multi-year hardware upgrade cycles. We sell software, not hardware, and deploy in weeks on top of a utility's existing AMI infrastructure.

## Slide 3: Market

The global DERMS software market is estimated at $2.8B in 2024, growing to over $9B by 2030 as DER penetration crosses 30% of generation capacity in leading states. In the US alone, 3,000+ utilities and co-ops need DER management software, and only a handful (AutoGrid, Enbala/Generac, Itron) currently serve this need, most on legacy architectures acquired a decade ago. Massachusetts, California, and New York have all mandated DER interconnection reform by 2026, creating urgent, budget-backed demand. We're targeting the ~600 investor-owned and municipal utilities in the Northeast and California as our initial addressable market, representing roughly $650M in annual software spend.

## Slide 4: Traction

We are live in production with 3 utility pilots (two municipal utilities in Massachusetts and one investor-owned utility in the Northeast), collectively managing 28,000 enrolled DERs and 62 MW of flexible capacity. This generates $850K in current ARR across pilot and early commercial contracts. We have signed LOIs from 2 additional utilities representing 40,000 more DERs, pending their 2025 capital budget approvals. Our platform has reduced feeder-level curtailment events by 34% and cut manual DER interconnection review time from 6 weeks to 4 days at our largest pilot customer.

## Slide 5: Team

Priya Ramanathan (CEO) holds a PhD in Electrical Engineering from MIT focused on grid optimization, co-founded Voltaic Systems (acquired by Eversource Energy, 2019), and spent two years post-acquisition running grid software operations inside a utility. Daniel Okafor (CTO) previously led firmware and control systems at a residential battery storage company and built real-time control loops for 15,000+ deployed inverters. Sarah Lindqvist (VP Engineering) spent 5 years at Tesla Energy building Autobidder's dispatch infrastructure. The team has shipped grid-facing production software at utility scale before, which is rare in this sector.

## Slide 6: Competition

Incumbents like AutoGrid (part of Uplight), Enbala (owned by Generac), and Itron's DERMS offering dominate today but run on architectures designed 8-10 years ago, before today's DER volumes and bidirectional flow requirements. These vendors are also increasingly bundled hardware-plus-software plays, which slows deployment and raises switching costs. Newer entrants like Camus Energy compete more directly on modern architecture, but we differentiate on our optimization engine's speed (sub-200ms per feeder vs. industry-typical 5-10 second solve times) and our team's direct utility operations experience, which shapes both our product and our sales cycle.

## Slide 7: Business Model

We sell an annual SaaS license priced per enrolled DER (currently $18-24/DER/year depending on tier) plus a fixed platform fee per utility deployment ($150K-$400K/year based on utility size). Average contract value across our current pilots is $280K/year, with a typical sales cycle of 9-14 months given utility procurement processes. Gross margins are currently 71% and improving as we move off custom integration work toward our standardized connector library. We expect net revenue retention above 130% as utilities expand DER enrollment coverage across additional feeders and territories.

## Slide 8: Roadmap

Q1-Q2 2025: convert 2 of 3 pilots to multi-year commercial contracts and close the 2 signed LOIs into paid deployments. Q3 2025: launch wholesale market bidding module, allowing utilities to aggregate and bid flexible DER capacity into ISO-NE and NYISO markets. Q4 2025: expand integration library to cover 3 additional AMI vendors, unlocking California utility market entry. 2026: pursue FERC Order 2222-aligned aggregation certification to enable direct wholesale market participation on behalf of utility customers.

## Slide 9: Ask

We are raising a $6M seed round to fund 24 months of runway. Use of funds: 60% engineering (8 new hires across optimization, integrations, and grid ops reliability), 20% utility-facing sales and customer success, 15% grid operations/reliability infrastructure (24/7 on-call, SOC 2 compliance), 5% working capital. This funds our path to converting current pilots and LOIs into $3.5M+ ARR and positions us for a Series A in early 2027.

## Slide 10: Appendix

Additional detail available on request: full pilot performance data (curtailment reduction, voltage compliance metrics), utility reference contacts, technical architecture whitepaper, and IP summary covering 2 provisional patents filed on real-time constrained dispatch methods. Founder's PhD publications and the open-source 'gridopt' repository (3,400+ GitHub stars, used in academic and utility research settings) are available as technical due diligence references.
