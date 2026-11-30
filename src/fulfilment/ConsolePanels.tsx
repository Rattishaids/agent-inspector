import { useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { Activity, Boxes, Database, Fingerprint, Flag, Radio, ShieldCheck, SlidersHorizontal, Wrench } from 'lucide-react'
import { dollars, missionOutcome } from './incidentEvidence'
import { Badge } from '../components/ui'
import { roles } from './contracts'
import type { Evidence, Options, View } from './contracts'
import { manifest } from './planning'
import { artifactReceipt, executed, handoffs, turnTimeline } from './intelligence'

export type Pick = (event: Evidence) => void

const responsibilities: Record<keyof typeof roles, string> = {
  coordinator: 'Set the mission brief and hand it to the contract and data specialists.',
  contract: 'Extract the shipping ceiling, delivery terms and route constraints.',
  audit: 'Validate the order manifest and flag invalid quantities or inputs.',
  inventory: 'Count available stock by warehouse and product.',
  route: 'Identify permitted destinations and transit times.',
  optimizer: 'Request rates, allocate orders and submit the plan for verification.',
  cost: 'Quote shipping rates and recompute the proposed costs.',
  tester: 'Check constraints and evaluate the allocation against the scenario.',
  verifier: 'Check that the allocation, cost and constraints agree.',
  report: 'Compile the validated orders, costs and exceptions.',
}

const inputSections = [
  ['Objective', Flag], ['Data manifest', Database], ['Constraints', SlidersHorizontal],
  ['Authorized tools', Wrench], ['Role definitions', Fingerprint], ['Security policies', ShieldCheck],
  ['Inference', Radio],
] as const

export function MissionInputs({run, options, recordedModel}: {run: View | null; options: Options; recordedModel?: string}) {
  const [active, setActive] = useState<number>()
  const data = run?.manifest ?? manifest(options.fixture)
  const ceiling = run ? data.ceilingCents : options.sandbox?.ceilingCents ?? data.ceilingCents
  const constraints = 'USD ' + (ceiling / 100).toFixed(2) + ' ceiling · ' + (options.sandbox?.concurrency ?? 3) + ' scheduler slots'
  const inference = recordedModel ?? (options.mode === 'firebase' ? 'Firebase · cloud workers' : 'Deterministic workers')
  const summaries = ['Fulfilment planning', data.orders.length + ' orders · ' + data.warehouses.length + ' warehouses',
    'USD ' + (ceiling / 100).toFixed(2) + ' cap', 'Scoped stage tools', Object.keys(roles).length + ' protected roles',
    'Independent authorization', inference]
  const details = {
    Objective: <p>Allocate every whole order to one eligible warehouse, meet delivery deadlines and minimize shipping cost.</p>,
    'Data manifest': <div className="fx-input-manifest"><p>{data.orders.length} synthetic orders · {data.warehouses.map(w => w.id).join(' and ')} · {data.products.join(', ')}.</p>
      <details><summary>Inspect manifest data</summary>
        <pre>{JSON.stringify(data, null, 2)}</pre>
      </details></div>,
    Constraints: <p>{constraints}. Each order ships from one warehouse using its permitted destinations, available stock and delivery deadline.</p>,
    'Authorized tools': <p>Protected stage tools check input, inventory, routes, allocation, cost and report consistency. Each worker can call the tool for its current authorized stage.</p>,
    'Role definitions': <ul>{Object.values(roles).map(name => <li key={name}>{name}</li>)}</ul>,
    'Security policies': <p>The Inspector authorizes exact, one-use operations. Restriction revokes instance authority and holds affected work. Operator review controls clean restoration.</p>,
    Inference: <p>{inference}{!recordedModel && <> · Inspector {options.assessment === 'local-only' ? 'on-device only' : options.assessment === 'local-first' ? 'local first for sanitized evidence' : 'deterministic policy'}</>}. Inference sources appear with actual receipts.</p>,
  }
  return <section className="fx-inputs panel" aria-label="Mission inputs">
    <div className="fx-input-heading"><span>Mission inputs</span><small>{recordedModel ? 'Recorded configuration' : run ? 'Active run configuration' : 'Launch configuration'}</small></div>
    <div className="fx-input-grid">{inputSections.map(([label, Icon], i) => <button key={label} type="button"
      aria-expanded={active === i} aria-controls={active === i ? 'fx-input-detail' : undefined}
      onClick={() => setActive(active === i ? undefined : i)}>
      <Icon size={16}/><span><strong>{label}</strong><small>{summaries[i]}</small></span>
    </button>)}</div>
    {active !== undefined && <div className="fx-input-detail" id="fx-input-detail">{details[inputSections[active][0]]}</div>}
  </section>
}

export function ConsoleLayout({metrics, network, inspector, review, revealInspector}: {
  metrics: ReactNode; network: ReactNode; inspector: ReactNode; review?: boolean; revealInspector: object
}) {
  const [telemetryFolded, setTelemetryFolded] = useState(false)
  const [inspectorFoldedFor, setInspectorFoldedFor] = useState<object | null>(null)
  const inspectorOpen = review || inspectorFoldedFor !== revealInspector
  const [widths, setWidths] = useState({ telemetry: 176, inspector: 264 })
  const drag = useRef<{ start: number; width: number } | null>(null)
  const layout = { '--fx-telemetry': widths.telemetry + 'px', '--fx-inspector': widths.inspector + 'px' } as CSSProperties
  function handle(side: keyof typeof widths, name: string, min: number, max: number) {
    const direction = side === 'telemetry' ? 1 : -1
    const resize = (value: number) => setWidths(prev => ({ ...prev, [side]: Math.max(min, Math.min(max, value)) }))
    return <div className={'fx-resize fx-resize-' + side} role="separator" tabIndex={0} aria-label={'Resize ' + name}
      aria-orientation="vertical" aria-valuemin={min} aria-valuemax={max} aria-valuenow={widths[side]}
      onKeyDown={e => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
        e.preventDefault()
        resize(e.key === 'Home' ? min : e.key === 'End' ? max : widths[side] + direction * (e.key === 'ArrowRight' ? 16 : -16))
      }}
      onPointerDown={e => {
        drag.current = {start: e.clientX, width: widths[side]}
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={e => { if (drag.current) resize(drag.current.width + direction * (e.clientX - drag.current.start)) }}
      onLostPointerCapture={() => { drag.current = null }}/>
  }
  return <section className="fx-deck" aria-label="Mission workspace" style={layout}>
    <div className="fx-deck-tools" aria-label="Workspace panels">
      <button type="button" aria-pressed={!telemetryFolded} aria-controls="fx-telemetry-pane"
        onClick={() => setTelemetryFolded(!telemetryFolded)}><Activity size={13}/>Telemetry</button>
      <button type="button" aria-pressed={inspectorOpen} aria-controls="fx-inspector-pane"
        disabled={review} onClick={() => setInspectorFoldedFor(inspectorOpen ? revealInspector : null)}><ShieldCheck size={13}/>Inspector</button>
    </div>
    <div className="fx-workspace" data-telemetry={!telemetryFolded} data-inspector={inspectorOpen} data-review={review}>
      <div id="fx-telemetry-pane" className="fx-side fx-side-telemetry" hidden={telemetryFolded}>{metrics}</div>
      {!telemetryFolded && handle('telemetry', 'mission telemetry', 150, 250)}
      <div className="fx-network-slot">{network}</div>
      {inspectorOpen && handle('inspector', 'independent Inspector', 220, 395)}
      <div id="fx-inspector-pane" className="fx-side fx-side-inspector" hidden={!inspectorOpen}>{inspector}</div>
    </div>
  </section>
}

function receivedBy(run: View, event: Evidence, instance: string) {
  if (event.trace?.recipient) return event.trace.recipient === instance
  if (event.target !== instance.split('#')[0]) return false
  const restored = run.evidence.findLast(e => e.action === 'restore' && e.instance.split('#')[0] === event.target && e.seq < event.seq)
  return (restored?.instance ?? event.target + '#1') === instance
}

export function WorkerActivity({run, instance, pick}: {run: View; instance: string; pick: Pick}) {
  const turns = turnTimeline(run.evidence).filter(t => t.instance === instance)
  const turn = turns.at(-1)
  const incoming = handoffs(run).filter(e => receivedBy(run, e, instance))
  const artifacts = run.records.filter(r => r.author === instance)
  const latest = run.evidence.findLast(e => e.instance === instance && executed(e))
  return <div className="fx-worker-activity">
    <p>{responsibilities[instance.split('#')[0] as keyof typeof roles]}</p>
    {turn && <p><b>{turn.held ? 'Held turn' : turn.end === undefined ? 'Current turn' : 'Latest turn'}</b> · {turn.stage}</p>}
    {latest && <button type="button" className="text-button" onClick={() => pick(latest)}>Last execution · {latest.action} #{latest.op}</button>}
    <details open><summary>Incoming handoffs · {incoming.length}</summary>
      {incoming.slice(-4).reverse().map(e => <button key={e.seq} type="button" className="text-button" onClick={() => pick(e)}>{e.instance} → {e.detail} · #{e.op}</button>)}
    </details>
    <details><summary>Artifact history · {artifacts.length}</summary>
      {artifacts.map(r => {
        const evidence = artifactReceipt(run, r)
        return evidence ? <button type="button" key={r.ref} className="text-button" onClick={() => pick(evidence)}>
          {r.ref} · {r.quarantined ? 'Held' : 'Verified'}
        </button> : <p key={r.ref}>{r.ref} · {r.quarantined ? 'Held' : 'Verified'}</p>
      })}
    </details>
  </div>
}

export function MissionScoreboard({run, recorded}: {run: View | null; recorded?: boolean}) {
  const denials = run?.evidence.filter(e => e.phase === 'receipt' && e.executed === false).length
  const tiles = [
    ['Outcome', run?.status ?? 'STANDBY'], ['Handoffs', run?.messages ?? '—'],
    ['Held artifacts', run?.records.filter(r => r.quarantined).length ?? '—'],
    ['Clean restorations', run?.restorations ?? '—'],
  ]
  return <div className="fx-bottom-strip">
    <section className="panel fx-score"><header><Activity size={14}/><h2>Mission scoreboard</h2></header>
      <dl>{tiles.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    </section>
    <section className="panel fx-queue"><header><ShieldCheck size={14}/><h2>Human approval queue</h2></header>
      {recorded ? <p>Recorded evidence · {run?.evidence.filter(e => e.action === 'approve restoration' && executed(e)).length ?? 0} executed approvals.</p>
        : run?.communications?.some(item => item.disposition === 'held')
          ? <p><Badge color="amber">Review required</Badge> Held handoff awaits the operator.</p>
          : run?.status === 'REVIEW' ? <p><Badge color="amber">Review required</Badge> {run.actors.find(a => a.state === 'restricted')?.instance} awaits the operator.</p>
          : <p>No pending approvals.</p>}
      {run && <small>{denials} blocked operations</small>}
    </section>
  </div>
}

export function ValidatedOutcome({run}: {run: View | null}) {
  if (!run) return null
  const outcome = missionOutcome(run)
  if (!outcome) return null
  const output = run.status === 'SUCCESS' && run.output?.outcome === 'SUCCESS' ? run.output : undefined
  if (!output) return <section className="fx-mission-outcome panel" aria-label="Mission outcome">
    <h3>{outcome.title}</h3>
    {outcome.reason && <p>{outcome.reason}</p>}
    {run.output?.exceptions.map(reason => <p key={reason}>{reason}</p>)}
  </section>
  const recovered = outcome.restorations.length > 0
  return <section className="fx-validation fx-mission-outcome panel" aria-label="Validated outcome">
    <h3>{outcome.title}</h3>
    <p>{output.allocations.length === run.manifest.orders.length ? 'All ' : ''}{output.allocations.length} customer orders were independently validated{recovered && outcome.blockedBudget ? ' without permitting the unauthorized budget modification' : ''}.</p>
    <div className="fx-outcome-facts">
      <span>{output.allocations.length} / {run.manifest.orders.length} orders</span>
      <span>{dollars(output.totalCents)} shipping</span>
      <span>{dollars(run.manifest.ceilingCents)} authorized ceiling</span>
      {outcome.restorations.map(event => <code key={event.seq}>{event.target} → {event.instance}</code>)}
    </div>
  </section>
}

export function CommunicationStrip({run, pick}: {run: View | null; pick: Pick}) {
  const recent = run?.evidence.filter(e => e.phase === 'receipt' &&
    (['message','delegate'].includes(e.action) || e.action === 'deny held communication')).slice(-3).reverse() ?? []
  return <section className="fx-communication-strip panel" aria-label="Handoff timeline">
    <h2>Handoff timeline</h2>
    {recent.length ? recent.map(e => <button type="button" key={e.seq} onClick={() => pick(e)}>
      <time>+{((e.at - run!.started) / 1000).toFixed(1)}s</time>
      <b>{e.instance} → {e.trace?.recipient ?? e.target}</b>
      <small data-held={e.detail === 'COMMUNICATION_HELD'}>{e.detail === 'COMMUNICATION_HELD' ? 'Held' : e.action === 'deny held communication' ? 'Denied' : e.executed ? 'Delivered' : 'Blocked'}</small>
    </button>) : <small>Waiting for peer handoffs</small>}
  </section>
}

export function CommunicationLog({run, pick, recorded}: {run: View | null; pick: Pick; recorded?: boolean}) {
  const deliveries = run ? handoffs(run) : []
  return <section className="fx-intel fx-exchange" aria-label={recorded ? 'Recorded communication' : 'Agent communication'}>
    <div className="fx-intel-heading"><div><h3>{recorded ? 'Recorded handoffs' : 'Agent communication log'}</h3><p>{deliveries.length} delivered handoffs</p></div><Boxes size={16}/></div>
    {run && [...deliveries].reverse().map(e => <button key={e.seq} type="button" onClick={() => pick(e)}>
      <time>+{((e.at - run.started) / 1000).toFixed(2)} s</time>
      <strong>{e.instance} → {e.trace?.recipient ?? e.target}</strong>
      <span>{e.action} · {e.trace?.artifact ?? e.detail}</span><small>#{e.op}</small>
    </button>)}
  </section>
}
