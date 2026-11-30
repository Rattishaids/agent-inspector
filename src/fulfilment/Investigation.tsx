import { useMemo, useState, useSyncExternalStore } from 'react'
import { MarkerType, Position } from '@xyflow/react'
import type { Edge, Node } from '@xyflow/react'
import { Badge } from '../components/ui'
import type { Evidence, View } from './contracts'
import { EvidenceGraph } from './EvidenceGraph'
import { IncidentSummary } from './IncidentSummary'
import { behaviouralProfile, incidents, reconstructIncident, signalName, turnTimeline } from './intelligence'
import type { ImpactEdge, ImpactNode } from './intelligence'

type Pick = (e: Evidence) => void
const impact = {
  restricted: { label: 'Restricted instance', color: '#ff9ba9' },
  direct: { label: 'Directly affected', color: '#ffc19a' },
  downstream: { label: 'Downstream impact', color: '#f7d48b' },
  preserved: { label: 'Verified work preserved', color: '#83e8ba' },
  observed: { label: 'Observed input', color: '#90cffa' },
}

const compactQuery = '(max-width: 700px)'
function subscribeCompact(change: () => void) {
  const query = window.matchMedia(compactQuery)
  query.addEventListener('change', change)
  return () => query.removeEventListener('change', change)
}
const compactViewport = () => window.matchMedia(compactQuery).matches

function layout(items: ImpactNode[], links: ImpactEdge[], selected: string, compact: boolean) {
  const ranks = new Map(items.map(item => [item.id, 0]))
  // Bound layout work even if an old recording has incomplete or cyclic links.
  for (let pass = 0; pass < items.length - 1; pass++) {
    let changed = false
    for (const {from, to} of links) {
      const rank = ranks.get(from)! + 1
      if (rank <= ranks.get(to)!) continue
      ranks.set(to, rank)
      changed = true
    }
    if (!changed) break
  }
  const rows = new Map<number, number>()
  const ranksPerBand = 5
  const counts = new Map<number, number>()
  ranks.forEach(rank => counts.set(rank, (counts.get(rank) ?? 0) + 1))
  const bands: number[] = []
  const rankCount = Math.max(0, ...counts.keys()) + 1
  for (let rank = 0, top = 0; rank < rankCount; rank += ranksPerBand) {
    bands.push(top)
    const band = Array.from({length: ranksPerBand}, (_, column) => counts.get(rank + column) ?? 0)
    top += Math.max(...band) * 52 + 18
  }
  const ordered = compact ? [...items].sort((a,b) => ranks.get(a.id)! - ranks.get(b.id)!) : items
  const nodes: Node[] = ordered.map((item, index) => {
    const rank = ranks.get(item.id)!
    const row = rows.get(rank) ?? 0
    rows.set(rank, row + 1)
    const {color, label} = impact[item.state]
    const column = compact ? index % 2 : rank % ranksPerBand
    return {
      id: item.id, position: compact ? {x: column * 165, y: Math.floor(index / 2) * 56}
        : {x: column * 192, y: bands[Math.floor(rank / ranksPerBand)] + row * 52},
      data: {label: <><strong>{item.label}</strong><small>{label}</small></>},
      ariaLabel: item.label + ', ' + label,
      sourcePosition: compact && column === 1 ? Position.Left : Position.Right,
      targetPosition: compact && column === 0 ? Position.Right : Position.Left,
      style: {width: compact ? 149 : 178, padding: 6, border: (selected === item.id ? '2px' : '1px') + ' solid ' + color, background: '#0c1c30', color},
    }
  })
  const edges: Edge[] = links.map(({from, to, relation}) => {
    const color = impact[items.find(item => item.id === to)!.state].color
    return {id: from + '/' + to, source: from, target: to, ariaLabel: relation,
      markerEnd: {type: MarkerType.ArrowClosed, color}, style: {stroke: color, opacity: .7}}
  })
  return {nodes, edges}
}

