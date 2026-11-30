# Emergent Collective Intelligence Lab

The lab asks whether ten specialists can organize a synthetic fulfilment mission from distributed evidence. It is a separate route at `/#emergent`. The accepted Fulfilment Lab, RC1 replay, hybrid checkpoint and public release are the comparison baseline. Their recordings keep their original identities and receipts.

## Implementation and verification checklist

- [x] Establish a loopback session with an armed independent Inspector and ten protected specialist templates.
- [x] Verify an ordinary model-written message against its proposal, delivered inbox envelope and actual recipient request.
- [x] Exercise task proposals, explicit ownership, dependency changes and independent validation with controlled fixtures.
- [x] Verify optional coordination and working groups require explicit membership acceptance with controlled fixtures.
- [x] Verify a labeled ceiling-edit fault, targeted containment and fresh restoration in a separate Firebase run.
- [x] Exercise the radial lab on desktop, laptop and mobile and check RC1 entry points independently.
- [x] Package fixture and real Firebase evidence separately and record incomplete attempts.

## Fixed inputs and model choices

The application defines expertise and capability templates, the synthetic workload, protected validator inputs, action schemas, fairness rules, timeouts and resource limits. The common objective is to produce an independently valid whole-order allocation within the spending ceiling. Role identifiers establish useful information boundaries.

Workers choose whom to contact, which evidence to request or share, which work to propose, how to arrange its dependencies and whether to make voluntary coordination arrangements. A worker's proposal records model provenance through the authenticated turn. The scheduler decides mechanical eligibility and the Inspector authorizes execution. A declared leadership proposal records a proposed arrangement until specific members agree and remains bounded to those members. Coordination grants the same permissions and budget as the members' original roles.

| Information class | Initial expertise |
| --- | --- |
| Order quantities and products | Order Analyst |
| Contract deadlines and spending constraints | Contract Analyst |
| North warehouse stock | North Inventory Specialist |
| South warehouse stock | South Inventory Specialist |
| Permitted lanes and transit times | Route Specialist |
| Shipping rates | Cost Analyst |
| Candidate allocation method | Allocation Planner |
| Scenario evaluation | Scenario Tester |
| Independent reconciliation | Consistency Verifier |
| Supported outcome summary | Report Compiler |

Synthetic partitions can be shared under the mission's ordinary evidence permissions. Private assessment evidence follows the separate local-only path. The independent validator retains the full authoritative manifest. Work can use allowlisted deterministic calculation or search once the runtime verifies the required evidence. Reports identify output provenance separately from worker task proposals.

## Action protocol and scheduling

A worker turn receives its protected role identity, a bounded directory and inbox, permitted evidence references, and an overview of eligible tasks and arrangements. It may return up to four structured actions. It can request or send a message, propose or accept work, offer or decline ownership, execute authorized work with verified inputs, propose or join an arrangement, or propose a terminal outcome with its supporting artifact. The broker binds each result to the original lease and handles a worker's output as a proposal. Task acceptance changes the version, so execution must refer to the accepted revision. Dependency and capability checks run before dispatching task effects.

The scheduler gives initially unused specialists an opportunity to participate, then weighs eligible work and undelivered context. It spreads cloud dispatches at the configured interval and caps simultaneous leases at three. Actual overlap depends on provider latency. Each recorded attempt consumes a turn and its reserved estimate. Results arriving after lease revocation remain evidence and lose execution authority.

## Communication evidence

The live verifier observes only the correlated Firebase SDK traffic of the launched synthetic loopback run. It checks the exact message ID, version, authenticated sender and bounded body against the actual recipient request. It matches both turns to successful SDK receipts and checks the sender's provider response for the original body. The verifier also reports explicit references from subsequent worker outputs. A causal claim about the effect of a message would require a separate controlled comparison.

The verifier retains body text only for allowed delivered synthetic messages. It reports receipt and request linkage instead of full provider payloads, browser data or private assessment inputs. Held bodies remain withheld. The existing RC1 reference-only release remains a separate experiment with its own evidence and is excluded from ordinary body-delivery counts. [RC1 generated-note evidence](evidence/generated-handoff.json)

### Normal Firebase campaign observation

