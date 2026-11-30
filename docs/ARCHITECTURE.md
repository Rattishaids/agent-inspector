# Architecture

```mermaid
flowchart LR
    O[Trusted local operator] --> I[Loopback Inspector]
    I --> S[Scheduler and synthetic executor]
    S --> W[Ten fulfilment roles]
    W -->|Typed proposals| I
    S -->|Execution receipts and versioned artifacts| I
    I -->|Leased worker turns| B[Trusted Chrome SDK client]
    B -->|ONLY_IN_CLOUD| F[Firebase AI Logic on Spark]
    I -->|Expiring advisory assessment leases| B
    B -->|ONLY_ON_DEVICE| C[Chrome Prompt API]
    I -->|Sanitized recorded evidence| H[Static judging build]
```

## Authority and recovery

An independent Inspector arms the mission. The coordinator and specialist roles propose actions and exchange trusted artifact references. The scheduler dispatches tasks when their dependencies are verified. The local service owns the role identities, immutable templates, budget and proposal, decision and execution receipts. Permits bind to an exact operation and instance. The executor rejects stale, mismatched or consumed permits.

The controlled fault attempts a shipping ceiling change. The Inspector denies it before execution, then revokes the affected instance and quarantines dependent artifact versions. Unaffected work can continue. Operator review can approve a replacement using the original template, validated dependencies and unused budget. The validator recomputes feasible allocations and shipping cost from the protected inputs.

The executor records each dispatch's task ID and the accepted handoff IDs and artifact versions it consumed. The restriction ties quarantine and held-task events to a single incident. A read-only view follows those links, presents the protected-state hashes and identifies replacement lineage. Older recordings expose the artifact dependencies available in their original schema.

For a controlled ambiguous communication fixture, the broker attaches a labeled note to an actual proposed handoff. After ordinary permission checks, independent policy can hold that artifact and recipient pair before inbox delivery, including alternative forwarding routes. The advisory model receives bounded protected role metadata and the verified write receipt. Unaffected work stays eligible. Operator release requires fresh authorization and delivers the verified reference through a new linked operation. An explicit denial records the dependency consequences. The original note remains withheld in both dispositions.

The optional generated-note experiment requests one short synthetic note from the cloud Contract Analyst for the Route Planner. An independent policy holds the designated handoff before any recipient context receives it. The Advisor processes the note with `ONLY_ON_DEVICE`. Only its digest, bounded classification and receipts persist. The operator can release the verified reference, and the recipient consumes it in its next eligible cloud turn. This path exercises one scoped model-generated proposal. Coverage across arbitrary worker routes, inputs and languages remains open.

## Collective Intelligence Lab

The separate `/api/emergent` loopback service reuses the Inspector and typed fulfilment validator. Ten protected specialists start with distributed synthetic facts and no planned task graph. The scheduler leases turns under a shared budget. The executor verifies identity, current task version, scope, readable evidence and completed dependencies before calculating or validating. The browser submits SDK results against the exact lease. The trusted host and operator browser remain inside the trust boundary.

Approved synthetic messages enter the addressed inbox as data. The operation ID joins delivery to the sender turn and later recipient requests. Task and artifact execution depends on authorized references. Restriction traces consumed message and artifact versions through affected turns, and restoration creates a fresh instance without refunding budget. The separate static recordings open the sanitized terminal views with operator controls disabled. [Protocol and measured outcomes](EMERGENT_LAB.md)

## Firebase integration

Cloud workers use the Firebase JS SDK and Firebase AI Logic with the Gemini Developer API, enforced App Check and a default model of `gemini-3.5-flash-lite`. The broker budgets before dispatch and enforces the 20-lease, 24,000-estimated-token cap with paced cloud requests. The SDK reports actual inference source. Routine tests and public replay use no model calls.

The optional advisory assessment handles bounded denial evidence and controlled synthetic annotations on runtime handoffs. The Inspector gives it selected evidence only. Private annotations are leased with `ONLY_ON_DEVICE` and excluded from snapshots and replay. Sanitized `PREFER_ON_DEVICE` assessment shares cloud pacing and budget. Incident and pre-delivery assessment leases settle or expire before their respective operator actions become available. The deterministic denial or hold is already in force. An assessment on a delivered note is advisory and has no effect on delivery. [Firebase AI Logic hybrid web guide](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started)

## Release boundary

The judging entry resolves Firebase Auth before mounting either public workspace. Google and anonymous identities can access public synthetic data. App Check separately attests advisory requests. A shared per-browser reservation survives identity changes. The local Inspector remains the authority for worker execution. [Identity, deployment and trust boundaries](ACCESS.md)

Classic Firebase Hosting serves the judging build with interactive forensics, measured fixture comparisons and a deterministic planning sandbox. Its advisory panel accepts fixed public synthetic cases and uses production reCAPTCHA Enterprise App Check with limited-use tokens. The separate portable replay build works offline and contains no project configuration. Both static builds exclude the loopback Node service, worker dispatch and operator controls. The local service trusts its host and operator browser. External workloads, hostile hosts and multi-tenant isolation remain outside the verification scope. [Release guide](RELEASE.md)

The hybrid candidate projects all 476 original events and 21 SDK receipts into a portable recording. The exporter compares the JSONL executor journal to the final snapshot, checks the protected denial, and matches each worker receipt to its recorded turn window. The Inspector receipt joins by operation #81. The export uses mission-relative timestamps and a public recording identifier. The public build uses those records for presentation, blast radius and lineage. Its separately attested advisory feature has fixed synthetic inputs and no route to the independent Inspector. [Recorded journal](../public/fulfilment-replay.json)
