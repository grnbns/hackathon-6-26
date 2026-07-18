## Slide 1: Problem

Cloud-native attacks (container escapes, IAM privilege escalation, malicious workload injection) exploit control planes and runtime behavior that legacy SIEM and EDR tools weren't built to see. Security teams either buy generic cloud security posture tools that catch misconfigurations but miss active attacks, or they hand-roll detection logic in Sigma/YARA that rots as infrastructure changes. In our own incident response work, over 50% of real-world cloud intrusions used techniques no commercial detection product flagged. The result: average dwell time for cloud-native breaches remains over 21 days, far longer than traditional endpoint compromises.

## Slide 2: Solution

Kestrel ingests Kubernetes audit logs, container runtime events (via eBPF), and cloud control-plane APIs, and correlates them against a continuously updated detection library derived directly from our open-source cloud-detection-rules project. Unlike static rule engines, Kestrel builds behavioral baselines per workload and cluster, cutting false positive rates by 70% in pilot deployments compared to generic SIEM rules. Detections ship with attacker-technique context (mapped to MITRE ATT&CK for Containers) and one-click response playbooks. Deployed as a lightweight agent plus managed backend; no code changes required.

## Slide 3: Market

Cloud workload protection platforms (CWPP) are projected to grow from $6.7B in 2024 to $16.4B by 2029 (Gartner), with Kubernetes-specific security spend growing fastest as enterprises move production workloads to containers. Our beachhead is mid-market and enterprise engineering-led security teams already running Kubernetes at scale — an estimated 41,000 companies globally per CNCF's 2023 survey. We are pricing to displace a mix of underperforming CWPP modules and in-house tooling, with a clear expansion path into cloud-native SIEM as we add more log sources.

## Slide 4: Traction

$420K ARR, 14 paying customers, up from 3 pilot customers at public launch 7 months ago. Two FTSE 100 financial services firms are converting from pilot to annual contracts this quarter. Logo retention is 92% and net revenue retention is 118% driven by seat and cluster-count expansion. Our open-source cloud-detection-rules repo has 4,200 GitHub stars and is referenced in detection content by three other security vendors, giving us inbound pipeline with near-zero CAC — 60% of paid customers came through the open-source community.

## Slide 5: Team

Nadia Osei-Bonsu (CEO) — ex-AWS Security researcher, credited with 4 CVEs in container runtimes and cloud IAM, co-founded Cloudspan (acquired by Datadog, 2021), Black Hat/DEF CON speaker. Tom Ferris (CTO) — previously staff engineer on Datadog's cloud security platform following the Cloudspan acquisition, deep eBPF and kernel tracing background. James Whitlock (Head of Detection Engineering) — former lead maintainer of a widely-used SIEM rules project, 10 years in detection engineering at two UK banks. Team of 6 total, all prior security engineering or research backgrounds.

## Slide 6: Competition

Incumbent CWPP vendors (Wiz, Palo Alto Prisma Cloud, CrowdStrike Falcon Cloud Security) focus primarily on posture management and agent-based EDR ported from the endpoint world, with runtime detection as a secondary feature. Open-source options (Falco, Tracee) provide raw signal but require significant in-house tuning and lack managed detection content or correlation. Kestrel differentiates by combining eBPF-based runtime visibility, control-plane correlation, and a detection library with an existing 4,200-star community behind it — we compete on detection quality and time-to-value, not breadth of posture checks.

## Slide 7: Business Model

Usage-based SaaS pricing tiered by number of Kubernetes nodes/clusters monitored, with annual contracts averaging $30K currently and $65K+ for enterprise accounts adding multi-cloud coverage. Land-and-expand motion: customers typically start with a single production cluster and expand to full fleet within two quarters. Gross margin currently 78%, expected to reach 82%+ as we move more processing to customer-side agents. Open-source project serves as top-of-funnel; roughly 60% of paid pipeline originates from GitHub/community engagement.

## Slide 8: Roadmap

Next 6 months: ship Azure control-plane support (currently AWS and GCP only), launch automated response playbooks (auto-quarantine, IAM policy rollback), and reach 25 paying customers. 6-12 months: introduce a managed detection & response (MDR) tier staffed by our detection engineering team for customers without in-house SOC capacity. 12-18 months: expand telemetry sources to serverless (Lambda, Cloud Run) and CI/CD pipelines to cover the full software supply chain, positioning Kestrel as a cloud-native security data platform rather than a point detection tool.

## Slide 9: Ask

Raising $3.5M seed at a $16M pre-money valuation to fund 18 months of runway. Use of funds: 60% engineering (grow from 6 to 14, primarily detection engineering and platform infra), 25% go-to-market (first dedicated AE and marketing hire to convert open-source community into pipeline), 15% infrastructure and compliance (SOC 2 Type II, expanding cloud coverage). Target: $2M ARR and SOC 2 certification within 12 months.

## Slide 10: Appendix

Notable CVEs disclosed by founding team: container runtime escape (kernel namespace handling flaw) and cloud IAM privilege-escalation chain affecting a major managed Kubernetes offering, both responsibly disclosed and patched in 2020-2021. Cloudspan acquisition (Datadog, 2021, undisclosed terms) — technology now forms part of Datadog Cloud Security Management. cloud-detection-rules repository: 4,200 GitHub stars, 52 public repos on maintainer account, 4,100 followers, contributions from 90+ external security engineers. References available from two current design-partner CISOs upon request.