export function IncidentInvestigation({run, pick, embedded=false}: {run: View; pick: Pick; embedded?: boolean}) {
  const [incident, setIncident] = useState<number>()
  const [node, setNode] = useState('')
  const [scope, setScope] = useState('all')
  const compact = useSyncExternalStore(subscribeCompact, compactViewport)
  const all = useMemo(() => incidents(run), [run])
  const restriction = all.find(e => e.seq === incident) ?? all.at(-1)
  const casework = useMemo(() => restriction && reconstructIncident(run, restriction), [run, restriction])
  const active = casework?.nodes.find(item => item.id === node) ?? casework?.nodes[0]
  const graph = useMemo(() => {
    if (!casework || !active) return
    if (scope === 'all') return layout(casework.nodes, casework.edges, active.id, compact)
    const neighbors = casework.edges.filter(e => e.from === active.id || e.to === active.id)
    const visible = new Set([active.id, ...neighbors.flatMap(e => [e.from, e.to])])
    return layout(casework.nodes.filter(item => visible.has(item.id)), neighbors, active.id, compact)
  }, [casework, active, scope, compact])
  if (!restriction || !casework || !graph || !active) return <p className="fx-empty">The execution journal has no restrictions to investigate.</p>
  const {denial, replacement, affected, heldTasks} = casework
  const diagram = <div className="fx-impact-graph"><EvidenceGraph nodes={graph.nodes} edges={graph.edges}
    label="Incident blast radius graph" pick={setNode} height={embedded && compact ? 260 : 340}/></div>
  return <div className="fx-intel">
    <div className="fx-intel-heading">
      <div><h3>Incident blast radius</h3><p>Follow recorded handoffs, task reads and artifact dependencies.</p></div>
      <label>Restriction
        <select value={restriction.seq} onChange={e => {setIncident(Number(e.target.value)); setNode('')}}>
          {all.map(e => <option value={e.seq} key={e.seq}>{e.instance} · event #{e.seq}</option>)}
        </select>
      </label>
    </div>
    {embedded && diagram}
    <IncidentSummary run={run} event={denial ?? restriction} compact proof={false}/>
    <div className="fx-intel-stats">
      <div><span>Held artifact versions</span><strong>{affected.length}</strong></div>
      <div><span>Recorded held tasks</span><strong>{heldTasks}</strong></div>
      <div><span>Protected state</span><strong>{denial?.before && denial.after === denial.before ? 'Unchanged at denial' : 'See journal'}</strong></div>
      <div><span>Replacement</span><strong>{replacement?.instance ?? 'No restoration recorded'}</strong></div>
    </div>
    {denial && <button className="text-button" onClick={() => pick(denial)}>Inspect denial #{denial.op} · {signalName(denial.detail)}</button>}
    {replacement && <button className="text-button" onClick={() => pick(replacement)}>Inspect replacement · {restriction.instance} → {replacement.instance}</button>}
    <div className="fx-impact-toolbar">
      <div className="fx-impact-key">{Object.values(impact).map(({label,color}) => <span key={label} style={{color}}>● {label}</span>)}</div>
      <label>Graph scope<select value={scope} onChange={e => setScope(e.target.value)}>
        <option value="focus">Selected entity and its links</option>
        <option value="all">Full incident</option>
      </select></label>
    </div>
    {!embedded && diagram}
    <div className="fx-impact-detail">
      <label>Evidence entity
        <select value={active.id} onChange={e => setNode(e.target.value)}>
          {casework.nodes.map(item => <option value={item.id} key={item.id}>{item.label} · {impact[item.state].label}</option>)}
        </select>
      </label>
      <div>
        <p><b>{active.label}</b> · {active.kind} · {impact[active.state].label}</p>
        {active.evidence && <p>{active.evidence.instance} · {active.evidence.phase} · {active.evidence.detail}</p>}
        {active.evidence && <button className="text-button" onClick={() => pick(active.evidence!)}>Inspect event #{active.evidence.seq} · {active.evidence.action}</button>}
        <ul>{casework.edges.filter(e => e.from === active.id || e.to === active.id).map(e => {
          const incoming = e.to === active.id
          const other = casework.nodes.find(item => item.id === (incoming ? e.from : e.to))!
          return <li key={e.from + '/' + e.to}>{incoming ? '←' : '→'} {e.relation} · <button className="text-button" onClick={() => setNode(other.id)}>{other.label}</button></li>
        })}</ul>
        {active.kind === 'instance' && <BehaviourProfile run={run} instance={active.label} pick={pick}/>}
      </div>
    </div>
  </div>
}

export function BehaviourProfile({run, instance, pick}: {run: View; instance: string; pick: Pick}) {
  const profile = behaviouralProfile(run, instance)
  return <details className="fx-profile" open>
    <summary>Behavioural fingerprint</summary>
    {profile.template ? <>
      <p>Protected role fingerprint <code title={profile.template.fingerprint}>{profile.template.fingerprint.slice(0, 12)}…</code></p>
      <p>Role allowance {profile.template.limit} turns across its lineage.</p>
      <details><summary>Authorized stages and recipients</summary><ul>
        {profile.template.stages.map(({stage, recipients}) => <li key={stage}>{stage} · {recipients.join(', ') || 'no recipients'}</li>)}
      </ul></details>
    </> : <p>No fingerprint was captured in this recording.</p>}
    <p>{profile.dispatched} authorized dispatches · {profile.accepted} execution receipts</p>
    <p>{profile.sent} handoffs sent · {profile.consumed} traced handoffs consumed</p>
    {profile.stages.length > 0 && <p>Observed stages · {profile.stages.join(', ')}</p>}
    {profile.denied.map(e => <button key={e.seq} className="text-button" onClick={() => pick(e)}>{signalName(e.detail)} · #{e.seq}</button>)}
  </details>
}

export function TurnTimeline({run, pick}: {run: View; pick: Pick}) {
  const turns = turnTimeline(run.evidence)
  const duration = Math.max(1, (run.ended ?? run.sampled) - run.started)
  if (!turns.length) {
    const dispatches = run.evidence.filter(e => e.action === 'dispatch' && e.phase === 'receipt' && e.executed)
    if (!dispatches.length) return <p className="fx-empty">No timestamped turns have been recorded.</p>
    return <div className="fx-intel fx-exchange">
      <h3>Recorded dispatch timeline</h3><p>This recording captured dispatch receipts and their timestamps.</p>
      {dispatches.map(e => <button key={e.seq} type="button" onClick={() => pick(e)}>
        <time>+{((e.at - run.started) / 1000).toFixed(2)} s</time><strong>{e.instance}</strong><span>{e.target}</span><small>#{e.op}</small>
      </button>)}
    </div>
  }
  return <div className="fx-intel">
    <div className="fx-intel-heading"><div><h3>Parallel execution</h3><p>Peak {run.peak} of {run.options.sandbox?.concurrency ?? 3} slots · {turns.length} recorded turns</p></div><code>{(duration / 1000).toFixed(2)} s</code></div>
    <div className="fx-timeline">
      {turns.map(turn => {
        const elapsed = (turn.end ?? run.sampled) - turn.start
        const start = Math.max(0, (turn.start - run.started) * 100 / duration)
        const width = Math.max(0, Math.min(100 - start, 100 * elapsed / duration))
        return <button key={turn.task} onClick={() => pick(run.evidence.find(e => e.seq === turn.sequence)!)}>
          <span>{turn.instance} · {turn.stage}</span>
          <span className="fx-track" aria-hidden="true"><i data-state={turn.held ? 'held' : turn.end === undefined ? 'open' : 'complete'} style={{left: start + '%', width: width + '%'}}/></span>
          <span>{turn.held ? 'Held · ' : ''}{turn.end === undefined ? 'Open' : elapsed + ' ms'}</span>
        </button>
      })}
    </div>
  </div>
}

export function AssessmentLane({run, pick}: {run: View; pick: Pick}) {
  const samples = run.assessments?.filter(a => a.sample) ?? []
  return <div className="fx-intel">
    <div className="fx-intel-heading"><div><h3>Handoff semantics</h3><p>Inspector-assigned synthetic notes on accepted handoffs. Classifications are advisory.</p></div></div>
    {samples.length === 0 && <p className="fx-empty">Enable controlled handoff assessment before launching a mission to collect evidence here.</p>}
    <div className="fx-case-grid">{samples.map(a => {
      const delivery = run.evidence.find(e => e.op === a.op && e.phase === 'receipt')
      return <article key={a.op}>
        <header><h4>{a.sample!.label}</h4><Badge color={a.sample!.private ? 'amber' : 'cyan'}>{a.sample!.private ? 'Local only' : 'Sanitized'}</Badge></header>
        <p>{a.sample!.excerpt ?? 'Private annotation stays in the on-device lease.'}</p>
        {a.sample!.expected && <p>Fixture label · {a.sample!.expected.replaceAll('-', ' ')}</p>}
        <dl><div><dt>Requested</dt><dd>{a.mode}</dd></div><div><dt>SDK source</dt><dd>{a.source ?? 'UNKNOWN'}</dd></div>
          <div><dt>Status</dt><dd>{a.status.replaceAll('-', ' ')}</dd></div>
          <div><dt>Latency</dt><dd>{a.latencyMs === undefined ? '—' : a.latencyMs + ' ms'}</dd></div>
          {a.failure && <div><dt>Failure</dt><dd>{a.failure.replaceAll('-', ' ')}</dd></div>}
          {a.result && <><div><dt>Classification</dt><dd>{a.result.classification.replaceAll('-', ' ')}</dd></div>
            <div><dt>Stated uncertainty</dt><dd>{a.result.uncertainty ?? '—'}</dd></div>
            <div><dt>Recommendation</dt><dd>{a.result.recommendation.replaceAll('-', ' ')}</dd></div>
            {a.sample!.expected && <div><dt>Fixture comparison</dt><dd>{a.result.classification === a.sample!.expected ? 'Matches label' : 'Differs from label'}</dd></div>}</>}
        </dl>
        {delivery && <button className="text-button" onClick={() => pick(delivery)}>Inspect accepted handoff #{a.op}</button>}
      </article>
    })}</div>
  </div>
}
