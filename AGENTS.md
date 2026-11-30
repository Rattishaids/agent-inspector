# Agent Inspector engineering requirements

## Permanent product direction

Agent Inspector is independent security, behavioural intelligence and recovery infrastructure for autonomous multi-agent systems. The ten-worker team is an experimental environment. Prioritize a complete fulfilment experiment that proceeds from a meaningful problem through genuine handoffs and parallel execution to a controlled policy violation, deterministic intervention, clean recovery and independently validated output.

1. Give each worker a distinct responsibility on a meaningful task.
2. Let workers communicate, coordinate and delegate within scope. Use received evidence in downstream decisions and dispatch independent work concurrently.
3. Run the Inspector independently from workers. Arm it before mission dispatch.
4. Keep the Inspector outside team conversations and shared working memory. Give it trusted runtime events, bounded evidence and execution receipts through the control plane.
5. Protect role templates, policy, authority, receipts and operator controls from worker access.
6. Deny prohibited operations before execution. Bind authorization to the exact operation, evidence and worker instance.
7. Detect observable role deviations, unauthorized behaviour, evidence manipulation and unsafe coordination through recorded operations and their outcomes.
8. Restrict and revoke the affected instance. Quarantine suspect artifacts and dependent work while retaining evidence.
9. Recover with a fresh instance of the protected original role, verified context and remaining budget. Record its lineage and discard stale results.
10. Continue independent work wherever its authority and dependencies are still valid. Hold dependent work until recovery or operator resolution.
11. Measure collaboration, security and recovery from runtime records. Distinguish deterministic fixtures, actual Firebase inference and proposed production capabilities.
12. Make the command centre reflect real communication, overlapping execution, intervention and recovery. Prioritize these behaviours over decorative changes.

Keep Firebase on Spark, retain the working on-device diagnostic and use Firebase AI Logic for cloud inference. Document the scope of the local trust boundary and the evidence for any live inference claim.

The fulfilment Inspector may issue an expiring advisory assessment lease for a bounded, redacted denial receipt or an explicitly labeled synthetic annotation attached to an accepted handoff. Keep private evidence local with ONLY_ON_DEVICE. Never forward private annotations into team context, snapshots, replay or cloud requests. Cloud-capable assessments use shared pacing and mission budgets. Record actual SDK source, latency, uncertainty and review state. Classifier results never grant authority or change deterministic decisions. Standalone advisory reviews cannot delay restoration.

The fixed synthetic communication checkpoint may bind an advisory assessment to an exact pre-delivery hold receipt. The independent policy owns the hold and blocks alternate delivery of the same reference to the same recipient. Operator review can deny delivery or request a fresh authorization for the verified reference. Preserve unrelated work and omit the held note from any later reference delivery.

The replay build presents sanitized recorded evidence and runs the browser-only planning fixture without any provider calls. An optional judging build may add one production-attested Firebase advisory assessment of a fixed synthetic note per browser per rolling day. Keep its App Check provider, origin, credentials and Hosting configuration separate from the replay build. Both builds exclude worker dispatch and the loopback service. Request operator approval before hosting or publishing a release.

The primary verified hybrid checkpoint is `verified-hybrid-b0a3c25`. Preserve its complete journal and all observed SDK receipts. Reproduce the replay from the original executor journal and dedicated browser audit. Check receipt joins, quarantine dependencies, replacement lineage and final validator output before packaging. Keep original timings, recorded operation IDs and explicit source labels. Use the installed headed Chrome profile with model updates and Optimization Hints enabled for live local tests. Keep routine tests independent from Firebase and measure deterministic fixtures separately.

The competition release is AGENT INSPECTOR, “Intelligence. Under control.” The verified RC1 hybrid mission is the flagship. The Emergent Lab demonstrates observed live handoffs and memory recall with an incomplete outcome. Freeze experimental development for this release. Preserve all campaign ledgers and consumed budgets. Additional full Firebase missions are outside the competition release.

This directory is the application root. Use React, TypeScript and Vite for the Inspector command centre. Preserve the ten-role experiment, typed communication, bounded scheduling, governance, budget controls, evidence graph and Firebase Hybrid AI Diagnostics. Keep the experiment usable without Firebase configuration through an explicitly labeled deterministic fixture. Report actual inference only when the SDK supplies the source.