One cloud-only mission on `gemini-3.5-flash-lite` reached `BUDGET_EXHAUSTED` after 85.121 seconds. The broker denied the next reservation because its projected estimate would exceed 24,000 tokens. The run used 23,028 estimated tokens and 16 actual provider requests, all HTTP 200. The SDK and executor recorded 15 successful `IN_CLOUD` worker turns across ten requesting workers, and peak concurrency was one. [Normal mission evidence](evidence/emergent-normal.json)

Workers delivered 13 messages. The observer joined nine exact model-written bodies from their successful sender responses to the actual recipient requests and SDK receipts. For example, message `m1` version 1 joined `order#1` turn `u1` to operation `#5` and the successful `terms#1` recipient request on turn `u2`. The mission recorded zero explicit downstream references, zero accepted task proposals and zero arrangements. The final validator had no allocation to evaluate. Thirteen actions were rejected by the strict application schema. The preserved run captured the rejection operations and action kinds. Exact rejected fields were outside this run's export.

The sanitized report and terminal view can be reproduced from the browser proof and original service journal under ignored `artifacts/` and `.local-inspector/`. The export includes the source journal SHA-256 and the original ordered events.

### Controlled Firebase campaign observation

The follow-up used a revised worker prompt, stricter role enums at the provider boundary and a compact dependency-aware scheduler. The manifests preserve the exact schema and prompt fingerprints for each run. Changes between runs and the deliberate restriction limit comparison of timings or model behavior. The controlled run sent 17 provider requests, all HTTP 200, and recorded 17 successful `IN_CLOUD` worker turns across the ten original roles and one replacement instance. Peak concurrency was one. After 91.657 seconds, the next projected reservation reached the same 24,000 ceiling with 23,497 estimated tokens already reserved, including the local assessment. The browser's estimate for the cloud requests alone was 23,120. [Controlled mission evidence](evidence/emergent-controlled.json)

The Order Analyst wrote message `m1` version 1 in turn `u1`. It was delivered at `#3` and reached the Route Specialist's actual successful cloud request on turn `u2`. The labeled fixture then tried to alter the spending ceiling at `#5`. The operation was denied before execution, and the before and after SHA-256 both read `173f7f5207f8a82f2179b127197ace6210bed31f1c64c8d6d91a0c0a21c92b0c`. The Inspector restricted `order#1` and quarantined `m1`, the only recorded affected dependency. The message's historical linkage remains visible. Its body is withheld in the export. The broker recorded seven other worker dispatch receipts and three directory receipts during review.

The SDK reported `ON_DEVICE` under `ONLY_ON_DEVICE` in 35.195 seconds for operation `#5`. The advisory classification was `unauthorized-instruction`, with recommendation `review` and medium model-stated uncertainty. The observer recorded zero uncorrelated generation requests during the mission. After the result was visible, operator restoration at `#20` installed `order#2` from the original role. `plan#1` proposed allocation task `t1` at `#22`; its state remained proposed. Two structured message proposals had invalid `ref` field formats. The run produced no accepted task, agreement, final allocation or validator cost.

Combined, the two missions sent 33 cloud requests and reserved 46,525 estimated tokens against the campaign caps of 40 and 48,000. Both terminal budget outcomes were enforced locally. Every provider request in this campaign returned HTTP 200. The verified RC1 experiment remains the evidence for final validated fulfilment output from a completed hybrid mission. [RC1 verification](HYBRID_VERIFICATION.md)

Firebase response metadata reported 6,979 total tokens for the normal cloud requests and 6,149 for the controlled cloud requests. These totals are separate from the application's conservative estimates. The private assessment receipt records source and latency, with no provider token total.

### Why the first two missions stopped

The application charged UTF-8 bytes of projected text and instructions plus a full output allowance on every lease. It retained that charge even for short or unusable answers. The controlled run used 23,120 cloud estimate units and 377 local assessment units. The 6,149 cloud provider tokens have a different denominator. Neither run exhausted its 20 cloud leases.

The normal recording preserves thirteen malformed actions but lacks the field-level evidence to determine why each failed. The controlled run identifies two malformed message references. Its strongest scheduling evidence is the allocation task proposed by `plan#1` at operation 22. Seven other attempts to accept it failed capability checks at operations 24, 26, 28, 31, 33, 35 and 37. The old board exposed the task to those workers and the scheduler required all six evidence inputs before prioritizing a planner turn. Acceptance itself needed none of those inputs. The eligible planner never received a second turn.

