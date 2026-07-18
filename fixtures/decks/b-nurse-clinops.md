## Slide 1: Problem

Shift handoff in hospital units still runs on whiteboards, sticky notes, and rushed verbal report, despite every unit having an expensive EHR. Critical context routinely gets lost between shifts: pending labs, family concerns, code status conversations, subtle changes in patient trajectory. Charge nurses lose the first 30-45 minutes of every shift reconstructing what happened rather than caring for patients. I spent nine years as an ICU nurse living this exact problem and building my own paper workarounds just to keep patients safe. Hospitals have not solved this because EHR vendors optimize for billing and compliance documentation, not the 5-minute conversation that actually transfers care.

## Slide 2: Solution

ShiftLoop is a structured handoff tool built specifically around how nurses actually talk to each other at shift change, not how administrators want it documented. It runs today on Airtable and Softr — deliberately simple, no native app yet — so nurses fill in a templated handoff form (patient status, pending tasks, watch-items, family notes) that auto-generates a printable and mobile-viewable report for the incoming shift. It sits alongside the EHR rather than replacing it, which has made it much easier to pilot without IT approval cycles. The current version is intentionally unglamorous: our goal was to prove nurses will actually use it before spending money on engineering.

## Slide 3: Market

There are roughly 6,100 hospitals in the US with over 900,000 staffed beds, and virtually every inpatient unit does shift handoff at least twice daily. Poor handoffs are cited by The Joint Commission as a leading contributor to preventable adverse events, and hospitals are increasingly required to show structured handoff processes for accreditation. We're targeting mid-size community hospitals and health systems (100-400 beds) first, where unit-level operational tools are underfunded compared to large academic centers, and budget cycles are shorter and more accessible to a small vendor. Even a conservative wedge of 1,500 hospitals at $15,000-$30,000/year per facility represents a meaningful multi-year market, though we are early enough that our numbers are directional, not modeled from signed contracts.

## Slide 4: Traction

ShiftLoop has been piloting, unpaid, for four months on two units (18 nurses total) at a 220-bed community hospital in the Cleveland area, where I previously worked. Nurse managers report handoff time dropping from an estimated 35-40 minutes to roughly 15-20 minutes per shift change, based on their own informal tracking, not a controlled study. We have a signed (non-binding) letter of intent from a second hospital system to pilot on one med-surg unit once we can offer HIPAA-compliant hosting instead of the current Airtable setup. There is no revenue yet. This is early, honest traction: real nurses using a real workaround-built tool daily, not a scaled or monetized product.

## Slide 5: Team

Maribel Ocasio (Founder/CEO) — nine years as an ICU and charge nurse in Cleveland, BSN from Kent State, self-taught no-code builder (Airtable, Softr, Zapier) who built and ran the current MVP herself. No engineering background, which is exactly why the first hire post-raise will be a contract software engineer with healthtech experience. Currently a team of one; actively recruiting a technical co-founder or early engineering hire, and leaning on two advisors: a former hospital CNO (informal, unpaid) and a nurse-informaticist contact who reviews workflow decisions.

## Slide 6: Competition

Large EHR vendors (Epic, Cerner/Oracle Health) offer handoff modules, but in practice these are rarely adopted at the unit level because they're heavy, require IT rollout, and weren't designed around actual nurse-to-nurse conversation flow — most units I worked in didn't use them and reverted to whiteboards. Dedicated clinical communication platforms like Vocera and TigerConnect focus on messaging and paging rather than structured shift handoff content. Our differentiation is narrow and deliberate: we do one workflow (shift handoff) extremely well, we were designed by someone who has done that workflow thousands of times, and we can get a unit live in days rather than months because we don't require EHR integration to start.

## Slide 7: Business Model

We plan to charge per-unit SaaS licensing to hospitals, estimated at $1,200-$2,500/month per unit depending on bed count, sold initially to nursing operations or quality/safety departments rather than IT. Our current pilots are unpaid to remove adoption friction while we validate workflow fit; the second hospital's LOI includes a stated intent to move to a paid pilot once HIPAA-compliant hosting is live. Long-term, we see upsell potential in aggregated handoff-quality analytics for nurse managers, though that is a future roadmap item, not something we're pricing or selling today.

## Slide 8: Roadmap

Next 3 months: migrate off Airtable/Softr to a lightweight HIPAA-compliant hosted app with contract engineering help, and convert the second hospital's LOI into an active pilot. Months 4-9: formalize pricing and convert at least one pilot unit into a paid customer, while expanding to 2-3 additional units within our existing pilot hospital. Months 10-14: hire a part-time clinical implementation lead to support onboarding as we add hospitals beyond Cleveland, targeting 6-8 paying units by the end of the funded period. This is a deliberately conservative roadmap; our priority is proving retained, paid usage before pursuing broader geographic expansion.

## Slide 9: Ask

We're raising $350,000 pre-seed to fund 14 months of runway: a contract/part-time engineer to rebuild the MVP on compliant infrastructure, a part-time clinical operations hire to support hospital onboarding, and basic legal/compliance costs (BAAs, HIPAA hosting review). The goal of this round is narrow and specific: convert our current unpaid pilots and LOI into 3-4 paying hospital units and establish a repeatable, honest sales motion into nursing operations departments.

## Slide 10: Appendix

Current MVP stack: Airtable (data layer), Softr (nurse-facing front end), Zapier (shift-change notifications), all running on a business-tier plan with a signed BAA in place with Airtable for pilot data. Pilot hospital: 220-bed community hospital, Cleveland metro area, 2 units, 18 nurses, 4 months of usage, informal time-tracking self-reported by unit charge nurses (not independently audited). LOI hospital: undisclosed pending final legal review, one med-surg unit, contingent on HIPAA-compliant hosting availability. Founder is available for reference calls with both pilot-site nurse managers upon request.
