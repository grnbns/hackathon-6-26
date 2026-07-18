## Slide 1: Problem

Over 30 million US workers earn income that varies week to week from gig, freelance, and shift-based work. Every mainstream budgeting tool (Mint, YNAB, bank apps) is built around a fixed biweekly or monthly paycheck, so it can't tell a driver whether a $280 week is dangerously low or normal. This mismatch leads to overdraft fees, missed bill payments, and an inability to build even small savings buffers. I experienced this firsthand for six years driving for two rideshare apps and one delivery platform, and I never found a tool that matched how my income actually behaved.

## Slide 2: Solution

Flowline is a budgeting app that treats income volatility as the default, not an edge case. Users connect their bank account (or manually log income during our prototype phase), and Flowline calculates a rolling 'safe-to-spend' number based on their trailing 8-week earnings pattern rather than a single paycheck. It flags low-income weeks in advance using simple pattern detection on past earnings, and nudges users to build a small buffer during high-income weeks. The current version is intentionally low-tech (a guided onboarding call plus a shared Airtable dashboard) so I can validate the exact logic and messaging before investing in a full app build.

## Slide 3: Market

There are an estimated 31 million US gig and irregular-shift workers as of 2024, including rideshare and delivery drivers, warehouse temps, freelancers, and part-time retail/restaurant staff. Existing personal finance apps largely ignore this segment's core pain point of income unpredictability, treating it as a niche edge case rather than a primary design constraint. If Flowline captures even 1% of this population at a modest $6/month subscription, that represents roughly $22M in annual recurring revenue at scale. Atlanta alone has a large concentration of gig workers due to its size as a logistics and delivery hub, making it a practical initial test market.

## Slide 4: Traction

Over the past 10 weeks I've onboarded 37 users onto a manual prototype (Airtable backend, Google Sheets-based safe-to-spend calculator, weekly check-in via text), recruited entirely from two Atlanta gig worker Facebook groups and a monthly rideshare driver meetup I attend. 21 of those users have checked in for at least 4 of the last 6 weeks, and 9 came from unprompted word-of-mouth referrals rather than my own outreach. This is early and manual by design — the goal has been to validate that the core 'safe-to-spend' framing actually changes behavior before writing production code.

## Slide 5: Team

Danielle Okoye (Founder/CEO) drove for rideshare and delivery apps for six years before completing a part-time full-stack bootcamp at Atlanta Code Collective in early 2024, where her capstone project was the first version of Flowline's safe-to-spend calculator. She is currently the sole full-time team member, handling product, engineering, and user onboarding herself, and is in early conversations with one part-time contract engineer (a former bootcamp classmate) about joining post-funding. There is no existing co-founder or advisory board; this is a solo-founder, first-time startup team.

## Slide 6: Competition

Mint (discontinued) and Credit Karma's budgeting tools assume stable paycheck cycles and don't adjust for volatile income. YNAB is powerful but requires significant manual categorization effort that our target users, often working two jobs, don't have time for. Even.com and DailyPay address income smoothing through employer partnerships and cash advances, but they require employer buy-in and don't serve independent gig workers directly. Flowline's differentiation is that it's built specifically for self-directed gig workers with no employer partnership required, and its core logic starts from volatility rather than treating it as an add-on feature.

## Slide 7: Business Model

Flowline will operate on a freemium subscription model: free access to basic safe-to-spend tracking, with a $6.99/month premium tier unlocking automated bank-linked tracking, savings buffer automation, and bill-timing alerts. During the manual prototype phase, all 37 users are unpaid to lower the barrier to honest feedback; two have already asked when they can start paying. Longer-term, I see potential for a small percentage-based revenue share on an optional 'save the extra' auto-transfer feature, similar to Acorns-style round-ups, though this is not part of the near-term plan.

## Slide 8: Roadmap

Next 3 months: use pre-seed funding to bring on a part-time contract engineer and rebuild the manual prototype as a real iOS/Android app with bank-linked income tracking (via Plaid). Months 4-6: migrate all 37 existing prototype users onto the real app and expand outreach to 5 additional Atlanta-area gig worker Facebook groups and two driver meetups, targeting 500 total users. Months 7-12: introduce the paid premium tier, reach 100 paying subscribers, and begin exploring expansion to one additional Southeast metro (likely Charlotte or Nashville) based on where our existing users' referral networks are concentrated.

## Slide 9: Ask

Raising $150,000 in pre-seed funding to cover 12 months of runway, split between a modest founder salary, a part-time contract engineer for 6 months to build the production app, and Plaid/infrastructure costs. This is enough to take Flowline from a manual 37-user prototype to a real app with 500 users and initial paid conversion data. I'm looking for investors who have patience for a consumer fintech product built slowly and specifically around a community I know deeply, rather than one optimized for rapid, generic growth.

## Slide 10: Appendix

Prototype methodology: users log income and expenses via a shared Google Form; Danielle manually calculates each user's trailing 8-week average and sends a weekly safe-to-spend text message via Twilio. Early qualitative feedback (collected via short voice-memo interviews with 14 users) consistently cites 'finally someone gets that my income isn't the same every week' as the top reason for continued use. No formal financial projections beyond the roadmap are included at this stage given the very early nature of the product; detailed unit economics will be shared once bank-linked data replaces manual self-reporting.
