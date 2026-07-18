## Slide 1: Problem

Warehouse AMR fleets are held back by brittle, hard-to-integrate navigation software. Integrators typically spend 3-6 months hand-tuning SLAM and path planning per facility, and even after go-live, robots frequently lose localization when shelving, seasonal inventory, or foot traffic changes the environment. Downtime from localization failures is the #1 support ticket category reported by AMR fleet operators we've interviewed. As warehouses race to automate amid persistent labor shortages, this integration bottleneck is capping how fast operators can scale robot fleets beyond initial pilots.

## Slide 2: Solution

Wayfarer Nav OS is a hardware-agnostic navigation stack that plugs into existing AMR platforms and delivers robust localization, dynamic obstacle handling, and multi-floor mapping out of the box. It's built on top of Loomis SLAM, the open-source LiDAR-inertial SLAM core I've maintained for six years, extended with warehouse-specific features like pallet-aware mapping and drift-resistant relocalization. Customers integrate Wayfarer in 2-3 weeks instead of 3-6 months, and our robots recover from localization loss automatically instead of requiring a technician visit.

## Slide 3: Market

The global warehouse AMR market is projected to grow from roughly $3.2B in 2024 to over $9B by 2029 (18-20% CAGR), driven by e-commerce fulfillment growth and persistent warehouse labor shortages. Navigation and fleet software is an increasingly separable layer as robot hardware commoditizes, similar to the OS/hardware split that played out in mobile phones. We estimate the serviceable navigation-software market at $600-800M today, growing alongside AMR unit deployments, with no dominant hardware-agnostic navigation vendor yet established.

## Slide 4: Traction

Wayfarer is deployed at 3 mid-size 3PL warehouse sites totaling 62 robots, generating $420K in annualized contract value. Average integration time across these sites was 18 days, down from a 4-month baseline our customers reported with their prior stack. We have signed LOIs with 2 additional logistics operators representing a further ~$300K in potential ARR, contingent on completing our multi-robot coordination module (see Roadmap). Net revenue retention across our first cohort is 100% with no churn to date.

## Slide 5: Team

Elena Kowalski (CEO) - 5 years as a localization/perception engineer at Meridian Autonomy, an autonomous vehicle company, and core maintainer of Loomis SLAM (4,200+ GitHub stars). MS Robotics, Carnegie Mellon. Marcus Webb (CTO) - former perception lead at Meridian Autonomy, PhD in Robotics from CMU, led the sensor fusion team that shipped Meridian's urban driving stack. Team of 5 total, all ex-Meridian Autonomy or CMU Robotics Institute alumni, based in Pittsburgh near our pilot customers.

## Slide 6: Competition

Vertically integrated players like Vecna Robotics and 6 River Systems (Ocado) bundle proprietary navigation with their own hardware, locking customers into a single robot vendor. In-house integration teams at large 3PLs build custom stacks but lack ongoing SLAM R&D investment and struggle with multi-vendor fleets. Open-source stacks (ROS Navigation2) are free but require months of in-house tuning and lack production support. Wayfarer differentiates as hardware-agnostic, production-supported software with a SLAM core that's already been stress-tested by an open-source community of thousands of users.

## Slide 7: Business Model

We charge a per-robot SaaS license of $500/month, plus a one-time integration fee of $8-15K per site depending on facility complexity. At our current 62 deployed robots this implies roughly $31K/month in recurring license revenue, consistent with our reported $420K ARR. Gross margins on the software license are approximately 82% once integration costs are amortized. We expect integration fees to shrink as our tooling matures, shifting more of the mix toward high-margin recurring revenue.

## Slide 8: Roadmap

Next 6 months: ship multi-robot fleet coordination module to convert our 2 outstanding LOIs into paid deployments. Months 6-12: expand from 3 to approximately 15 paid pilot sites and achieve ROS2 certification for broader hardware compatibility. Months 12-18: reach $2M ARR and begin Series A conversations, with a target of 40+ deployed sites and a self-serve integration toolkit that reduces our own services burden per new customer.

## Slide 9: Ask

We are raising a $3.5M seed round to grow engineering headcount from 5 to 11, fund the multi-robot coordination module, and expand pilot deployments from 3 to roughly 15 sites over the next 18 months. This round gives us approximately 20 months of runway to reach $2M ARR, the threshold at which we believe we can raise a strong Series A.

## Slide 10: Appendix

Loomis SLAM: open-source since 2018, 4,200+ GitHub stars, 52 public repos across the maintainer team's account, used in academic labs at CMU, MIT, and ETH Zurich as well as several industrial robotics teams. Customer references available on request from our 3 pilot sites (mid-size 3PL warehouses, 15-35 robots each). Cap table: founders + 4 employees hold common stock; no prior institutional financing; this is our first outside institutional round following a $350K pre-seed from angels, primarily former Meridian Autonomy colleagues.