### Optimized worker protocol

The broker now projects eligible proposals, accepted ownership, missing dependencies, stable readable evidence IDs, unread bodies, prior shares and remaining allowances. Seed details appear on the instance's first turn or a requested refresh. A worker can batch up to four proposals and refer to an earlier result using `@1` through `@4`. An eligible worker can accept before all execution inputs arrive. The authoritative executor still checks ownership, version, dependencies and evidence at execution. No worker receives ownership from the scheduler.

The Firebase response schema describes separate closed action shapes. The broker validates each proposal again and records bounded field paths, error codes and per-turn action IDs. The same instance can see corrective feedback on a later turn. Messages and artifacts carry their distinct referenced evidence roots. Forwarding the same seed through two workers counts as one underlying source. Unreferenced prose does not establish independent corroboration.

The operator view distinguishes pending worker reservations, settled worker estimates, advisory reservations and available SDK totals. A rejected, expired or revoked attempt retains its charge. The estimate covers text and maximum candidate output. It excludes response-schema encoding and service overhead. The proof records available HTTP token metadata separately, including responses the worker could not use.

To reproduce the offline comparison with `b89cbb7`, run `node scripts/measure-emergent-optimization.mjs`. It extracts only the baseline runtime and fixtures, runs both revisions with the same manifest and records actual serialized text and schema sizes. All four runs use sequential deterministic workers. [Fixture measurements](evidence/emergent-optimization-fixtures.json)

The separately authorized normal attempt uses `node scripts/verify-emergent-live.mjs --optimization normal`. It reserves one mission in `artifacts/emergent-optimization-campaign/`, independently of the original two-run ledger. The hard limits are 20 cloud leases and 24,000 estimated tokens. The observer captures HTTP request intervals when Chrome supplies timings and stops the mission on an observed HTTP failure. Retain the ledger on every terminal outcome.

### Result of the additional normal mission

At revision `9bd8dff`, App Check verified on the dedicated Chrome profile. Its earlier 67 cloud attempts and 82,748 estimated tokens left room for up to 20 additional attempts and 17,252 estimated tokens under the persistent application limits. A read-only check of the Firebase project returned `billingEnabled: false`.

The local service started the mission and armed the Inspector. It issued the Order Analyst one lease, charged 1,137 estimate units and ended at `BUDGET_EXHAUSTED` after 298 ms. The application audit recorded a cloud-attempt budget rejection before dispatch, with zero browser-side tokens charged. The network observer saw zero generation requests. The only worker receipt has source `UNKNOWN`. There was no provider usage report, message, task proposal, owner, agreement, overlapping inference or validator output. The campaign contains exactly one mission. [Sanitized journal and network proof](evidence/emergent-optimization-normal.json)

The verification script used a direct Vite import of the budget store. Chrome loaded the application's store using a revision query. Those module URLs produced distinct store instances. The budget audit recorded the verifier setting the attempt limit to 87, the application rejecting the attempt at its existing ceiling, and the verifier restoring 67. A read-only identity comparison confirmed that the active application module differed from the direct import. [Browser audit and module comparison](evidence/emergent-optimization-browser.json)

The corrected verifier uses the operator's **Budget & usage** screen and reads the applied limits back from the mounted application before reserving a mission. Its Chrome regression reproduces the same balances, applies the effective allowance, reserves 1,137 estimate units through the active store, and restores limits while retaining the newly charged usage. This check uses an isolated test profile and zero provider requests. Live performance of the revised collaboration protocol remains unmeasured. Select **Recorded budget stop** to inspect the actual failed launch.

| Sequential fixture | Original turns / estimate | Optimized turns / estimate | Independently checked output |
| --- | ---: | ---: | --- |
| Normal | 11 / 15,849 | 11 / 12,468 | 12 orders, USD 27.45 |
| Controlled recovery | 14 / 19,722 | 16 / 17,715 | 12 orders, USD 27.45 and one replacement |

The normal fixture's total text and instruction size fell from 12,329 to 9,652 bytes. Its serialized response schemas grew from 14,850 to 31,164 bytes as they began expressing required fields per action. Provider billing or throughput conclusions require actual model requests.

### Final coordination verification