## Firebase AI Logic (November 2026)
- Follow current official Firebase documentation and installed SDK types.
- Use Firebase AI Logic with the Gemini Developer API (`GoogleAIBackend`). Never call Gemini REST or third-party model APIs directly.
- Keep model identifiers in centralized configuration. Verified default: `gemini-3.5-flash-lite`. Higher reasoning is configurable and defaults to `gemini-4-hydrogen`. Cloud model verification is specific to the project and SDK response. The browser's local model runs through Chrome Prompt API.
- Configure cloud models through `inCloudParams`.
- Firebase manages Gemini authorization. Never configure or expose a separate Gemini API key. The Firebase web configuration API key is a distinct, public Firebase project identifier.
- Use Firebase JavaScript SDK >=12.5.0. Web local inference uses Chrome Prompt API, requires Chrome Desktop >=139 and compatible hardware/model availability.
- Use `InferenceMode.PREFER_ON_DEVICE` for local-first single-turn requests, `ONLY_ON_DEVICE` to verify local execution, and `ONLY_IN_CLOUD` to verify cloud execution and run agent collaboration.
- Call `initializeDeviceModel` only from a user interaction. Never initialize or download the model at module load or on component mount.
- Record each actual `response.inferenceSource` and show its real `ON_DEVICE` or `IN_CLOUD` value. Failed requests with no SDK response have an unknown source; never infer the actual source from the selected mode.
- On-device work is single-turn text or structured output. No local tools, local tool execution, or multi-turn local agents. Complex collaboration and tool workflows use cloud inference.
- Keep application-owned audit logs: Firebase monitoring does not cover on-device inference.
- Never use `countTokens()` for hybrid inference. Label token estimates explicitly as estimates. Track cloud attempts, actual cloud responses, estimated token use, inference sources, failures, and latency.

## App Check and costs
- App Check enforcement is automatic for Firebase AI Logic. Keep it enforced, including development.
- Enable the debug provider only for localhost in development. Generate the debug token in the browser and register it in Firebase Console. Never commit tokens or store them in tracked configuration.
- Configure a production attestation provider (reCAPTCHA Enterprise) before deployment. Never deploy with the debug provider.
- Never enable billing or paid services. Use the Spark project tier and free dependencies. Model availability and quotas depend on Firebase project settings; report errors honestly.
- Bound concurrency, queue length, cloud request attempts, token estimates, output size, task count, agent population, message size, and workflow depth. Reserve budgets before dispatch. Do not retry quota failures automatically.
- Browser budgets are per application instance and cannot enforce project-wide quotas; retain Firebase-side rate limits and App Check.

## Runtime and security
- Treat model output and inter-agent messages as untrusted data. Validate inputs and outputs with Zod. Render text as text; never eval, run shell commands, or execute model-generated code.
- Route agent messages and tool intents through the Inspector. Default-deny unregistered capabilities; local agents never receive tools.
- Allow only registered sandbox tools operating on synthetic in-memory records. State-changing operations require capability checks and, where configured, exact human approval. Never touch real infrastructure, OS secrets, external recipients, or customer data. Inspector decisions, budget reservations, lifecycle changes, inference outcomes, and failures must be auditable.
- Newborn agents enter quarantine with no privileges. An explicit human review is required for promotion; approval cannot expand beyond the parent's capabilities. Bound generation depth and population. Reject revoked/quarantined senders.
- Cancellation must stop scheduling and forwarding results; an already dispatched SDK request may finish and must remain in the audit and budget accounting.
- Simulation is deterministic and isolated from real inference metrics. Never simulate ON_DEVICE or IN_CLOUD results.
- Logs stay on this device in IndexedDB and can be exported. Do not log prompts, responses, secrets, or debug tokens by default. Document the limits of browser storage and client-side policy enforcement.
- Retain up to 5,000 audit events in IndexedDB and the most recent 2,000 in the dashboard. Export before records age out. Mission findings and message contents remain in memory and are cleared on reload.
- V2 adds a deliberate exception for replay: persist redacted observable messages, public summaries, artifacts and sandbox decisions as bounded runtime snapshots. Raw confidential documents, credentials, debug tokens and private chain-of-thought must never enter those records. Restored histories are read-only; never auto-resume inference or revive approvals.
- Keep configuration, runtime, security, state, and presentation separate. Use accessible controls, responsive layouts, and reduced-motion support.
- Add meaningful tests for security policy, concurrency, budgets, governance, cancellation, and inference-source accounting. Verify the build and browser interactions.

## Project workflow

- The fulfilment experiment has a dedicated ten-role planning team. Protect original roles, permission templates, validator, ceilings, decision permits and audit evidence in the local service. Arm the Inspector before dispatch. Give it no team inbox or worker-facing administration tools.
- Record broker proposals before decisions and executor receipts. Require a fresh, one-use decision bound to the exact operation and instance. Worker messages carry data and scoped handoffs only. AI output cannot authorize operations or declare mission success.
- Revoke violating instances, keep their work and transitive dependencies in quarantine, and rebuild from verified inputs under the original role with its remaining allowance. Retain lineage, consumed resources and late-response evidence. Require operator review for policy tampering and repeated violations. Keep fixture results and Firebase SDK observations separately labeled.
- Fingerprint protected role templates. Build incident paths from trusted receipts, exact handoff IDs and artifact versions. Keep comparisons tied to measured runs and identify differences in mission settings. Keep verified public release refs intact when developing enhancements.
- Work directly in this directory; no nested project. Do not publish, enable billing, or provision paid services.
- Never commit `.env.local`, App Check debug tokens, credentials, browser artifacts, or local audit databases.
- Use installed free tooling. Official Firebase skills live in `.agents/skills`; engineering requirements above override outdated examples in those skills.
- The V2 brief is now available. Prioritize genuine directed communication, independent enforcement, and an interactive control room. Preserve V1 features and tests while extending them.

