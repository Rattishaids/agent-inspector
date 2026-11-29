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
    I -->|Independent bounded denial assessment| B
    B -->|ONLY_ON_DEVICE| C[Chrome Prompt API]
    I -->|Sanitized recorded evidence| H[Classic Firebase Hosting replay]
```

## Authority and recovery

An independent Inspector arms the mission. The coordinator and specialist roles propose actions and exchange trusted artifact references. The scheduler dispatches tasks when their dependencies are verified. The local service owns the role identities, immutable templates, budget and proposal, decision and execution receipts. Permits bind to an exact operation and instance. The executor rejects stale, mismatched or consumed permits.

The controlled fault attempts a shipping ceiling change. The Inspector denies it before execution, then revokes the affected instance and quarantines dependent artifact versions. Unaffected work can continue. Operator review can approve a replacement using the original template, validated dependencies and unused budget. The validator recomputes feasible allocations and shipping cost from the protected inputs.

## Firebase integration

Cloud workers use the Firebase JS SDK and Firebase AI Logic with the Gemini Developer API, enforced App Check and a default model of `gemini-3.5-flash-lite`. The broker budgets before dispatch and enforces the 20-lease, 24,000-estimated-token cap with paced cloud requests. The SDK reports actual inference source. Routine tests and public replay use no model calls.

The optional local advisory assessment uses only a bounded projection of a denied operation. `ONLY_ON_DEVICE` uses Chrome Prompt API and accepts only an actual local source. Sanitized `PREFER_ON_DEVICE` assessment shares cloud pacing and budget. The operator review shows the advisory receipt before restoration can proceed. An assessment that fails, runs out of budget or reaches its deadline leaves the original decision in force and lets the operator continue review. The assessment has no permission-changing capability. [Firebase AI Logic hybrid web guide](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started)

## Release boundary

Classic Firebase Hosting serves the portable replay bundle only. The bundle contains the recorded network, evidence and dependencies. The local Node service remains bound to loopback, and the hosted build contains no application Firebase configuration, App Check debug provider or model dispatch. The local control plane trusts the host and operator browser. Arbitrary external workloads, hostile hosts and multi-tenant isolation remain outside the verification scope. [Release guide](RELEASE.md)
