## Slide 1: Problem

AI agents are moving from demos into production, but teams have no reliable way to see what an agent actually did when something goes wrong. Agents loop indefinitely, call the wrong tools, hallucinate reasoning steps, or spike API costs overnight with no alerting in place. Traditional APM tools trace deterministic request paths; they were never designed for non-deterministic, multi-step agent workflows spanning multiple LLM calls and tool invocations. Today, engineers debug agent incidents by manually replaying logs and screenshotting chat transcripts, which doesn't scale past a handful of agents.

## Slide 2: Solution

Argus AI is a drop-in SDK and dashboard that traces every step of an agent's execution: LLM calls, tool invocations, retries, and final outputs. We automatically flag anomalies like infinite loops, cost spikes, and low-confidence hallucinations, and route alerts to Slack or PagerDuty in real time. Engineers get a full replay view of any agent run, so debugging a failed multi-step task takes minutes instead of hours. Integration takes under 15 minutes for most Python or TypeScript agent frameworks, including LangChain, LlamaIndex, and custom orchestration code.

## Slide 3: Market

AI observability is an emerging subcategory within the broader $18B application performance monitoring market, and analysts expect agent-specific tooling to be one of its fastest-growing segments as agentic workflows move into production over the next three years. Our immediate wedge is engineering teams at Series A-C startups building customer-facing or internal automation agents, roughly 3,000-4,000 companies in North America today by our estimate. As larger enterprises adopt agentic automation, we expect the addressable buyer base to expand into platform and DevOps teams at Fortune 1000 companies.

## Slide 4: Traction

We launched our SDK in private beta eight months ago and now have 19 paying customers generating roughly $52K in ARR, up from $9K ARR six months ago. Two of our design partners are Series B-stage AI companies running Argus as the default observability layer across their production agent fleet. Our platform currently processes about 2.1 million agent spans per day, and weekly active usage among paying teams has grown month over month since launch.

We're at $40K MRR today, and our open-source SDK has crossed 10K GitHub stars, with 12 enterprise customers live on the platform.

## Slide 5: Team

Maya Chen (CEO) previously founded Loopmetrics, a microservices monitoring startup acquired in 2021, and spent three years as an SRE before that. Dev Patel (CTO) spent four years building internal agent and pipeline monitoring tools at a major AI research lab and led a team of six infrastructure engineers there. Both founders have shipped production observability tooling used by hundreds of engineering teams prior to Argus, and the current team includes two additional engineers hired from observability and ML infra backgrounds.

## Slide 6: Competition

General-purpose LLM observability tools like LangSmith, Arize, and Helicone focus primarily on single-call tracing and prompt evaluation, while Datadog's LLM Observability module bolts agent support onto a broader APM product. Argus is built specifically for multi-step agent execution: we trace tool calls, sub-agent delegation, and long-running task chains natively, not as an add-on. Our anomaly detection models are trained specifically on agent failure patterns like loop detection and tool-call mismatches, which is a narrower and more defensible wedge than general LLM logging.

## Slide 7: Business Model

We charge usage-based pricing on top of a monthly platform fee: Starter at $499/month includes up to 500K traced spans, Growth at $2,500/month includes up to 5M spans plus anomaly alerting, and Enterprise is custom-priced with SSO, SOC2 support, and dedicated onboarding. Current blended average contract value is roughly $2,300/month across paying customers. We expect gross margins in the mid-70s once we move off managed vector-store infrastructure onto our own storage layer next quarter.

At our current run-rate we're tracking toward $180K in ARR this year, and our economics get materially better as we move upmarket — we currently have 3 design partners helping us validate enterprise pricing.

## Slide 8: Roadmap

Over the next two quarters we plan to ship automated anomaly detection for cost and hallucination spikes, multi-agent dependency graphs, and a self-serve onboarding flow to reduce sales-assisted setup time. We're targeting SOC2 Type I certification within 6 months to unlock enterprise pilots currently blocked on compliance. In parallel we're building native integrations for CrewAI and AutoGen, and plan to open-source a lightweight version of our tracing SDK to grow developer adoption.

We are in late-stage talks with two Fortune 500s to bring the platform in as a design partner ahead of a broader rollout next year.

## Slide 9: Ask

We're raising a $3.5M seed round to extend runway to roughly 20 months. Funds will go toward growing engineering from 4 to 10 people, building out anomaly detection and compliance features, and expanding go-to-market with a dedicated sales hire. We're targeting a close in the next 6-8 weeks and have soft commitments for part of the round from existing angel investors.

## Slide 10: Appendix

Additional detail available on request: technical architecture diagram showing our span ingestion pipeline and anomaly detection model, customer reference list (logos withheld pending permission), and a breakdown of current ARR by tier. Advisors include a former VP of Engineering at a major observability company and an early engineer from an AI agent framework project. Full data room includes cohort retention, churn detail, and infrastructure cost breakdown.