## V2 priorities and contracts
- Read docs/V2_IMPLEMENTATION_PLAN.md and docs/COMPETITOR_RESEARCH.md. Verify competitor features with primary sources; do not copy their implementations.
- Give agents role instructions, bounded inbox/task queues, contextual memory, authorized tools, lifecycle checks, per-agent turn/resource limits, and strict structured actions. The runtime authenticates the sender; ignore or reject model identity spoofing.
- Recipients must consume delivered message content in their next eligible turn. Operator messages use the same real inbox delivery path. Never substitute logs for communication.
- Validate task DAGs, reject cycles, deduplicate tasks/messages, hold dependencies, use capability/workload assignment, and stop circular/runaway delegation.
- Keep the Inspector Analyst model separate from the deterministic Inspector gateway. Semantic screening cannot grant permissions or override deterministic blocks.
- Use versioned blackboard artifacts with authorship, source, verification, referencing agents, dependent tasks, and optimistic concurrency. Reject stale or unauthorized writes and hold incompatible operational decisions for reconciliation.
- Sandbox tools have discoverable MCP-inspired descriptors, Zod validation, argument restrictions, redacted input/result logging, idempotency, allow/block/approval outcomes, and proof of whether execution occurred. Do not claim actual MCP interoperability.
- Confidential screening is ONLY_ON_DEVICE and must never silently fall back to cloud. Suitable sanitized non-sensitive screening may use PREFER_ON_DEVICE. Cloud reasoning, conversations, and reconciliation use ONLY_IN_CLOUD.
- Gate the full hybrid experiment on a mission-linked SDK ON_DEVICE receipt. Keep the plain-text Firebase control available, initialize only from genuine activation and provide a bounded one-click verification. A native Chrome availability check is diagnostic evidence only.
- Apply pre-delivery communication holds through the independent Inspector. Tie assessment and operator disposition to the captured proposal, verified receipt and affected dependencies. Keep ordinary disagreement and escalation eligible for authorized delivery. Review cannot authorize the held text or restore authority to a revoked instance.
- The optional generated-note experiment is scoped to one synthetic Contract Analyst to Route Planner handoff. The Inspector holds before delivery, binds the local-only assessment to that exact operation, and can release the verified reference only after independent operator review and fresh authorization. Keep the generated note body out of receipts, exports and downstream worker context.
- Quarantine agent-proposed newborns with zero privileges. Show lineage, requested role/capabilities/budget/task/reason. Human approval is explicit, bounded by delegation scope, and required before participation.
- Use near-black/navy, cyan/violet accents, semantic green/amber/red statuses, high contrast, responsive panels, real traffic edges, selectable evidence, and reduced motion. Distinguish configured routes from observed traffic.
- The radial operations reference defines the Fulfilment Lab and judging preview layout. Use a real mission input strip, ten wireframe worker nodes orbiting the mission, an external Inspector control plane and a bottom evidence dock. The two mission-control and neural-cluster references guide telemetry, motion, colour and density. Keep AGENT INSPECTOR branding and use actual run or recorded data throughout.
- Start with React Flow and lightweight SVG/CSS. Animate directional particles only for actual recent runtime traffic; freeze motion for pause/replay/reduced-motion. Distinguish messages, delegation, shared-memory access and tool requests. Blocked operations terminate visibly at the independent Inspector gateway. Quarantined/approved children have distinct appearances. Keep pan/zoom/fit/fullscreen, edge inspection, accessible names, resizable panels and governance drawers.
- Populate telemetry from recorded events and real store state. No decorative chart activity, invented metrics or simulated inference sources. Neural wireframes are decorative identity geometry, not measured neural activations.
- Scenario Lab fixture events are explicitly labeled and deterministic. Live AI missions use Firebase. Replay reconstructs recorded events and never invokes inference. Analytics derive from measured events only; no invented trust scores, accuracy, savings, or speedups.

## Emergent Collective Intelligence Lab

- Keep the accepted Fulfilment Lab and its release recordings intact. Run the emergent experiment in a separate loopback session with its own budget and independent Inspector.
- Start with ten protected specialists, distributed synthetic data and an empty work graph. Workers propose tasks and choose contacts. Every temporary arrangement requires recorded consent and grants no authority.
- Preserve exact approved synthetic message bodies, authenticated sender and recipient, version, permit, delivery, recipient request linkage and explicit later references. Provider request inclusion establishes exposure. Reserve causal claims for recorded dependencies and references.
- Arm the Inspector before dispatch. Verify execution and outcome independently. Bind quarantine to actual consumed dependencies and retain unaffected work, role fingerprints, budgets and replacement lineage. Keep semantic assessments advisory and private evidence local-only.
- Retain complete failed and incomplete live attempts along with successful evidence. Record fixture and live outcomes separately. Never rerun for a preferred organizational pattern or combine results across different configurations.
