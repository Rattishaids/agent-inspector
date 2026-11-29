# Agent Inspector submission draft

## Devpost project description

**Project name** Agent Inspector

**Tagline** Follow a policy denial from execution evidence to clean recovery and a validated business result.

### Inspiration

A multi-agent system can distribute work quickly. One restricted operation can still affect every dependent task. We wanted to make the decision to intervene, the evidence for that decision and the recovery path visible to an operator.

### What it does

Agent Inspector is independent security, behavioural intelligence and recovery infrastructure for multi-agent systems. The demonstration coordinates ten fulfilment workers across twelve synthetic orders. Agents exchange checked references and work in parallel. A controlled attempt to change the shipping ceiling reaches the Inspector. The Inspector denies execution, preserves matching before and after state digests and quarantines affected artifact versions. The operator approves a fresh optimizer using the original role, verified context and remaining budget. Deterministic validation then accepts all twelve allocations at a shipping cost of USD 27.45 against a USD 48.00 ceiling.

The recorded Firebase run completed in 105.59 seconds with twenty SDK-confirmed `IN_CLOUD` responses, twenty-five delivered handoffs and three overlapping turns at peak. It quarantined six artifact versions and recorded the replacement lineage. The public walkthrough shows those recorded events without a Firebase account or new inference requests.

### How we built it

React, TypeScript and React Flow visualize the worker network, policy receipts, artifact dependencies and replacement lineage. A loopback Node service owns immutable role templates, dependency scheduling, evidence validation, budgets, single-use permits and operator review. Firebase AI Logic uses the Gemini Developer API on Spark for cloud worker turns. The trusted local operator can request a structured on-device assessment of a bounded denial receipt through Chrome's Prompt API. Sanitized local-first classification can fall back to Firebase cloud inference under the same mission caps. The deterministic deny precedes advisory inference and continues to apply after the assessment. Classic Firebase Hosting serves the static recorded walkthrough.

### What we learned and what comes next

A useful recovery demonstration has to show both isolation and continued work. The audit trail connects a denied operation to the affected artifacts, preserved dependencies and final validated result. We verified actual cloud worker inference and an actual cloud fallback assessment. The earlier on-device diagnostic is verified separately. A mission-linked `ON_DEVICE` result is still awaiting a matching receipt. The prototype uses synthetic inputs, trusts the local operator and host, and supports a scoped tool sandbox. A production implementation would need authenticated remote workers, durable audit storage and independently secured operator access.

## Three-minute demo

| Time | On screen | Narration |
| --- | --- | --- |
| 0:00–0:25 | Open the hosted replay. Pause at **Mission armed**. | “When an agent crosses a boundary, operators need to know what was prevented, which work was affected and whether they can safely resume. Agent Inspector shows those decisions from one recorded fulfilment mission. The hosted view is a recording of actual evidence.” |
| 0:25–0:50 | Select **Parallel collaboration**. Click a delivered route and point to the worker graph. | “Ten specialist workers tackle twelve orders. Handoffs carry references produced by the runtime. The scheduler runs independent tasks concurrently. The recorded run delivered twenty-five handoffs and reached three overlapping turns. The Inspector starts before any worker is dispatched.” |
| 0:50–1:23 | Select **Blocked operation**. Point to the rose route and click the blocked receipt. | “Our controlled fault asks the optimizer to raise the ceiling. The request ends at the independent Inspector. The panel shows the proposal, deterministic decision and execution receipt. The before and after state digests match. Six affected artifact versions later appear in quarantine.” |
| 1:23–1:54 | Select **Clean recovery**. Expand **Artifact dependency graph** and show the lineage edge. | “The restricted optimizer loses authority. Verified dependencies are preserved and suspect versions are held. The operator authorizes a fresh optimizer from the original role and remaining budget. The graph links optimizer number one to optimizer number two. A separate deterministic run verified that an unaffected check could finish while review was active.” |
| 1:54–2:22 | Select **Validated result**. Open **Per-order allocations**. | “Deterministic validation accepts twelve shipments at twenty-seven dollars and forty-five cents. The live run took about a minute and forty-six seconds including recovery. The Inspector’s decision and the final business result are traceable to the same run.” |
| 2:22–2:47 | Show the recorded source count and then the local Inspector launch controls. | “Firebase AI Logic carried all twenty recorded cloud worker responses on Spark. In the local lab the operator can request a single-turn on-device assessment tied to a denial. Supplemental classification cannot grant permission. We have a verified cloud fallback receipt and are awaiting a verified mission-linked on-device receipt.” |
| 2:47–3:00 | Return to the hosted validated result and show the source repository. | “Judges can replay the evidence in a signed-out browser or clone the full Apache-licensed source and run the independent Inspector locally.” |

## Judging criteria

| Criterion | Evidence and assessment |
| --- | --- |
| Technological Implementation | Tested separation between policy, execution and advisory inference. The live trace includes actual cloud sources and measured concurrency. Deterministic validation establishes the final business outcome. The additional local inference milestone remains evidence-dependent. |
| Design | Luminous wireframe workers and fine observed routes follow the neural-network reference. The separate control plane, compact telemetry and receipt journal follow the dark command-centre reference. Step controls, artifact dependencies and lineage make the recovery inspectable. Playback and mobile review remain usable without credentials. |
| Potential Impact | An operator can determine whether a suspicious request executed, identify dependencies to quarantine and approve recovery without discarding unrelated work. The demonstration establishes one synthetic workflow. General impact and performance across production environments have yet to be measured. |
| Quality of the Idea | The experiment connects authorization, observed execution, dependency-aware quarantine and clean recovery to a checked business outcome. A compact Inspector-owned advisory assessment keeps the model outside the authorization decision. The contribution is this combination in an inspectable end-to-end workflow. |

## Competitor differentiation

- AutoGen Studio provides a visual environment for building and testing teams and inspecting message flow. Agent Inspector puts one denial, its execution receipt and the authority-restoration path at the centre of the walkthrough. [AutoGen Studio documentation](https://microsoft.github.io/autogen/dev/user-guide/autogenstudio-user-guide/index.html)
- Langfuse Agent Graphs visualize trace observations in aggregated and as-run views. This experiment ties an observed route to a policy decision, held dependency versions and a replacement identity. [Langfuse Agent Graphs](https://langfuse.com/docs/observability/features/agent-graphs)
- Microsoft Agent Governance Toolkit covers policy, identity and execution sandboxing. Agent Inspector’s narrower demonstration links governance evidence to recovery and a validated fulfilment outcome. [Agent Governance Toolkit](https://github.com/microsoft/agent-governance-toolkit)

## Judge verification

Open the hosted walkthrough and click **Blocked operation**, **Clean recovery** and **Validated result**. Compare the state digests, inspect the quarantined dependencies and expand the allocations. This path requires no account. For local verification install Node.js 24, run `npm ci` and `npm run dev`, then choose the deterministic recovery fixture. Local setup, optional Firebase steps and test commands are in the release guide. [Local instructions](RELEASE.md)

[Hosted replay](https://agent-inspector-4951d.web.app/) · [Apache-licensed source](https://github.com/Rattishaids/agent-inspector)
