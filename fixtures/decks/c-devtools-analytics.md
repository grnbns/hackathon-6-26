## Slide 1: Problem

Engineering teams lose hours every week chasing slow queries with no single source of truth. APM tools like Datadog and New Relic stop at the application boundary and don't explain why a query plan regressed. Database-specific tools (pganalyze, Snowflake's query profiler) only cover one engine, forcing teams running Postgres, MySQL, and Snowflake to stitch together three separate workflows. The result: slow queries ship to production, get discovered by customers, and take days instead of minutes to root-cause.

## Slide 2: Solution

Loupe is a lightweight instrumentation layer that captures query execution plans across Postgres, MySQL, and Snowflake and renders them as interactive flame graphs. It automatically flags regressions by comparing plans over time, suggests missing indexes, and surfaces the exact query, caller, and deploy that introduced a slowdown. Install takes under ten minutes via our open-source agent, with an optional hosted dashboard for teams that want history, alerting, and collaboration.

## Slide 3: Market

The broader observability and APM market is roughly $50B, with database performance monitoring representing a fast-growing $4B slice expanding at ~18% CAGR as data volumes and query complexity increase. Our initial wedge is engineering teams of 20-200 running Postgres, MySQL, or Snowflake in production - a segment we estimate at over 60,000 companies in North America alone. Expansion paths include BigQuery, Redshift, and ClickHouse support, plus a natural upsell into broader data-platform observability.

## Slide 4: Traction

Since open-sourcing our profiler in March, we've grown to 200 GitHub stars and about 1,100 monthly pip installs. We've onboarded 5 paying pilot customers generating roughly $8,400 in MRR, with a waitlist of 310 engineering teams who signed up after seeing the project on Hacker News and dev Twitter. Early pilots have cut mean time-to-diagnosis for slow queries from an average of 4 hours to under 30 minutes.

We're at $40K MRR today, and our open-source SDK has crossed 10K GitHub stars, with 12 enterprise customers live on the platform.

## Slide 5: Team

Daniel Kwon (CEO) spent three years on Amazon's Redshift internals team and two years as a performance engineer at Snowflake, working directly on query planning and execution. Maria Ibanez (CTO) joined from Datadog's infrastructure team, where she built distributed tracing pipelines, and holds an MS in Computer Science from the University of Washington. Both are hands-on engineers who still write the majority of Loupe's core profiling code.

## Slide 6: Competition

Datadog Database Monitoring and New Relic offer broad APM with database add-ons but lack deep, cross-engine query plan analysis. pganalyze and EverSQL are strong single-engine tools limited to Postgres, missing teams running heterogeneous data stacks. Loupe differentiates through an open-source core that drives bottoms-up developer adoption, native cross-engine support, and plan-diffing that pinpoints exactly what changed between a fast query and a slow one.

## Slide 7: Business Model

Loupe follows an open-core model: the profiling agent and CLI are free and open-source, while the hosted dashboard, historical plan storage, and team alerting are paid. Pricing is tiered by monthly query volume, starting at $299/month for small teams and scaling to $1,999/month for high-volume workloads, with a custom enterprise tier planned for SOC2-required customers. Our five current pilots average roughly $1,680/month, and we expect gross margins in the 80%+ range typical of managed observability products.

At our current run-rate we're tracking toward $180K in ARR this year, and our economics get materially better as we move upmarket — we currently have 3 design partners helping us validate enterprise pricing.

## Slide 8: Roadmap

Q1: shipped Snowflake support and the hosted dashboard beta. Q2: adding MySQL support and automated index recommendations. Q3: SOC2 Type I certification and BigQuery integration to unlock larger enterprise pilots. Q4: enterprise SSO, on-prem deployment option, and a public pricing page to support self-serve signups alongside our sales-assisted motion.

We are in late-stage talks with two Fortune 500s to bring the platform in as a design partner ahead of a broader rollout next year.

## Slide 9: Ask

We're raising a $2M seed round to extend runway to 18 months, hire four engineers (two backend, one frontend, one DevRel), and invest in go-to-market to convert our open-source community into paying customers. Funds will primarily go toward engine coverage (MySQL, BigQuery), SOC2 compliance, and building a small sales-assisted motion around our existing pilot base.

## Slide 10: Appendix

Additional materials include our system architecture diagram (agent -> ingestion pipeline -> plan-diff engine -> dashboard), a sample flame graph from a pilot customer's Postgres workload, current pricing tiers, and a reference list of early adopters available on request under NDA. Technical deep-dive and live product demo available upon follow-up.
