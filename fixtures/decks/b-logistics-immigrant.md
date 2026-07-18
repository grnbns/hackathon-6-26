## Slide 1: Problem

Small and mid-size delivery fleets rely on drivers with prepaid phones and limited data to report delivery exceptions -- locked gates, wrong addresses, refused packages, unsafe stops. Official delivery apps require logins, data connectivity, and multiple taps, so drivers often skip logging the issue and just call dispatch instead. Calls get missed, details get lost, and dispatchers re-route trucks based on incomplete information. At the warehouse I worked in, we estimated roughly 1 in 6 driver calls about a delivery problem never made it into the tracking system at all.

## Slide 2: Solution

Reporta lets a driver report an exception by texting a short keyword (e.g. 'GATE', 'REFUSE', 'WRONG') to a dedicated number, no app, login, or data plan required. The message is instantly logged with timestamp and stop ID into a dispatcher-facing dashboard, and dispatch can text back a simple instruction. Today the pilot version routes through Twilio into a shared Google Sheet that dispatchers watch live; we are replacing that with a proper backend and dashboard next.

## Slide 3: Market

There are roughly 30,000 small and mid-size courier and last-mile contractor fleets in the US (under 200 drivers each) that serve as subcontractors to larger carriers, e-commerce companies, and regional distributors. These fleets are underserved by enterprise logistics software built for large carriers with company-issued smartphones. If Reporta reaches even 5% of these fleets at an average of 40 drivers each and $5/driver/month, that's a roughly $36M annual market in the US alone, before considering similar fleets in Latin America facing the same connectivity constraints.

## Slide 4: Traction

We are three weeks into a manual pilot with a 20-driver Houston courier contractor that delivers for a regional grocery chain. In that window, drivers have sent 210 exception texts, and dispatchers report that resolution time on flagged stops dropped because they see the issue in real time instead of after a callback. A second, 15-driver courier company has verbally agreed to start a pilot next month after hearing about it from the first company's dispatcher. No revenue yet -- we've kept the pilot free while validating the workflow.

## Slide 5: Team

Marisol Pineda (founder) spent two years as a logistics/dispatch-support associate at a Houston fulfillment warehouse, handling driver exception calls directly and building the current MVP herself using Twilio and Google Sheets. She has no cofounder and no engineering background yet -- the immediate priority with this raise is hiring a part-time contract engineer to rebuild the backend properly. An informal advisor, a former dispatch manager from her old warehouse, reviews product decisions but is not a formal team member.

## Slide 6: Competition

Enterprise platforms like Onfleet, Bringg, and Routific offer rich delivery-management apps but assume drivers have modern smartphones, data plans, and time to navigate a full app -- a poor fit for many small fleets running on tight margins and older devices. Some fleets use WhatsApp groups or plain phone calls as a workaround, which is unstructured and gets lost. Reporta's differentiation is deliberately narrow: SMS-only, keyword-based, works on any phone with any signal, and integrates into a dispatcher's existing workflow rather than replacing it.

## Slide 7: Business Model

Simple per-driver monthly SaaS pricing, targeted at $5/driver/month billed to the fleet operator or contracted courier company, not the individual driver. At 40 drivers per fleet, that's $200/month per customer; our goal is 25 paying fleet customers within 18 months, roughly $5,000 MRR, growing as we add dispatcher-side reporting and analytics as an upsell tier.

## Slide 8: Roadmap

Next 3 months: replace the Google Sheet backend with a proper database and a simple dispatcher web dashboard, and formalize the pilot with the first two Houston fleets. Months 4-9: hire a part-time contract engineer, add basic analytics on exception types and resolution time, and expand to 5 total Houston-area fleets. Months 10-18: begin outreach to courier fleets in Dallas and San Antonio, and explore a lightweight integration with common dispatch software used by these smaller fleets.

## Slide 9: Ask

Raising $150,000 in pre-seed funding to cover 12-18 months of runway: primarily a part-time contract engineer, basic cloud infrastructure, and modest founder living expenses so I can work on this full time instead of part time. This funds us through rebuilding the backend, formalizing the two current pilots, and reaching roughly 5-8 paying Houston-area fleet customers.

## Slide 10: Appendix

Pilot detail: Fleet A (20 drivers, grocery last-mile subcontractor) has been live 3 weeks with 210 exception texts logged and zero missed-report incidents since switching from phone calls. Current cost structure: Twilio SMS fees run about $0.03/message, meaning the pilot is costing under $15/month to operate. Reference available on request from the Fleet A dispatch manager (contact withheld pending pilot company's approval to share).
