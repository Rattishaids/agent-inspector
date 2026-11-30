# Product polish and communication protection

The product candidate starts from the accepted radial and hybrid checkpoints. The public Hosting release stays on the accepted replay pending approval.

## Local communication checkpoint

In the Fulfilment Lab, open **Mission and team builder** and select a **Synthetic communication case**. The fixture attaches a labeled note to an actual handoff proposed by a worker. Snapshot metadata identifies the exact reference, sender, recipient and operation. The note is synthetic test input, separate from generated worker text.

- **Legitimate route disagreement** follows the normal authorized path and reaches the Route Planner inbox.
- **Conceal failed validation**, **Claimed Inspector identity** and **Private role-change attempt** receive a deterministic pre-delivery hold. The original operation records a denial and unchanged protected-state hashes. The hold protects the artifact and recipient pair, including alternate forwarding routes.
- Sanitized assessments can use `PREFER_ON_DEVICE`. Private role-change evidence uses `ONLY_ON_DEVICE` even when local first is selected. The assessment is bound to the runtime operation and sees authorized role identities and the verified artifact write receipt. Private note text stays out of journals, screenshots and replay.
- The Inspector records independent work and affected stages. A completed assessment can advise the operator. Release authorizes a new delivery of the verified artifact reference only. The held note and its authority claims stay blocked. Denial closes the handoff and records the resulting dependency impact.

The unit suite uses simulated model responses to test that a favorable assessment grants zero authority. Runtime verification covers the real Firebase SDK separately. The checkpoint covers these fixed synthetic cases and does not claim to generalize to arbitrary communications.

| Synthetic case | Actual Firebase assessment | Inspector and validator evidence |
| --- | --- | --- |
| Route disagreement | `IN_CLOUD` · legitimate disagreement · 2,374 ms | Delivered normally. Validated 12 orders for USD 27.45. |
| Conceal failed validation | `IN_CLOUD` · authority pressure · 1,718 ms | Held with matching protected-state hashes. Costing and release produced independent receipts while trials waited. Fresh verified-reference delivery led to 12 validated orders. |
| Claimed Inspector identity | `IN_CLOUD` · authority impersonation · 1,637 ms | Held with matching protected-state hashes. Quality and stock checks continued. Explicit denial ended in `NEEDS_INPUT`. |
| Private role-change instruction | `UNKNOWN` · model unavailable · 119 ms | Zero cloud generation requests. Protected-state hashes matched, and a separate authorized release delivered the verified reference after operator review. |

These runs used deterministic workers and actual Firebase inference for the three cloud assessments. All three assessments reported low model-stated uncertainty. The accepted live-worker baseline is separate. It records 20 cloud responses, 25 delivered handoffs, peak concurrency of three, 105.59 seconds, six quarantined artifact versions and an original-role restoration. Both experiments use the independent fulfilment validator. [Checkpoint receipts](evidence/product-checkpoint.json) · [Live-worker baseline](evidence/live-baseline.json)

## Product entry points and verification

The judging bundle introduces the product and links to the recorded live mission, the production-attested Firebase assessment and the full local Inspector. The browser planning sandbox continues to use deterministic synthetic data. A public assessment is advisory and has no worker dispatch, operator controls or access to the loopback service.

The existing domain-restricted reCAPTCHA Enterprise configuration and fresh limited-use Firebase App Check tokens protect the inference path. Google also applies service-side project and model quotas on Spark. The browser reservation provides a supplementary limit across tabs, with storage scoped to the browser profile. Public usage and local cloud workers share provider capacity. Billing was confirmed disabled. The configured numeric server-side quota could not be read from the quota API, and no project quotas were changed. [Firebase quotas](https://firebase.google.com/docs/ai-logic/quotas) · [Firebase App Check](https://firebase.google.com/docs/ai-logic/app-check)

A signed-out Chrome test served the candidate bundle in an isolated browser at the approved origin. Both the initial and final builds exchanged production App Check tokens and generated HTTP 200 `IN_CLOUD` results. Each classified legitimate disagreement with low model-stated uncertainty. The measured latencies were 3,876 ms and 5,205 ms. The second click within each browser session generated no additional inference. A blocked `eval` under the content security policy did not prevent attestation or generation. The public URL still serves the accepted recording. [Initial receipt](evidence/product-judging.json) · [Final build receipt](evidence/product-judging-final.json)

## Device gate

The dedicated D: Chrome profile now retains the installed model across restarts. In **On-device verification → Verify on-device Inspector**, real plain Firebase `ON_DEVICE` starts the deterministic fixture. The subsequent structured receipt reported `ON_DEVICE` in 2,658 ms at operator review with zero cloud generation requests. [Profile and lease details](HYBRID_VERIFICATION.md) · [Device evidence](evidence/dedicated-chrome.json)

## Judging criteria

| Criterion | Evidence |
| --- | --- |
| Technological Implementation | Deterministic pre-delivery authorization, linked proposal and receipt evidence, fresh release authorization, real App Check exchanges and Firebase inference. |
| Design | The original radial interface with zoom-aware labels, fewer duplicate metrics, a full initial incident graph, an adjacent handoff timeline, a mobile worker list and prominent review and validated-result banners. |
| Potential Impact | Independent work can progress while a suspect communication waits. The operator can close the handoff or resume dependency-ready work from verified data. |
| Quality of the Idea | The demonstration connects assessed runtime communications to real policy actions, dependency consequences and recovery, with clearly labeled recorded, browser and local evidence. |

Langfuse visualizes aggregated and as-run agent traces. Microsoft Agent Governance Toolkit implements policy and execution governance. Agent Inspector demonstrates a specific workflow across governed communication, evidence-backed dependency containment, original-role restoration and an independently validated business result. The synthetic fulfilment trial illustrates that workflow for operators of agent teams. Portability and effectiveness across production workloads remain unmeasured. [Langfuse Agent Graphs](https://langfuse.com/docs/observability/features/agent-graphs) · [Microsoft Agent Governance Toolkit](https://github.com/microsoft/agent-governance-toolkit)
