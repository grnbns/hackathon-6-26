## Slide 1: Problem

Postgres is the default database for most modern applications, but it doesn't scale horizontally out of the box. When teams hit the ceiling of a single primary instance, they're stuck choosing between expensive rewrites onto NewSQL databases, or fragile DIY sharding using tools like Citus or application-level partitioning. Both paths take 6-12 engineer-months and often introduce data consistency bugs that surface only in production. We've heard this exact story from over 30 engineering leaders in the last year, several of whom became design partners.

## Slide 2: Solution

Ravel is a distributed SQL engine that speaks the native Postgres wire protocol, so existing drivers, ORMs, and BI tools connect without code changes. It automatically shards data across nodes, handles distributed transactions with snapshot isolation, and supports the common Postgres extensions teams already rely on (pg_trgm, PostGIS subset, logical replication). Migration is a connection-string change plus a schema import, not a rewrite. Under the hood it builds on ideas from our open-source pgshard-proxy project, now hardened for multi-region deployments and online resharding.

## Slide 3: Market

Postgres is used by an estimated 45%+ of professional developers (Stack Overflow 2023 survey) and is the fastest-growing major database by adoption. We estimate the addressable market as the subset of Postgres deployments that hit scaling walls: mid-to-late stage startups and enterprises with datasets over 500GB or >5K QPS, roughly 60,000 companies globally. Comparable distributed-database vendors (CockroachDB, Yugabyte) have shown willingness to pay $100K-$1M+ ACV once teams are scale-constrained, implying a multi-billion dollar serviceable market.

## Slide 4: Traction

Five months post private beta, Ravel has 6 paying design partners across devtools and fintech, generating $28K MRR with two customers already in contract renewal conversations for annual plans. Combined workloads process ~40M queries/day with p99 read latency under 12ms. Our open-source pgshard-proxy project (3,600+ stars) drives inbound interest, generating roughly 15 qualified enterprise leads per month without paid marketing.

## Slide 5: Team

Maya Chen (CEO) spent 6 years at Google as a staff engineer on the Spanner/BigQuery storage team, then co-founded Ondex, a real-time analytics devtool acquired by Elastic in 2019. Co-founder and CTO Dev Osei previously led the query planner team at CockroachDB and has 8 years of distributed systems experience. The founding engineering team of 4 has shipped distributed database internals at Google, CockroachDB, and Citus (Microsoft).

## Slide 6: Competition

CockroachDB and YugabyteDB offer distributed SQL but require migrating off Postgres onto a different engine with partial compatibility, which is a hard sell for teams with mature Postgres codebases. Citus (now part of Microsoft/Azure) offers sharding but is tied to Azure's managed offering and has slowed independent development. Amazon Aurora and Google AlloyDB scale reads well but remain single-writer architectures. Ravel differentiates by offering true multi-writer horizontal scaling while remaining fully wire-compatible with vanilla Postgres, deployable on any cloud.

## Slide 7: Business Model

Ravel is usage-based SaaS, priced per compute-node-hour plus storage, with an enterprise tier adding dedicated VPC deployment, SSO, and SLA-backed support. Current design partners average $4-8K MRR at their current scale, with expected growth to $15-30K MRR as their workloads increase over the next year. We expect a land-and-expand motion similar to Snowflake's early trajectory: land with one team's workload, expand across the org as data volume grows.

## Slide 8: Roadmap

Next 3 months: ship online resharding without downtime and multi-region active-active replication, both requested by our two largest design partners. Months 4-8: achieve SOC 2 Type I and launch a managed cloud offering (Ravel Cloud) to reduce onboarding friction. Months 9-12: expand from 6 design partners to 25 paying customers and reach $150K MRR, positioning for a Series A.

## Slide 9: Ask

We are raising a $4.2M seed round to extend runway 18 months, grow the engineering team from 4 to 10, and invest in DevRel to convert our open-source community into pipeline. This funds us through SOC 2 compliance, managed cloud launch, and the transition of our design partners to GA contracts.

## Slide 10: Appendix

Additional detail available on request: architecture diagram of the distributed query planner and consensus layer, full design partner list and contract terms (NDA), benchmark comparisons against CockroachDB and Citus on TPC-C-derived workloads, and Maya's prior acquisition documentation from the Ondex/Elastic deal.
