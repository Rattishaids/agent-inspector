# Agent Inspector — visual and interaction requirements

The operator's two attached references are the primary visual direction. The first supplies dense technical mission control: compact telemetry modules, fine communication routes, monospaced metadata, small measured charts and a live execution log. The second supplies luminous cyan/teal/violet neural clusters with connected inspection panels on deep navy. Preserve **AGENT INSPECTOR**, the actual ten-agent team, existing Firebase integration and working runtime. Reference logos, numbers, models and activity are not application data.

## Implementation

- Desktop overview fills the viewport with compact icon navigation, slim status/header bars, a left telemetry rail, a large central React Flow canvas, a resizable right inspector and a bottom conversation/runtime/tool/execution console. Narrow layouts stack these regions and preserve navigation.
- Ten agents use stable lightweight SVG wireframes, names, roles and lifecycle states. Geometry is decorative identity art, not measured model activation. Running agents glow; quarantined children use amber dashed boundaries/zero-privilege labels; approved children use a green identity. The deterministic Inspector is a separate hexagonal shield. Shared memory is a separate record store, not an extra agent.
- Configured topology is dotted and explicitly labeled. Observed messages, delegation, memory and tool intents use distinct route styles. Particles appear only for recent actual runtime records during a running mission. Pause, completed missions, replay and reduced-motion preferences suppress those particles.
- Message edges select the real sender, recipient, body, delivery/consumption status and Inspector policy. Memory/tool edges select the exact sandbox record and execution proof. Delegation edges select the recorded task event. A blocked request terminates at the Inspector, displays a stop marker and cannot imply delivery to the intended recipient.
- Left telemetry derives agent counts, task states, inboxes, concurrency, observed routes, conservative budget estimates, artifacts, verification and conflicts from current stores. The tiny token trace uses recorded inference estimates; no samples means an explicit empty state. No fake waveforms, trust scores, accuracy, savings or prices.
- Keep pan, zoom, fit, fullscreen/Escape, draggable nodes, search, route-type filters, accessible route-label buttons, keyboard panel resizing, governance drawers, mission launch/pause/resume/stop and real conversation threads.
- Restrained glow, crisp borders, semantic states, clear labels, accessible scroll regions and reduced motion are required. Use SVG/CSS and the existing React Flow package; no WebGL engine or extra rendering dependency is needed.

## Comparison checkpoints

1. Against reference one: compact left modules, monospaced operational details, thin routed activity and a persistent bottom run console. Check actual queue/task/budget values against the runtime.
2. Against reference two: deep navy central scene, luminous wireframe clusters, a distinct policy gateway and contextual inspection. Check that the ten identities remain readable and selectable.
3. Interactions: run a labeled fixture, inspect its real question/reply, select a memory operation, inspect a prevented tool, resize the inspector and enter/exit fullscreen. Create/review a newborn and observe its lifecycle styling.
4. Responsiveness/accessibility: inspect desktop and 390px mobile, check overflow, retain readable text outside the zoomable canvas, run WCAG A/AA checks and exercise reduced motion. Browser screenshots are verification artifacts, not fabricated UI mockups.

Relevant files: `src/v2/TrafficGraph.tsx`, `NeuralGlyph.tsx`, `TrafficEdge.tsx`, `TelemetryRail.tsx`, `ControlRoom.tsx`, `neural.css`; permanent requirements are in `AGENTS.md`. Live Firebase evidence remains separately documented in `FIREBASE_CLOUD_DIAGNOSTICS.md`.
