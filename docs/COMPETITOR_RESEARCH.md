# V2 competitor and architecture research

Verified November 29, 2026 against the primary sources linked below. This is feature research, not a claim that every product was installed or independently benchmarked. No competitor code or assets were copied; no extra framework is needed for this implementation. Repository licenses must be checked before any future reuse.

## Verified product patterns

| Reference | Verified feature | Useful interaction for Agent Inspector |
| --- | --- | --- |
| [AutoGen Studio docs](https://microsoft.github.io/autogen/dev/user-guide/autogenstudio-user-guide/index.html), [usage](https://microsoft.github.io/autogen/dev/user-guide/autogenstudio-user-guide/usage.html), [repository](https://github.com/microsoft/autogen) | Team configuration, testing in a playground, reusable components, and execution inspection. | Separate registered topology from the conversation produced by a run; keep start/stop and selected-agent context visible. |
| [LangSmith Studio](https://docs.langchain.com/langsmith/studio), [original reference](https://langchain-ai.github.io/langgraph/concepts/langgraph_studio/) | Graph-based agent development, inspection of runs and state, debugging with time travel. | A selectable recorded event cursor and causal inspector. Our replay will be read-only reconstruction, not editable checkpoint execution. |
| [Google ADK web interface](https://adk.dev/runtime/web-interface/), [ADK development UI](https://google.github.io/adk-docs/dev-tools/web-ui/) | Agent testing with sessions, messages, events, state, and artifacts. | Make delivered messages, structured artifacts, and event details first-class panels in one workspace. |
| [CrewAI collaboration](https://docs.crewai.com/en/concepts/collaboration), [repository](https://github.com/crewAIInc/crewAI) | Role-based teams, delegation, asking coworkers questions, and sequential/hierarchical coordination. | Typed questions and replies must enter a recipient inbox and change its next execution context. |
| [Langfuse agent graphs](https://langfuse.com/docs/observability/features/agent-graphs), [repository](https://github.com/langfuse/langfuse) | Trace graphs inferred from typed observations; aggregated and expanded graph modes; timeline-oriented inspection. | Distinguish topology from observed traffic and individual recorded calls. Count actual events rather than inventing traffic. |
| [AgentOps repository](https://github.com/AgentOps-AI/agentops) | Agent monitoring, session/event tracking, cost tracking and execution diagnostics. | Derive task/message/concurrency/latency metrics from runtime records. Label our token estimates; no fabricated cost or savings. |
| [Microsoft Agent Governance Toolkit](https://github.com/microsoft/agent-governance-toolkit) | Independent policy evaluation around actions, audit decisions, identity/capability controls, denial and approval paths; documents middleware security limits. | Keep enforcement outside the AI analyst. Bind approval to exact reviewed operations and show whether mutation occurred. |
| [OWASP GenAI project](https://genai.owasp.org/), [MCP Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html) | Guidance covering untrusted inputs, tool abuse, authorization, sensitive data and agent/MCP risks. | Layer deterministic checks, redaction, scoped capabilities, approval, and optional semantic screening; no AI permission grants. |

## Architecture choices and limits

These are our engineering choices, informed by [Google's agent design patterns](https://docs.cloud.google.com/architecture/choose-design-pattern-agentic-ai-system), [Akka's actor model](https://doc.akka.io/libraries/akka-core/current/typed/guide/actors-intro.html), [A2A](https://a2a-protocol.org/), and [MCP](https://modelcontextprotocol.io/).

| Pattern researched | V2 application |
| --- | --- |
| Actor model | Per-agent identity, inbox, working memory, serial turns, and finite queues; different agents may run concurrently. |
| Supervisor/worker | Orchestrator may propose tasks; deterministic scheduler authenticates and assigns them. The Inspector gateway is outside model control. |
| Directed communication / bounded debate | Explicit information/question/reply/challenge/verification messages. Reply causality, hop and turn limits prevent unbounded conversations. |
| Blackboard | Versioned structured findings shared by reference, with provenance, verification, readers, and dependent tasks. |
| Contract Net | Lightweight capability/workload selection rather than a full distributed bidding protocol. Do not claim Contract Net interoperability. |
| DAG scheduling / fork-join | Validate dependencies, reject cycles, parallelize ready tasks, join prerequisites before dependent execution. |
| Optimistic concurrency | Expected-version writes prevent stale artifacts and memory poisoning. Incompatible operational decisions enter conflict review. |
| Capability authorization | Tool access and delegation attenuate privileges, with human approval for quarantined children. |
| Event sourcing | Sequence-numbered runtime events reconstruct replay without inference. Retention and browser-local persistence are explicit limits. |
| Context compression | Bounded inbox excerpts, short summaries and artifact references; retain source/version metadata. No claim of lossless semantic compression. |
| Task/message deduplication | Deterministic keys before dispatch; retries cannot silently duplicate sandbox mutations. |
| A2A and MCP | Inspired task/message/artifact and tool-descriptor concepts only. Runtime transport is browser-local; Firebase MCP is development tooling, not the application gateway. No protocol compliance claim. |

## V1 inspection findings

Source inspection confirmed a working bounded queue, lifecycle checks, local audit export, budget reservation, and correctly routed Firebase Diagnostics. The old engine uses three fixed phases, concatenates peer summaries, and logs messages after independent calls. It has no recipient inbox, autonomous structured actions, validated dependency graph, shared artifact versioning, approval-bound tool mutation, causal replay, or scenario-specific collaboration. Its static graph routes do not represent observed peer traffic. The V1 README's collaboration language overstates this behavior.

## Realistic submission scope

The release candidate demonstrates the combination of causal trace inspection, independent authorization, on-device advisory assessment and original-role restoration. Langfuse documents as-run and aggregated trace views. The Microsoft Agent Governance Toolkit documents runtime governance, identity and execution sandboxing. Agent Inspector's comparison is evidence for this particular recovery workflow. A comparative production evaluation remains outside the experiment. [Langfuse trace graph](https://langfuse.com/docs/observability/features/agent-graphs) · [Microsoft Agent Governance Toolkit](https://github.com/microsoft/agent-governance-toolkit)

Implement a controlled browser-local actor runtime and sandbox gateway; show actual delivered questions/replies and dependent artifacts; add six labeled reproducible fixture scenarios; integrate optional single-turn Firebase semantic screening into mission security; redesign the live control room; add replay, measured analytics and tests. Preserve V1 as a clearly labeled legacy training option while V2 becomes the primary new workflow.

Do not attempt arbitrary external-agent protection, distributed identity, real remote MCP/A2A servers, backend enforcement, production secret access, speculative trust scores, or fabricated speedups. Live Firebase validation requires the operator's selected Spark project, AI Logic provisioning and App Check registration. Documentation lists the requested cloud model IDs, but it does not prove quota or billing status for the operator's project.
