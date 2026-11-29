# Agent Inspector V2 implementation plan

Preserve V1 and its tests. The Inspector is an independent deterministic enforcement layer; the ten agents are its controlled demonstration environment. No billing, paid resources, deployment, separate Gemini keys, or fabricated live inference.

## P0 — collaboration and control room

1. Inspect existing code, tests, browser behavior, Firebase configuration, installed skills, and MCP declarations. Verify reference products and record feature evidence in COMPETITOR_RESEARCH.md.
2. Check Firebase authentication and configuration without exposing secrets. Continue independent work while the operator completes login, project selection, or App Check registration. Run live verification only when explicitly initiated.
3. Add a structured event-driven agent runtime alongside V1: authenticated action envelopes, per-agent inbox/context/queues/memory, finite turns, validated DAGs, capability/workload assignment, and versioned blackboard artifacts.
4. Enforce messages, tools, memory mutations, delegated tasks, and spawn proposals through the deterministic Inspector. A model cannot choose its authenticated identity or override decisions.
5. Replace the overview with a navy/cyan control room: observed traffic, mission controls, context inspector, live conversation/event timeline, and hybrid screening status. Keep existing navigation and tests usable.

## P1 — protection demonstrations

6. Add sandbox-only MCP-inspired tools with strict input schemas, capability checks, redacted request/result audit, idempotency, and exact human-approval binding.
7. Add mission-integrated local-only confidential screening and sanitized local-first screening. Cloud agents consume only authorized/redacted evidence and delivered messages. AI screening is advisory and never weakens deterministic policy.
8. Add dynamic delegation, quarantined specialist proposals, explicit capability/budget grants, conflicts and stale-write protection, operator inbox delivery, and a real Communications Studio.
9. Add six reproducible fixture scenarios (collaboration, injection, child escalation, exhaustion, conflict, stale memory) clearly separated from live model-generated events.

## P2 — explain and measure

10. Reconstruct recorded mission events for replay; add graph modes, DAG view, lineage, searchable traffic, execution timelines, and event-derived analytics. Compare strategies only on equivalent fixture workloads and report measured results.
11. Preserve and extend unit/browser tests; execute npm test, npm run test:e2e, npm run build, and npm audit --audit-level=moderate. Inspect desktop/mobile screenshots and primary interactions.

## Acceptance and honesty

- A recipient's next inference context contains the actual authorized incoming message, and a reply can trigger a dependent turn.
- Dangerous sandbox operations are blocked before state mutation; approved operations require the exact reviewed identity/tool/arguments/version binding.
- Every fixture event is labeled. ON_DEVICE/IN_CLOUD appears only for actual Firebase SDK responses. Missing responses have UNKNOWN/FAILED.
- Report features/files/checks/browser evidence/blockers at milestones. Record the limits of browser-local policy, logs, quota accounting, and replay retention.
