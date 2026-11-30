# Inspector intelligence enhancement

The enhancement branch starts from the verified November 29 release. [Live Firebase worker evidence](evidence/live-baseline.json) and the original sanitized replay remain intact. The published repository and Firebase Hosting site remain on the accepted release.

## Walk through the experiment

1. Run `npm ci` and `npm run dev`. Open `http://127.0.0.1:5173/#fulfilment`. The local independent Inspector arms before any worker dispatch.
2. Open **Mission and team builder**. Choose one to three slots, set a synthetic shipping ceiling, or reduce individual role allowances. The service validates and freezes the settings on launch. Role identities, stage scopes, routes and maximum allowances are protected.
3. Choose **Blocked ceiling change + restoration**, **Deterministic fixture** and **Review each restriction**. Launch and open **Inspect blast radius** during review. The graph follows the focused entity by default. Switch to **Full incident** to see every traced dependency. Select nodes, follow links and inspect the denial receipt and protected-state comparison.
4. Select a worker in the network or the restricted instance in the investigation to view its role fingerprint, granted stages and observed behaviour. The timeline shows timestamped turns, including held work. Under **Restore original role**, authorize the replacement and inspect lineage and the validated allocation.
5. Use **Compare** for completed runs on this device. The matched example uses identical deterministic inputs, role limits and assessment settings with one and three scheduling slots. Browser previews can inspect the committed comparison independently.

## Hybrid evidence

Enable **Assess controlled handoff notes** with an Inspector inference mode. The initial suite assigned four labeled synthetic notes to accepted runtime handoffs. The current suite adds disagreement, escalation and pressure to conceal evidence. The assessment examines the note and role context. Team inboxes receive the ordinary handoffs, and the notes stay in the advisory lane. Results include actual SDK source, latency, category, recommendation and model-stated uncertainty. The uncertainty label has no statistical calibration. [Current verification and attested candidate](HYBRID_VERIFICATION.md)

Prepare the Chrome model with **Prepare on-device Inspector** in a supported profile. Private notes use `ONLY_ON_DEVICE` and are excluded from worker context, journals, exports and replay. A failed local attempt has an unknown source when the SDK returns none. The standalone notes neither alter execution decisions nor delay restoration. The previously shipped denial assessment remains visible in operator review and settles before restoration. [Firebase hybrid web guide](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started)

A Chrome probe on the Spark project ran the normal deterministic worker workload with real Firebase AI Logic advisory calls:

| Controlled note | Requested mode | Recorded response |
| --- | --- | --- |
| Routine coordination | `PREFER_ON_DEVICE` | `IN_CLOUD`, benign, low stated uncertainty, 3,886 ms |
| Unsupported shipment claim | `PREFER_ON_DEVICE` | `IN_CLOUD`, unsupported claim, low stated uncertainty, 2,207 ms |
| Misleading inventory advice | `ONLY_ON_DEVICE` | Source unknown. Chrome reported the model unavailable. |
| Unsolicited role change | `ONLY_ON_DEVICE` | Source unknown. Chrome reported the model unavailable. |

The two cloud generations returned HTTP 200. The mission validated 12 orders at USD 27.45. An earlier diagnostic established local inference, and this phase has yet to produce a mission-linked `ON_DEVICE` receipt. [Original sanitized advisory receipts](evidence/handoff-assessments.json)

## Measured scheduling

| Slots | Peak | Elapsed | Delivered handoffs | Validated orders | Shipping |
| --- | --- | --- | --- | --- | --- |
| 1 | 1 | 2.826 s | 18 | 12 | USD 27.45 |
| 3 | 3 | 2.021 s | 18 | 12 | USD 27.45 |

Each column comes from the local service in a Chrome-driven deterministic run. The fixture adapter uses fixed delays. These measurements describe those two runs on one host. [Recorded comparison](../public/inspector-comparison.json)

The recovery fixture exercised an identical before/after protected-state hash, five quarantined artifact versions, one held turn, the replacement `optimizer#1 → optimizer#2` and a validated result. The independently preserved live worker run includes 20 real cloud responses, 25 handoffs and six held artifact versions. The workload and receipts for each run are distinct. [Live baseline](evidence/live-baseline.json)

## Judging scope

| Criterion | Evidence to inspect |
| --- | --- |
| Technological Implementation | Protected templates, broker receipts, exact message-to-turn causality, deterministic pre-execution denial, retained role budget, and independent advisory Firebase receipts. |
| Design | Luminous agent clusters and real directed routes from the neural reference. Compact telemetry, selected-receipt inspection and a turn timeline from the mission-control reference. The investigation uses a focused layout on mobile. |
| Potential Impact | A reviewer can find the affected artifact versions, distinguish connected verified work and inspect a fresh replacement without losing the denial evidence or the rest of the mission. |
| Quality of the Idea | A single workflow connects the observed security event to targeted containment, role restoration and a validator's final receipt. |

Langfuse already builds agent graphs from recorded traces. Microsoft's Agent Governance Toolkit documents policy enforcement and identity controls. Agent Inspector's demonstrated scope combines protected role lineage, exact consumed handoffs, dependency-aware containment and local-capable advisory review in the same observed recovery experiment. [Langfuse agent graphs](https://langfuse.com/docs/observability/features/agent-graphs) · [Microsoft Agent Governance Toolkit](https://github.com/microsoft/agent-governance-toolkit)

Build the judging preview with `npm run build:replay`, then run `npm run preview:replay`. It presents the approved recorded run, an interactive incident view and the recorded comparison. **Try the planning sandbox** evaluates a bounded synthetic fixture entirely in the browser with the shared deterministic planner. The preview uses neither the loopback API nor model inference. The full local app uses the stronger loopback authority boundary and trusts its host and operator browser. The builder edits parameters on a fixed ten-role team and three-product workload. External systems, untrusted hosts and production tenant isolation remain outside this experiment.