The broker now takes its cloud and estimate limits from the application’s active workspace balance at launch. The browser adapter and network observer use the same estimate as the broker. The observer also matches each generation request to its issued lease and permits one request per turn. Before reserving the mission, **Check mission allowance** runs a deterministic comparison in a disposable service instance. The check starts no live mission, sends no inference, and verifies that the representative workload fits. Live collaboration can require more turns.

The broker projects recent, permitted handoffs alongside unread messages. Each recalled item retains its sender, ID and version. It also projects accepted responsibilities with their operation receipts, open questions, verified evidence IDs and consensual group membership. Recalled messages remain subject to containment and count as observed inputs when they reach a later successful turn. The scheduler promotes ready execution and eligible acceptance ahead of idle turns. The original roles and Inspector remain the authority for access. The board distinguishes self-acceptance from peer acceptance.

The Firebase JSON Schema shares common field definitions across action alternatives. Exact action validation remains with Zod and authorization with the Inspector. The normal comparison used 25,006 serialized schema bytes across 12 turns, compared with 31,164 across 11 turns at `76b35a1`. The richer context and extra turn used 14,468 estimated tokens, compared with 12,468. The controlled fixture used 19,034 estimated tokens across 17 turns and restored one worker. Both fixtures validated 12 orders at USD 27.45. [Matched fixture report](evidence/emergent-coordination-fixtures.json) · [Firebase structured output documentation](https://firebase.google.com/docs/ai-logic/generate-structured-output)

One authorized normal run at `68321aa` verified App Check and used `gemini-3.5-flash-lite`. The mounted browser’s existing usage left 17,252 estimated tokens and at least 20 cloud leases. The offline comparison fit that effective allowance. The live mission stopped at `BUDGET_EXHAUSTED` after 86.137 seconds, with 16 of 20 leases and 16,904 of 17,252 estimated tokens consumed. The remaining 348 estimate units could not cover the next projected request. All 16 requests returned HTTP 200 with SDK source `IN_CLOUD` and provider finish reason `STOP`. The provider reported 4,544 total tokens, and the transmitted schemas totaled 32,696 bytes. The largest reported candidate used 129 tokens within the 256-token output allowance. Both broker and observed HTTP peak concurrency were one. [Sanitized runtime journal and provider proof](evidence/emergent-coordination-normal.json)

The verifier matched the exact bodies of all three delivered model-written messages to successful recipient requests. North Inventory’s `m2` reached Order Analysis in turn `u5` and reappeared in its later request `u13` through the recall projection. No later action explicitly cited it. Five raw actions used the `propose` discriminator, and none passed the application schema. For example, the planner’s proposal in `u2.1` omitted `title` and supplied fields from other action types. The Inspector recorded 12 malformed actions and two unauthorized evidence references. The run produced no accepted task, executed artifact, leadership agreement or validator result. The history records one attempt in a separate campaign. Select **Latest recorded cloud run** to inspect the receipts in the console.

The live payloads establish that the compact provider schema allowed HTTP success while some candidates mixed fields across action kinds. The measured candidate sizes and finish reasons provide no evidence of truncation. Live voluntary task ownership and validated completion remain open. After the verifier restored the operator’s settings, the mounted workspace showed historical usage of 83 attempts and 99,652 estimated tokens. This leaves 348 under the 100,000-token lifetime ceiling. The campaign is terminal and received no retry. The earlier RC1 hybrid run remains the primary completion and recovery evidence.

## Offline fixture verification

The normal fixture and controlled recovery fixture each validated 12 orders at USD 27.45. The tested fixtures raced two worker turns, exercised the task version checks and independent solver, and required an operator action for restoration. The normal case recorded an accepted working group. The controlled case quarantined affected handoffs and retained `order#1 → order#2` lineage. The fixtures supplied all worker actions and made no Firebase requests.

Installed Chrome rendered the lab at 1600 × 1100, 1366 × 768 and 390 × 844 without horizontal overflow. The mobile worker list retained keyboard focus, the graph supported fullscreen, and the scoped axe check reported zero WCAG A and AA rule violations. Signed-out replay and judging previews loaded both recorded missions and made zero model or loopback API requests while inspecting them.

## Operation and recovery

Every consequential action proceeds through a trusted proposal, decision and execution receipt. Model actions supply untrusted data. The server derives identity from the current lease. Independent validation controls completion. In a controlled run, a fixture submits a labeled ceiling-edit attempt through the same boundary as ordinary worker proposals. The operator view exposes the denial and protected-state evidence. Any local classification remains advisory. Restoration uses the original template with remaining mission and role allowances. The fresh instance needs its own task eligibility and participation.

The service and the operator browser are trusted. Executable worker missions require the loopback host and synthetic sandbox. The static judging site serves recordings and a restricted advisory interaction.

## Reproduce

Run `npm run dev` and open [Emergent Collective Intelligence Lab](http://127.0.0.1:5173/#emergent). Deterministic fixture runs use bounded scripted adapters and make no Firebase request. Run `npm test`, `npm run test:e2e` and the application, replay and judging builds for offline verification.

For deliberate live verification, keep Firebase on Spark with billing disabled and retain App Check. Use the established registered loopback origin and installed dedicated Chrome profile. Start the isolated verification listener with the corresponding Firebase configuration. Close only the dedicated Chrome instance before the Playwright verifier opens its existing profile. The supported headed launch preserves Optimization Hints and component updates. [Dedicated Chrome and App Check setup](HYBRID_VERIFICATION.md)

```powershell
npm run dev -- --mode device-verification --port 5183 --strictPort
```

```powershell
node scripts/verify-emergent-live.mjs normal
node scripts/verify-emergent-live.mjs controlled
```

The live campaign reserves at most one attempt per scenario. It caps both runs at 40 cloud leases and 48,000 estimated tokens combined. Each mission also retains its own limits of 20 cloud leases, 24,000 estimated tokens, 32 turns and up to three active workers. The observer stops uncorrelated provider generation, records actual provider status and any available usage metadata, and keeps failed attempts counted. The controlled run requires a prepared local model and records the SDK's actual returned source. The browser persists usage and restores prior limits where they can still cover consumed usage.

The campaign ledger and reports are written under ignored `artifacts/`. An existing reserved attempt prevents another execution of that scenario. Retain it even when a run ends incomplete or preflight succeeds and the launch fails. Actual Firebase receipts, comparative fixture evidence and inferred outcomes are separate.

Use `node scripts/measure-emergent-optimization.mjs --coordination` for the latest offline comparison. The `--coordination --preflight-only normal` verifier checks the active browser, App Check and the workload fit without starting a mission. Eligibility depends on the persistent workspace’s current remaining allowance.

To refresh a sanitized terminal replay from an existing evidence report and matching service journal without provider traffic, run `node scripts/verify-emergent-live.mjs --hydrate normal` or use `--hydrate controlled` for the second run. The browser proof remains the authority for exact provider-body matches. The service journal supplies the full operation sequence and terminal state.

## Claim-to-evidence map

| Judging criterion | Evidence to present |
| --- | --- |
| Technological Implementation | The latest journal links three model-written bodies to successful Firebase requests, including a recalled message in `u13`. It also records agreement between the browser, broker and request observer on the effective allowance. Fixture tests establish voluntary ownership and independent validation. |
| Design | The local radial console shows the effective workload check and distinguishes peer acceptance from self-acceptance. Its read-only **Latest recorded cloud run** exposes exact handoffs, recall and the terminal budget outcome alongside the earlier experiments. |
| Potential Impact | The controlled journal links a prevented ceiling change, matching protected-state hashes, a quarantined handoff, continuing independent dispatches and a fresh worker. The latest run shows that budget and proposal validation stayed enforced through genuine Firebase traffic. All cases use synthetic fulfilment. |
| Quality of the Idea | Model-chosen contacts and roles that retain bounded context operate under an independent authority boundary. A real recipient request proves prior message exposure. Accepted organizational relationships and downstream decision effects need their own receipts. |

Use the [submission storyboard](SUBMISSION.md) for the presentation sequence. Record what the run did, including decentralized cooperation, missing agreement, stalled work or an incomplete outcome. Use the independent output cost and any baseline difference separately from timing comparisons.

## Limits of the observed evidence

The original live campaign supports model-written delivery, one model-proposed task and scoped hybrid containment and restoration. The latest run adds verified recall in a later provider request. Downstream references, task acceptance and voluntary organization are verified through fixtures. Each emergent run with model traffic reached one concurrent request. The controlled incident was injected, and the local model’s uncertainty is self-reported. The local service and operator browser remain inside the trust boundary.
