# V2 implementation and verification — November 29, 2026

## Delivered behavior

| Area | Implemented | Main files |
| --- | --- | --- |
| Reference-led command centre | Viewport-filling navy workspace, compact telemetry, ten SVG neural identities, distinct Inspector shield, shared-memory node, bottom run console | `src/v2/ControlRoom.tsx`, `TrafficGraph.tsx`, `NeuralGlyph.tsx`, `TelemetryRail.tsx`, `neural.css` |
| Inspectable behavior | Actual directional traffic particles, message/tool/memory/delegation routes, blocked stop markers, contextual evidence, fullscreen/Escape, drag/pan/zoom/fit, filters and keyboard panel resizing | `src/v2/TrafficEdge.tsx`, `TrafficGraph.tsx`, `ControlRoom.tsx` |
| Agent conversations | Authenticated structured actions, actual recipient inbox consumption, question/reply causality, per-role cloud system instructions, authorized recipient lists and bounded context | `src/v2/contracts.ts`, `runtime.ts`, `policy.ts` |
| Parallel execution | Validated DAG, capability/workload assignment, task/message deduplication, per-actor serialization, pause/cancel, synchronous mission token allocation before concurrent async requests | `src/v2/runtime.ts`, `dag.ts`, `src/runtime/scheduler.ts` |
| Independent enforcement | Strict identity/lifecycle/lineage/capability checks, versioned findings, stale-write rejection, conflict reconciliation, sandbox allow/block/approval and execution proof | `src/v2/gateway.ts`, `blackboard.ts`, `policy.ts` |
| Newborn governance | Zero-privilege quarantine, lineage/scope/budget review, explicit human promotion bounded by parent scope, visible lifecycle change | `src/components/WorkspacePages.tsx`, `src/v2/runtime.ts`, `TrafficGraph.tsx` |
| Hybrid security | Single-turn compact classification, ONLY_ON_DEVICE for confidential content, redacted PREFER_ON_DEVICE for suitable messages, fail-closed parsing and actual SDK source tracking | `src/v2/screening.ts`, `runtime.ts`, `src/lib/firebase.ts` |
| Firebase diagnostics | Public config, managed authorization, limited-use token preflight with sanitized app/origin/status, distinct 403/5xx reporting, no automatic retries | `src/components/Diagnostics.tsx`, `src/lib/firebase.ts`, `scripts/inspect-appcheck.mjs`, `verify-cloud.mjs` |
| Evidence and observability | Redacted bounded replay, measured analytics, Scenario Lab, sandbox approval exercise and genuine dynamic delegation | `src/v2/store.ts`, `replay.ts`, `StudioPages.tsx`, `fixtures.ts` |

V1 code and original tests remain available. No rendering dependency, paid backend, billing upgrade or deployment was added for the visual work. Permanent visual requirements were added to `AGENTS.md`; the reference comparison criteria are in `UI_DIRECTION.md`.

## Completed checks

- `npm test`: **54 unit tests passed**, including original coverage and new App Check sanitization, confidential/local routing, contradictory classification rejection, source/cancellation retention, cloud system instructions and parallel mission allocation.
- `npm run test:e2e`: **14 browser tests passed**. New visual tests inspect actual question/memory edges, keyboard panel resizing, fullscreen/Escape, blocked execution and reduced motion, plus newborn quarantine-to-approval appearance. Original mission/governance/mobile/accessibility tests remain intact.
- `npm run build` and TypeScript build: **passed**. Bundles remain split by page/runtime.
- `npm audit --audit-level=moderate`: **0 vulnerabilities**.
- Lint exits successfully with eight warnings; it is not warning-free. Warnings include legacy render/effect patterns, Fast Refresh export organization and a control-room dependency/effect pattern.
- Explicit browser review at **1600×1000** and **390×844** compared the actual running UI with both reference styles. `scripts/verify-ui.mjs` confirms actual-traffic motion, real message inspection, fullscreen, no mobile horizontal overflow, **zero WCAG A/AA violations** in the inspected view and no captured page errors.

Screenshots are ignored local artifacts: `artifacts/neural-desktop-idle.png`, `neural-live.png`, `neural-desktop-complete.png`, `neural-mobile.png`. These show the running application and explicitly labeled fixtures, not invented model results. The same directory contains a sanitized visual verification report.

Some development transitions still emit React Flow container-size/ResizeObserver notifications. They have not been hidden or filtered from E2E logs. Post-layout measurement repairs the reduced-motion mount and re-fits resized canvases; the tested interactions and completed browser review pass. The production bundler also reports a dependency-level React compiler directive warning.

## Firebase state and remaining external failure

- The operator verified real ON_DEVICE inference in the existing Chrome profile, requested PREFER_ON_DEVICE, runtime Chrome Prompt API, 39,681 ms. The working path is preserved. That measurement is not an optimized-screen benchmark.
- The operator independently confirmed the new App Check preflight is **Verified**. The isolated browser profile also exchanges fresh limited-use tokens successfully with HTTP 200 under the same registered Web app. No debug token or credential was exposed or committed.
- Both configured cloud models reached Firebase AI Logic and returned **HTTP 500 INTERNAL** after token exchange succeeded. No successful IN_CLOUD response or live cloud-agent mission is claimed. The deeper service failure remains unresolved; repeated automatic requests were not introduced.
- Cloud provider configuration and public Firebase app configuration were verified. The project remains on Spark without billing; App Check enforcement and limited-use handling remain in place.

The exact sanitized trace, official references, console inspection steps and a support draft are in `FIREBASE_CLOUD_DIAGNOSTICS.md`. While preflight is Verified, there is no evidence that re-registering the operator's debug token would fix the service HTTP 500.

Live mission semantic screening uses the shared SDK adapter and actual source accounting, but successful local mission classification with the shortened prompt has not yet been measured in the operator's Chrome profile. Unit tests prove the routing and fail-closed gate; they do not substitute for a real ON_DEVICE result. Cloud collaboration awaits a successful cloud service response.
