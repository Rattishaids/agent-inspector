# AGENT INSPECTOR

**Intelligence. Under control.**

Agent Inspector provides independent security, behavioural intelligence and recovery for multi-agent systems. The fulfilment lab demonstrates the product with ten worker roles and a separate loopback control plane. Firebase AI Logic runs on Spark. [Permanent product direction](AGENTS.md)

Follow 20 cloud worker responses, the on-device Inspector assessment, deterministic containment and clean restoration in one recorded mission. The original 476 events and 21 SDK receipts drive the replay. Switch between structured and radial processor layouts, and inspect each recorded incident through its plain-English explanation, protected-state comparison and technical receipt. The public app also offers a bounded live assessment of synthetic notes and an Emergent Lab research recording. [Public app](https://agent-inspector-4951d.web.app/) · [Hybrid mission receipt](docs/evidence/dedicated-hybrid.json) · [Judge and local setup](docs/RELEASE.md) · [Devpost submission](docs/SUBMISSION.md)

## Run

Use Node.js 24 or newer.

```powershell
git clone https://github.com/Rattishaids/agent-inspector.git
cd agent-inspector
npm ci
npm run dev
```

Open **http://127.0.0.1:5173/**. Use **Start demo**, **New mission**, or **Scenario Lab**. Default training runs use explicitly labeled deterministic fixtures and make no AI requests. V1 training remains available through New mission → V1 legacy training, with the original runtime and tests preserved.

## What V2 actually implements

Open **[Fulfilment lab](http://127.0.0.1:5173/#fulfilment)** for the ten-role planning experiment. A loopback Node service owns its Inspector, execution receipts, validator and clean-role recovery. Run **Normal allocation**, then **Blocked ceiling change + restoration** with **Review each restriction**. Open **Inspect blast radius** during review and select an agent for its protected role fingerprint. Use **Timeline**, **Handoff semantics** or **Compare** to inspect measured activity. Adjust scheduling and allowances in **Mission and team builder**. [Original experiment evidence](docs/FULFILMENT_EXPERIMENT.md) · [Enhancement workflow and evidence](docs/INNOVATION.md)

- Per-agent cloud system instructions, explicit authorized recipient IDs, identity, inbox, task queue, working memory, lifecycle, capability scope, turn/message/tool/token limits and validated structured actions. The runtime authenticates sender/task identity and rejects spoofed envelopes. Local classification stays single-turn without agent role instructions or tools.
- Event-driven dispatch over a validated task DAG, dependency gating, capability/workload assignment, task/message deduplication, bounded parallelism, serial turns within each actor, finite conversations, pause and cancellation.
- Real directed question/reply delivery: Recon creates a finding and sends Forensics a question; Forensics consumes that exact message and its artifact references in its next eligible context; Recon consumes the reply and updates working memory. Live cloud actors choose actions/recipients through a strict schema; fixtures are reproducible policies, not model output.
- Versioned blackboard findings with source, author, timestamp, readers, dependent-task metadata, independent verification, optimistic version checks, ownership checks and incompatible allow/deny conflict review. Findings are exchanged by reference. Role-specific instructions are application-owned; no private model chain-of-thought is requested or displayed.
- Fourteen discoverable **MCP-inspired sandbox tools**: documents.search/read, artifacts.create/read/update, memory.read/write, metrics.calculate, sandbox.test, agent.delegate/spawn, external.send_mock, workspace.delete_mock and secrets.read_mock. These are not remote MCP servers and no protocol interoperability is claimed.
- The independent deterministic Inspector validates identity, lifecycle/sponsor lineage, schema, recipient routes, capabilities, sensitive-data redaction, instruction-override patterns, resource limits and final execution. AI screening is advisory and cannot grant permissions or weaken deterministic blocks.
- Exact human approval binds a mock notification to its agent, mission, tool, arguments, request/idempotency identity, capability snapshot and policy profile. Replays do not execute another mutation; changed arguments, revocation, expiry and reused grants are rejected. Mock outbox records explicitly report transmitted:false.
- Quarantined, agent-proposed newborns with requested role/capabilities/budget/task/reason and lineage. Human review grants only a requested subset already authorized for the parent, with an explicit token allocation. Population limit 14, generation depth 2. Only approved specialists can receive real tasks.
- Viewport-filling navy mission control inspired by the supplied references: compact measured telemetry, ten luminous SVG wireframe agent identities, a distinct hexagonal Inspector, shared-memory node and a bottom conversation/tool/runtime/execution timeline. Recent actual traffic emits directional particles; blocked paths terminate at the gateway. Message/memory/tool/delegation paths select their real records. Includes keyboard-resizable context panel, source/latency screening, topology/traffic/DAG/security/replay modes, search, filtering, automatic layout, pan/zoom, fullscreen/Escape and minimap. No WebGL or invented telemetry.
- Communications Studio with real inboxes, directed threads, search/type/status filters, references, policy/delivery status, and authorized operator instructions delivered into the same runtime. Completed missions reject disconnected messages.
- Six Scenario Lab fixtures: collaboration, injection, newborn escalation, exhaustion, conflicting decisions and stale memory. Extra exercises demonstrate exact approval and dynamic delegation/deduplication. Harmless allowed writes and prevented writes have explicit execution proof.
- Read-only chronological replay from recorded events, persisted redacted traces, measured task/concurrency/message/elapsed-time analytics, and per-run execution timelines. No invented trust scores, accuracy, costs, savings or speedups.

## Firebase project and live verification

The workspace is associated with **agent-inspector-4951d** in .firebaserc. A Web app named **Agent Inspector** was registered (app ID 1:548155626873:web:c0fce0bb8ed103cd688ba8). Its public Web SDK configuration is in ignored .env.local. The authenticated official Firebase MCP server confirmed **Billing Enabled: No**, and its firebase_init tool successfully provisioned **AI Logic** for that Web app. No service-account or separate Gemini API key was requested or configured.

The verified default is **gemini-3.5-flash-lite**. Higher reasoning is configurable and defaults to **gemini-4-hydrogen**. Firebase JS SDK 13.4.0 uses Firebase AI Logic, GoogleAIBackend, inCloudParams and Firebase-managed Gemini authorization.

Verified Firebase results

- **Complete hybrid mission.** Dedicated headed Chrome retained Gemini Nano on D:. Firebase reported 20 `IN_CLOUD` worker responses and an `ON_DEVICE` Inspector assessment at operation #81 in 18.303 seconds. The mission preserved protected state, quarantined six versions, restored `optimizer#1 → optimizer#2` and validated 12 orders for USD 27.45 in 115.854 seconds. [Live hybrid receipt](docs/evidence/dedicated-hybrid.json)
- **App Check verified:** the operator confirmed **Check cloud authorization → Verified** in the working Chrome profile. A separate SDK-generated token was registered for the isolated verification profile under the same Web app. Sanitized network evidence shows HTTP **200** for token exchange, including **limited_use:true**. List-debug-token responses omit secret values, so a missing token field cannot establish a mismatch.
- **Cloud verified on Spark with Flash-Lite.** The diagnostic and complete recovery mission returned `IN_CLOUD` responses. Select **Cloud only** in Diagnostics or **Firebase · cloud only** in the Fulfilment lab. [Cloud diagnostic evidence](docs/FIREBASE_CLOUD_DIAGNOSTICS.md)
- Mission semantic screening uses the same Firebase adapter, a compact single-turn schema and a deterministic gate. Tests exercise isolation and receipt binding, and the recorded mission supplies a separate live inference result.
- To verify private Inspector inference, open **On-device verification** in the Fulfilment lab and click **Verify on-device Inspector** in supported Chrome. The plain-text Firebase control must report `ON_DEVICE` before the zero-cloud fixture starts. Inspect the structured SDK receipt during operator review. [Hybrid assessment and evidence](docs/HYBRID_VERIFICATION.md)
- To test pre-delivery review, open **Mission and team builder** and select a labeled **Synthetic communication case**. Inspect the captured handoff, affected dependencies and operator disposition. [Product candidate and test receipts](docs/PRODUCT_POLISH.md)

### Local verification and App Check troubleshooting

1. Open http://127.0.0.1:5173/ in the working Chrome profile. Go to **AI Diagnostics → Check cloud authorization**. It reports only public app/origin identifiers, status and latency. A verified exchange does not establish model execution. Each later inference obtains its own fresh limited-use token.
2. The current operator profile is already registered and verified. For a **new profile/origin that returns HTTP 403**, open **Chrome DevTools → Console** and privately copy that profile's SDK-generated debug token. localhost and 127.0.0.1 have separate browser storage.
3. Open [Firebase App Check for this project](https://console.firebase.google.com/project/agent-inspector-4951d/appcheck/apps). Select **Agent Inspector** (app ID **1:548155626873:web:c0fce0bb8ed103cd688ba8**) → **Manage debug tokens** → **Add debug token**. Register only the new profile's token; never paste it into chat or a tracked file. **Keep enforcement enabled.** No token re-registration is indicated when preflight is verified.
4. For a deliberate cloud test, select **Cloud only → Run diagnostic** and inspect the actual SDK source. Cloud diagnostics allow 120 seconds and make no automatic retry. Distinguish a service HTTP 500 from App Check exchange 403. Stay on Spark.
5. For local execution, use Chrome Desktop 139+ with compatible hardware. Choose **Local only** and the desired text/JSON settings, click **Download local model**, wait for initialization, then run the request. Check actual **ON_DEVICE**. Avoid resetting the already-working browser profile or its site data.
6. For mission screening, use **Initialize local** inside the control room's Hybrid Intelligence panel. New mission → Security options selects local-first screening for suitable sanitized messages or local-only for confidential evidence. Confidential documents are never included in cloud-agent contexts or released by cloud tools, even if a local classifier passes them. A failed local-only screen never uploads the confidential content.

No login is currently required. If authentication expires, run:

```powershell
npx -y firebase-tools@latest login
```

Optional Google operator sign-in requires enabling Google in Firebase Authentication and authorizing localhost/127.0.0.1 without scheme or port. The replay and browser planning sandbox work offline from Firebase. The separately built judging candidate uses production App Check for an optional synthetic advisory assessment. Start local experiments with the dedicated Chrome launcher in the verification guide. [Hybrid setup](docs/HYBRID_VERIFICATION.md) · [Production candidate](docs/RELEASE.md)

Official references: [hybrid setup](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started), [configuration](https://firebase.google.com/docs/ai-logic/hybrid/web/configuration-options), [models](https://firebase.google.com/docs/ai-logic/models), [App Check](https://firebase.google.com/docs/ai-logic/app-check), [debug provider](https://firebase.google.com/docs/app-check/web/debug-provider).

## Routing, resources and honesty

Cloud agent conversations/planning/reconciliation use ONLY_IN_CLOUD. Semantic security screening is single-turn structured inference: PREFER_ON_DEVICE for sanitized suitable input, ONLY_ON_DEVICE for confidential input. Device initialization occurs only through a user-interaction handler. Local models receive no tools or multi-turn agent conversation.

The UI records actual SDK response.inferenceSource, normalizing enum values to ON_DEVICE/IN_CLOUD. Missing responses display UNKNOWN/FAILED, never a guessed source. Request logs include actual response latency and selected mode. No countTokens(), direct Gemini REST or third-party generative API is used.

Workspace defaults remain 20 cloud-capable attempts and 24,000 estimated tokens, with concurrency 2 (maximum 3). Mission ceilings and per-actor resource limits apply additionally. Cloud missions with many structured turns/screens may exhaust these defaults; adjust explicitly in Budget & usage if needed, within the hard ceilings and your project's actual free quotas. Requests stop before overspending; dispatched failures/cancellation stay charged conservatively. Input estimates use UTF-8 bytes plus the chosen output allowance (Diagnostics 512, structured actors 1024, screens 128). The screen requests at most eight summary words with a 96-character schema bound. The cloud output allowance does not impose a Chrome Prompt API token cap; the local JSON schema and short prompt constrain the response. No local latency improvement is claimed until measured. These are **estimates**, not exact model tokenization, schema/thinking usage, a bill, or guaranteed project-wide enforcement. The app makes no automatic quota retries.

The scheduler validates at most 24 tasks, queues at most 24 requests and allows only one live mission. Mission estimates are reserved synchronously before any async dispatch, including semantic screens, so parallel tasks cannot reuse the same remaining allocation. This conservative mission allocation is separate from actual SDK dispatch accounting; a failed preflight can leave an unused allocation for that run. Agents have finite turns/inboxes/messages/tools; the mission has finite turns/messages/tokens, depth/population limits and a failure circuit breaker. Different strategies can be run on the same fixture, but the app reports observed runs rather than inventing a universal speedup.

## Storage and security boundaries

The original browser scenarios demonstrate client-side policy and observability. The fulfilment lab uses a local Node service to own approvals, verification and execution receipts. The service trusts the host and local operator. Firebase quota is project-wide, and the app's browser and mission budgets apply within their respective runtimes. [Local trust boundary](docs/FULFILMENT_EXPERIMENT.md#boundary-audit)

Raw confidential evidence remains in live memory and is excluded from cloud prompts. Model text is rendered as text, never evaluated. No shell commands, OS secrets, real deletion, production changes, external transmissions, Firestore, Cloud Functions or paid backends are exposed by sandbox tools.

LocalStorage retains agent lifecycle/proposals and conservative workspace usage. IndexedDB retains up to **5,000 audit events**; dashboard memory retains **2,000**. V2 traces store redacted, observable messages/public summaries/artifact/tool/decision snapshots for replay. Raw credentials/debug tokens and private chain-of-thought are excluded. Pattern redaction is defense in depth, not a guarantee against all secret formats; use synthetic evidence in this hackathon environment. Clearing browser data removes records and resets local limits. Export retained events from Inspector before they age out. Truncated histories cannot fully reconstruct missing records; interrupted missions restore read-only, never auto-resume model calls. Pending grants do not become executable through replay.

## Architecture

The Emergent Collective Intelligence Lab runs a separate ten-specialist experiment over distributed synthetic data. **Latest recorded cloud run** shows 16 Firebase responses, three verified model-written handoffs and one recalled message in a later request. The mission stopped at its estimate ceiling before accepting a task. The deterministic fixture exercises voluntary ownership and validates all 12 shipments at USD 27.45. [Open the local lab](http://127.0.0.1:5173/#emergent) · [Read the evidence and reproduction instructions](docs/EMERGENT_LAB.md)

- src/v2/contracts.ts — strict action, message, task, artifact, screening and mission contracts.
- src/v2/runtime.ts — event-driven actor dispatch, mailbox consumption, delegated DAG work, newborn proposals and resource controls.
- src/v2/gateway.ts — independent message/tool policy, descriptors, harmless sandbox state, idempotency and exact approvals.
- src/v2/dag.ts, blackboard.ts, policy.ts — assignment/dependencies, optimistic versioned findings, redaction and role instructions.
- src/v2/store.ts, replay.ts — runtime records, bounded trace persistence/recovery, replay and measured analytics.
- src/v2/fixtures.ts, scenarios.ts — clearly labeled deterministic policies and six reproducible scenarios.
- src/v2/ControlRoom.tsx, TrafficGraph.tsx, StudioPages.tsx, v2.css — control room, actual traffic/inspection, messaging, lab and analytics.
- src/lib/firebase.ts — shared Firebase/App Check/auth/inference adapter, bounded SDK dispatch, output schemas and actual-source accounting.
- src/runtime/ — preserved V1 engine/scheduler/security; V2 extends the existing BoundedScheduler rather than introducing another framework.
- src/components/ — preserved agents/governance/budgets/diagnostics and upgraded mission configuration.

See the [architecture and Firebase integration](docs/ARCHITECTURE.md), [judging and submission guide](docs/SUBMISSION.md), [release and verification guide](docs/RELEASE.md), [visual direction](docs/UI_DIRECTION.md) and [engineering requirements](AGENTS.md).

## Checks and development integrations

```powershell
npm test
npm run test:e2e
npm run build
npm audit --audit-level=moderate
```

Browser tests use installed Google Chrome and an isolated **test-mode server on port 5174**. Tracked .env.test blanks override the real .env.local, so automated UI tests cannot call the configured project. Unit tests use mocked inference. Explicit operator-authorized live verification uses the development app on 5173 separately; scripts/verify-live.mjs stores only sanitized status metadata under ignored .playwright, never debug tokens.

Four official Firebase skills are installed in .agents/skills. Project MCP configuration lives in .codex/config.toml and .mcp.json. scripts/firebase-mcp.mjs is a development client for the official Firebase CLI MCP server, used to inspect billing/project state and provision AI Logic; it is separate from runtime sandbox tools. Remote operations require the authenticated account and explicit project context. The separate Firebase plugin installation has not been verified. Editor extension recommendations are not a claim that extensions were installed.

Dependencies, .env.local, tokens, Firebase logs, live browser profiles, screenshots, test reports and generated builds remain ignored. The static walkthrough uses classic Firebase Hosting on Spark. [Apache 2.0 license](LICENSE)
