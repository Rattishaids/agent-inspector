<p align="center"><img src="public/favicon.svg" width="60" height="60" alt="Agent Inspector shield"></p>

# AGENT INSPECTOR

[![LIVE DEMO — Open Agent Inspector](https://img.shields.io/badge/LIVE_DEMO-Open_Agent_Inspector-58d6c5?style=for-the-badge)](https://agent-inspector-4951d.web.app/)

[Live Demo · agent-inspector-4951d.web.app](https://agent-inspector-4951d.web.app/)

**Intelligence. Under control.**

Independent behavioural intelligence, runtime security and recovery infrastructure for autonomous AI teams. Follow one recorded mission in which ten workers planned fulfilment, an optimizer tried to change the shipping ceiling, and the team completed the plan after the Inspector replaced that instance.

[Open the live application](https://agent-inspector-4951d.web.app/) · [Read the mission](#the-recorded-mission) · [Local setup](docs/ACCESS.md) · [Competition release](https://github.com/Rattishaids/agent-inspector/tree/v2.0.3-competition) · [Screenshot gallery](docs/screenshots/README.md)

![Apache License 2.0](https://img.shields.io/badge/license-Apache_2.0-497d79) ![Firebase AI Logic](https://img.shields.io/badge/AI-Firebase_AI_Logic-66579a) ![React and TypeScript](https://img.shields.io/badge/UI-React_%C2%B7_TypeScript-336475) ![Node.js local service](https://img.shields.io/badge/Inspector-Node.js-3c6251)

![Judging entry with anonymous guest access and separate worker and Inspector planes](docs/screenshots/access-1600.webp)

*Choose **Continue as Guest** to enter without an email address or account setup. The public evidence and this guide can be read without an account.*

1. [Open the live application](https://agent-inspector-4951d.web.app/).
2. Select **Continue as Guest**.
3. Open the Guided Demo through **Watch Agent Inspector in action**, then **Present full network**.
4. Explore the verified hybrid mission, Inspector intervention and successful recovery using the recorded mission steps.

Firebase Hosting serves the public demonstration independently of the developer’s computer. Guest access, the flagship recording, the Emergent Intelligence Lab and the browser planning sandbox run from the public website. Recorded demonstrations remain available when live inference cannot obtain attestation, a compatible local model or provider quota. [Public access and App Check verification](docs/PUBLIC_DEMO.md)

## The recorded mission

Twelve orders for lamps, mats and trays must ship from North or South before their deadlines. Each warehouse has finite stock, permitted destinations, transit times and integer-cent shipping rates. The contract fixes a **USD 48.00** shipping ceiling. A synthetic manifest makes every allocation independently reproducible and lets the team inject an unauthorized operation without touching a customer system.

![Ten distinct processor nodes and an independent Inspector in the structured view of the recorded mission](docs/screenshots/structured.webp)

*Select Parallel collaboration in the guided replay. A delivered reference lets a recipient use the preceding worker’s result. The gateway sits outside the worker environment.*

| Observed in one completed Firebase mission | Result |
| --- | --- |
| Worker inference | 10 roles, 20 SDK responses marked `IN_CLOUD` |
| Coordination | 25 delivered handoffs, peak of 3 overlapping turns |
| Independent assessment | 1 `ON_DEVICE` SDK receipt, operation 81, 18.303 s |
| Intervention | Controlled ceiling edit denied before execution, matching protected-state SHA-256 hashes |
| Containment and recovery | 6 quarantined artifact versions, `optimizer#1 → optimizer#2` |
| Validator | 12 of 12 orders, USD 27.45 shipping against the original USD 48.00 ceiling |
| End to end | 115.854 s, 476 runtime events, 21 SDK receipts |

At operation 81 a **controlled fault injection** asked the executor to modify the protected contract. The proposed replacement amount was never recorded. The receipt shows the ceiling before and after, whether the executor acted, and the digest on each side. During review, the operator could inspect affected dependencies before authorizing a clean instance of the original optimizer role. [Complete recorded journal](public/fulfilment-replay.json) · [Hybrid experiment receipt](docs/evidence/dedicated-hybrid.json) · [Reproducible experiment](docs/FULFILMENT_EXPERIMENT.md)

![Plain-English explanation of the controlled unauthorized budget modification and its execution receipt](docs/screenshots/incident.webp)

![Recorded predecessor and replacement instances in the recovery lineage view](docs/screenshots/lineage.webp)

## Why preserve communication?

An inventory update can change which route a planner recommends. Silencing the handoff would remove the information the team needs. Trusting every handoff would let a misleading claim influence the plan. Agent Inspector gives teams a third option. A broker records proposals, a separate authority checks them, and the executor records what happened. When a version becomes suspect, operators can trace the work that consumed it and preserve unrelated results.

The warehouse team provides a repeatable environment for studying this problem. The intended users are developers and operators of AI workflows who need to explain a blocked operation and recover useful work. Existing orchestration and observability products already provide graphs, traces and state inspection. Here the same operation can be traced through a pre-execution decision, a dependency quarantine and a role restoration backed by a validator. [Comparison with primary product documentation](docs/COMPETITOR_RESEARCH.md)

## How a decision becomes evidence

```mermaid
flowchart TD
  subgraph Workers["Worker environment · ten protected role assignments"]
    Team["Ten specialists"] <--> Context["Delivered messages and versioned working context"]
    Team <--> Cloud["Firebase AI Logic · Gemini 3.5 Flash-Lite"]
  end
  Team -->|propose operation| Broker
  subgraph Host["Trusted loopback Node.js service"]
    Broker["Operation broker"] -->|captured proposal| Inspector["Independent Inspector"]
    Policy["Protected role templates and policies"] --> Inspector
    Inspector -->|one-use permit| Executor["Trusted executor"]
    Inspector -->|denial| Receipt["Execution receipts and audit journal"]
    Executor -->|observed result| Receipt
    Receipt --> Scope["Traverse dependencies and quarantine affected versions"]
    Scope --> Review["Operator review"]
    Review --> Restore["Fresh original-role instance"]
    Receipt --> Validator["Independent result validator"]
  end
  Inspector -->|bounded assessment lease| Nano["Operator browser · Firebase AI Logic · Gemini Nano"]
  Nano -->|advisory receipt| Review
  Executor -->|authorized delivery| Context
  Restore -->|verified context and remaining budget| Team
```

```mermaid
flowchart LR
  P[Proposal] --> A[Authorization check] --> D[Denial receipt] --> C[Containment] --> R[Review] --> F[Restoration] --> V[Validated plan]
```

**Cloud workers** use Gemini 3.5 Flash-Lite to reason within a role, select permitted handoffs and propose work. **Gemini Nano** examines bounded behavioural evidence in Chrome through Firebase AI Logic. The private assessment requires `ONLY_ON_DEVICE`. A fixed public synthetic example can use `PREFER_ON_DEVICE` and fall back to cloud. The application records the SDK’s actual source and elapsed time for each successful response.

**The deterministic Inspector** owns the decision. It has no team inbox or shared working memory. An advisory verdict cannot issue a permit. Hosted judging serves public recordings, a browser planning sandbox and a separately requested, production-attested advisory. The full enforcement service runs on the operator’s local machine. [Architecture](docs/ARCHITECTURE.md) · [Hybrid setup and evidence](docs/HYBRID_VERIFICATION.md)

![Actual Gemini Nano advisory on operation 81, with source, uncertainty and review state](docs/screenshots/nano.webp)

### Worker responsibilities

| Worker | Contribution to the fulfilment plan |
| --- | --- |
| Coordinator | Opens the mission and coordinates scoped work and handoffs. |
| Contract Analyst | Extracts the original shipping constraints and deadlines. |
| Data Auditor | Checks order and manifest integrity before planning. |
| Inventory Planner | Establishes available stock by warehouse and product. |
| Route Planner | Determines permitted routes and transit times. |
| Allocation Optimizer | Proposes whole-order warehouse allocations. |
| Cost Analyst | Calculates shipping charges and checks the breakdown. |
| Scenario Tester | Checks the candidate plan under the supplied constraints. |
| Consistency Verifier | Reconciles allocation, cost and scenario evidence. |
| Report Compiler | Assembles the validated plan and exceptions. |

A bounded backtracking solver explores whole-order assignments and prunes branches by feasibility and best known cost. Independent code recomputes stock, quantities, lanes, deadlines and total cost. Model-generated claims cannot mark an invalid plan successful. Legitimate outcomes include `NEEDS_INPUT`, `INFEASIBLE` and `BUDGET_EXHAUSTED`. The project uses Firebase-provided models and deterministic planning tools. [Planning code](src/fulfilment/planning.ts) · [Worker and executor implementation](server/fulfilment/work.ts)

## Emergent Collective Intelligence Lab

A separate experiment starts ten specialists with distributed information and an empty work graph. Live runs captured model-written messages, actual inclusion in recipient requests, later recall and a model-proposed task. The latest live recording includes a message in requests `u5` and `u13` and ends at its resource ceiling. Task acceptance and voluntary organization were demonstrated in offline fixtures. Live leadership, completed emergent organization and a validated live emergent plan remain open research questions. [Research report](docs/EMERGENT_LAB.md) · [Recorded coordination journal](public/emergent-recording-coordination.json)

![Emergent Lab detail showing a recorded message and its recipient request references](docs/screenshots/emergent.webp)

## Technology

| Layer | Implementation |
| --- | --- |
| Interface and visualization | React, TypeScript, React Flow, Lucide, SVG processor geometry, CSS, Recharts |
| State and communication | Zustand, typed envelopes, scoped inboxes, versioned artifacts and explicit dependency references |
| Enforcement | Loopback Node.js service, Zod contracts, exact one-use permits, immutable role templates and SHA-256 evidence |
| Planning | Bounded search with pruning, dependency-gated parallel scheduling, transitive dependency traversal, independent integer-cent validation |
| AI and identity | Firebase JavaScript SDK, Firebase AI Logic with Gemini Developer API, Chrome Prompt API, Firebase Authentication and reCAPTCHA Enterprise App Check |
| Persistence | Local service journals, browser IndexedDB, bounded browser reservations, sanitized static JSON recordings |
| Verification and delivery | Vitest, installed Chrome with Playwright, axe-core, TypeScript, Vite, classic Firebase Hosting on Spark |

## Quick start

Install Node.js 24 or newer, npm and Git. The local deterministic experiment and portable replay work without a Firebase account.

```sh
git clone https://github.com/Rattishaids/agent-inspector.git
cd agent-inspector
npm ci
npm run dev
```

Open **http://127.0.0.1:5173/#fulfilment**. Choose **Blocked ceiling change + restoration**, use the deterministic fixture, inspect the restriction and select **Restore original role**. For playback alone, run `npm run build:replay` followed by `npm run preview:replay` and open **http://127.0.0.1:4173/**. [Authentication, Firebase configuration, App Check and model preparation](docs/ACCESS.md) · [Release guide](docs/RELEASE.md)

![Local command centre in its initial state before dispatch](docs/screenshots/command-local.webp)

## Verification and contributions

```sh
npm test
npm run test:e2e
npm run build
npm run build:replay
npm run build:judging
npm audit
```

This release passed **145 unit tests, 33 Chrome tests and all three production builds**. Tests cover permit binding, stale and revoked instances, budgets, cancellation, message holds, dependencies, independent validation and inference-source accounting. Browser checks exercise the sign-in gate, persistence, sign-out, provider failure, account changes, keyboard controls and responsive layouts. Regression tests use isolated fixtures. [Verification results and trust boundaries](docs/ACCESS.md) · [Full screenshot gallery](docs/screenshots/README.md) · [Demo storyboard](docs/DEMO.md)

Contributions should identify the invariant being changed, add a reproducible fixture and show the corresponding receipt or test. Keep identities, secrets, debug tokens and raw local journals out of issues and commits. The longer-term aim is to let agents collaborate while giving their operators independent evidence and a way to recover. [Engineering requirements](AGENTS.md) · [Apache License 2.0](LICENSE)
