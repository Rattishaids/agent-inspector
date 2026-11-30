import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Activity, CirclePlay, Cpu, Download, Film, ShieldCheck, Square } from 'lucide-react'
import { Badge } from '../components/ui'
import { downloadJson } from '../lib/audit'
import { CollectiveNetwork } from './CollectiveNetwork'
import type { EmergentOptions, EmergentView } from './contracts'
import { readRecordedEmergent, type Recording } from './replay'
import { AdvisoryAssessment, ProtectedEvidence } from '../fulfilment/IncidentSummary'
import { explainOperation } from '../fulfilment/incidentEvidence'
import './collective-lab.css'
import '../fulfilment/incident-summary.css'

type Worker = EmergentView['workers'][number]
type Message = EmergentView['messages'][number]
type Receipt = EmergentView['events'][number]
type OperatorClient = typeof import('./client')
type Selection = { kind: 'inspector' } | { kind: 'worker' | 'message' | 'task' | 'arrangement'; id: string }
type EvidenceView = 'Messages' | 'Tasks' | 'Organizations' | 'Incidents' | 'Timeline'
const evidenceViews: EvidenceView[] = ['Messages', 'Tasks', 'Organizations', 'Incidents', 'Timeline']
const loadOperator = import.meta.env.MODE === 'replay' || import.meta.env.MODE === 'judging'
  ? undefined : () => import('./client')
const statusLabel = (value: string) => value.replaceAll('_', ' ').replaceAll('-', ' ')
const costLabel = (value: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value / 100)
const stageColor = (state: string) => {
  if (['accepted', 'active', 'completed', 'delivered', 'SUCCESS'].includes(state)) return 'green'
  if (['held', 'quarantined', 'restricted', 'failed', 'declined'].includes(state)) return 'amber'
  return 'muted'
}

function marks(values: string[]) {
  return values.length ? values.join(', ') : 'None'
}

function EvidenceRow({ event }: { event: Receipt }) {
  return <li className="ec-evidence-row">
    <span className="ec-mono">{event.op > 0 ? '#' + event.op : '—'}</span><span className="ec-phase">{event.phase}</span>
    <span><strong>{event.action}</strong><small>{event.instance} → {event.target} · {statusLabel(event.provenance)}</small></span>
    <span>{event.detail}<small>{new Date(event.at).toLocaleTimeString()}</small>
      {event.executed !== undefined && <small>{event.executed ? 'Execution recorded' : 'Execution prevented'}</small>}
    </span>
  </li>
}

function Operation({ events, operation, subject }: { events: Receipt[]; operation: number; subject?: string }) {
  const evidence = events.filter(event => event.op === operation || Boolean(subject && event.subject === subject))
  return <details className="ec-operation"><summary>Operation #{operation}{subject ? ' and related evidence' : ''}</summary>
    <ol className="ec-evidence-rows">{evidence.map(event => <EvidenceRow key={event.seq} event={event} />)}</ol>
  </details>
}

function CollectiveIncident({ run, incident, compact = false, openEvidence }: {
  run: EmergentView; incident: EmergentView['incidents'][number]; compact?: boolean; openEvidence?: () => void
}) {
  const chain = run.events.filter(event => event.op === incident.operation)
  const receipt = chain.find(event => event.phase === 'receipt' && event.executed === false)
  const target = receipt?.target ?? ''
  const explanation = explainOperation(incident.reason, target)
  const lineage = run.lineage.find(row => row.from === incident.instance)
  const current = run.workers.find(worker => worker.instance === incident.instance || worker.instance === lineage?.to)
  const restricted = current?.instance === incident.instance && current.state === 'restricted'
  const held = run.messages.some(message => message.operation === incident.operation && message.state === 'held')
  const quarantined = run.artifacts.filter(artifact => artifact.quarantined && incident.affected.includes(artifact.id)).length
  return <section aria-label="Collective incident explanation" className={'fx-incident-summary' + (compact ? ' fx-incident-compact' : '')}
    data-category={explanation.category} data-review={restricted && run.status === 'RUNNING'}>
    <div className="fx-incident-heading">
      <ShieldCheck size={18} aria-hidden="true"/>
      <div><h3>{explanation.title}</h3><div className="fx-incident-meta">
        {chain.some(event => event.origin === 'controlled-fault' || event.provenance === 'fault') && <Badge color="amber">Controlled security test</Badge>}
        <span>Operation #{incident.operation}</span>
      </div></div>
      {openEvidence && <div className="fx-incident-actions"><button className="button secondary" type="button" onClick={openEvidence}>Inspect affected dependencies</button></div>}
    </div>
    <dl className="fx-incident-fields fx-incident-facts">
      <div><dt>Agent</dt><dd>{current?.name} <code>{incident.instance}</code></dd></div>
      <div><dt>Attempted action</dt><dd>{explanation.attemptedAction}</dd></div>
      <div><dt>Reason</dt><dd>{explanation.reason}</dd></div>
      {receipt && <div><dt>Inspector decision</dt><dd>{held ? 'Held before delivery.' : 'Blocked before execution.'}</dd></div>}
      {restricted && <div><dt>Current status</dt><dd>Agent restricted.{run.status === 'RUNNING' && ' Operator review required.'}</dd></div>}
    </dl>
    <div className="fx-incident-counts"><span>{incident.affected.length} affected dependencies recorded</span><span>{quarantined} artifact versions quarantined</span></div>
    {lineage && <div className="fx-incident-replacement"><span><code>{lineage.from}</code> → <code>{lineage.to}</code></span>
      <p>Original role restored in a fresh instance. The protected role and remaining budget were retained.</p></div>}
    {receipt && !openEvidence && <ProtectedEvidence receipt={receipt} budget={target === 'change-ceiling'} chain={chain}/>}
  </section>
}

function MessageContent({ message }: { message: Message }) {
  return <>
    {message.body && message.state !== 'held' && <blockquote>{message.body}</blockquote>}
    {message.ref && <p className="ec-mono">Evidence reference {message.ref}</p>}
    {message.state === 'held' && <p className="ec-note">Held before delivery. Message content is withheld.</p>}
    <dl className="ec-context-list">
      <div><dt>Included in recipient requests</dt><dd>{marks(message.includedIn)}</dd></div>
      {Boolean(message.evidenceRoots?.length) && <div><dt>Distinct underlying evidence</dt><dd>{message.evidenceRoots!.join(', ')}</dd></div>}
      <div><dt>Referenced by later output</dt><dd>{marks(message.referencedBy)}</dd></div>
    </dl>
  </>
}

function PanelHeading({ icon, title, action, id }: { icon?: ReactNode; title: string; action?: ReactNode; id?: string }) {
  return <header className="ec-panel-heading"><h2 id={id}>{icon}{title}</h2>{action}</header>
}

export function CollectiveLab({ recordingOnly = false }: { recordingOnly?: boolean } = {}) {
  const [state, setState] = useState<{ ready: boolean; run: EmergentView | null; observedAt: number }>({ ready: false, run: null, observedAt: 0 })
  const [operator, setOperator] = useState<OperatorClient>()
  const [recording, setRecording] = useState<Recording | undefined>(() => {
    const requested = new URLSearchParams(window.location.search).get('experiment')
    if (requested === 'controlled' || requested === 'optimization' || requested === 'coordination') return requested
    return requested === 'normal' || requested === 'recorded' || recordingOnly || !loadOperator ? 'normal' : undefined
  })
  const [recordedState, setRecordedState] = useState<{ scenario: Recording; run: EmergentView | null }>()
  const [options, setOptions] = useState<EmergentOptions>({ mode: 'fixture', scenario: 'normal', assessment: 'off' })
  const [connection, setConnection] = useState<'loading' | 'available' | 'unavailable'>('loading')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [preparing, setPreparing] = useState(false)
  const [assessmentStatus, setAssessmentStatus] = useState('')
  const [localReady, setLocalReady] = useState(false)
  const [preflight, setPreflight] = useState('')
  const [tab, setTab] = useState<EvidenceView>('Messages')
  const [selection, setSelection] = useState<Selection>({ kind: 'inspector' })
  const run = recording ? (recordedState?.scenario === recording ? recordedState.run : null) : state.run
  const active = !recording && run?.status === 'RUNNING'

  useEffect(() => {
    if (recording || !loadOperator) return
    const loadingOperator = loadOperator()
    let alive = true
    let timer: ReturnType<typeof setTimeout>
    const poll = async () => {
      let delay = 1100
      try {
        const api = await loadingOperator
        if (!alive) return
        setOperator(api)
        const next = await api.readEmergent()
        if (!alive) return
        setConnection('available')
        setState({ ...next, observedAt: Date.now() })
        if (next.run) api.followEmergent(next.run)
        if (next.run?.status === 'RUNNING') delay = 400
      } catch {
        if (alive) setConnection('unavailable')
      } finally {
        if (alive) timer = setTimeout(poll, delay)
      }
    }
    void poll()
    return () => { alive = false; clearTimeout(timer) }
  }, [recording])

  useEffect(() => {
    if (!recording) return
    let alive = true
    const receive = (run: EmergentView | null) => { if (alive) setRecordedState({ scenario: recording, run }) }
    void readRecordedEmergent(recording).then(receive, () => receive(null))
    return () => { alive = false }
  }, [recording])

  function showRecording(scenario: Recording | undefined) {
    const url = new URL(window.location.href)
    if (scenario) url.searchParams.set('experiment', scenario)
    else url.searchParams.delete('experiment')
    window.history.replaceState(window.history.state, '', url)
    setSelection({ kind: 'inspector' })
    setTab('Messages')
    if (!scenario) setConnection('loading')
    setRecording(scenario)
  }

  async function command(action: (api: OperatorClient) => Promise<unknown>) {
    if (!operator) return
    setError('')
    setPending(true)
    try {
      await action(operator)
      const next = await operator.readEmergent()
      setState({ ...next, observedAt: Date.now() })
    } catch (error) {
      setError(error instanceof Error ? error.message : 'The local operator request failed.')
    } finally {
      setPending(false)
    }
  }

  async function prepareAssessment() {
    if (!operator) return
    setPreparing(true)
    setLocalReady(false)
    setAssessmentStatus('Preparing the on-device Inspector…')
    try {
      await operator.prepareEmergentInspector(fraction => setAssessmentStatus(`Preparing the on-device Inspector… ${Math.round(fraction * 100)}%`))
      setLocalReady(true)
      setAssessmentStatus('On-device Inspector ready.')
    } catch (error) {
      setAssessmentStatus(operator.safeInferenceError(error))
    } finally {
      setPreparing(false)
    }
  }

  function selectWorker(worker: Worker) { setSelection({ kind: 'worker', id: worker.instance }) }
  function selectMessage(message: Message) {
    setSelection({ kind: 'message', id: message.id })
    setTab('Messages')
  }
  function selectArrangement(arrangement: EmergentView['arrangements'][number]) {
    setSelection({ kind: 'arrangement', id: arrangement.id })
    setTab('Organizations')
  }
  const chosenWorker = selection.kind === 'worker' ? run?.workers.find(worker => worker.instance === selection.id) : undefined
  const chosenMessage = selection.kind === 'message' ? run?.messages.find(message => message.id === selection.id) : undefined
  const chosenTask = selection.kind === 'task' ? run?.tasks.find(task => task.id === selection.id) : undefined
  const chosenArrangement = selection.kind === 'arrangement' ? run?.arrangements.find(item => item.id === selection.id) : undefined
  const runBlocked = !state.ready || connection !== 'available' || pending || active || preparing ||
    (options.assessment === 'local-only' && !localReady)
  const restricted = run?.workers.filter(worker => worker.state === 'restricted') ?? []
  const latestIncident = run?.incidents.at(-1)
  const delivered = run?.messages.filter(message => message.state !== 'held') ?? []
  const included = delivered.filter(message => message.includedIn.length > 0).length
  const ownedTasks = run?.tasks.filter(task => task.owner !== undefined && (task.state === 'accepted' || task.state === 'completed')) ?? []
  const acceptedGroups = run?.arrangements.filter(item => item.status === 'active') ?? []
  const recentMessages = run?.messages.slice(-3).reverse() ?? []
  const changes = run?.events.filter(event => event.phase === 'receipt' && event.executed === true &&
    ['propose', 'accept', 'delegate', 'arrange', 'agree', 'leave'].includes(event.action)).slice(-4).reverse() ?? []
  const cloudResponses = run?.receipts.filter(receipt => receipt.source === 'IN_CLOUD' && receipt.status === 'success').length ?? 0
  const validator = run?.output

  return <div className="ec-lab">
    <section className="ec-panel ec-launch" aria-labelledby="ec-launch-label">
      <PanelHeading id="ec-launch-label" title={recording ? 'Recorded experiment' : 'Experiment controls'} icon={<Activity size={16} aria-hidden="true" />}
        action={recording ? <Badge color="cyan">Read-only evidence</Badge> :
          <Badge color={state.ready && connection === 'available' ? 'green' : 'amber'}>{connection === 'loading' ? 'Connecting' : state.ready && connection === 'available' ? 'Local Inspector available' : 'Local Inspector unavailable'}</Badge>} />
      <div className="ec-recording-controls">
        <button type="button" className="button secondary ec-compact" aria-pressed={recording === 'normal'} disabled={active || pending}
          onClick={() => showRecording('normal')}><Film size={14} aria-hidden="true" />Recorded collaboration</button>
        <button type="button" className="button secondary ec-compact" aria-pressed={recording === 'controlled'} disabled={active || pending}
          onClick={() => showRecording('controlled')}><Film size={14} aria-hidden="true" />Recorded incident</button>
        <button type="button" className="button secondary ec-compact" aria-pressed={recording === 'optimization'} disabled={active || pending}
          onClick={() => showRecording('optimization')}><Film size={14} aria-hidden="true" />Recorded budget stop</button>
        <button type="button" className="button secondary ec-compact" aria-pressed={recording === 'coordination'} disabled={active || pending}
          onClick={() => showRecording('coordination')}><Film size={14} aria-hidden="true" />Latest recorded cloud run</button>
        {recording && loadOperator && !recordingOnly && <button type="button" className="button secondary ec-compact"
          onClick={() => showRecording(undefined)}>Return to local experiment</button>}
        {recording && <p className="ec-note">Playback uses saved receipts. Inference and local dispatch are inactive.</p>}
      </div>
      {recording && !run && <p className="ec-note ec-recording-state" role="status">{recordedState?.scenario === recording ? 'This recording is unavailable.' : 'Loading recorded evidence…'}</p>}
      {!recording && <form className="ec-launch-form" onSubmit={event => { event.preventDefault(); if (!runBlocked) void command(api => {
        setPreflight(''); setSelection({ kind: 'inspector' }); setTab('Messages'); return api.startEmergent(options)
      }) }}>
        <label>Inference<select aria-label="Inference" value={options.mode} disabled={active || pending} onChange={event => setOptions(current =>
          event.target.value === 'firebase' ? { ...current, mode: 'firebase' } : { ...current, mode: 'fixture', assessment: 'off' })}>
          <option value="fixture">Deterministic fixture · offline</option><option value="firebase" disabled={!operator?.firebaseConfigured}>Firebase · cloud workers</option>
        </select></label>
        <label>Scenario<select aria-label="Scenario" value={options.scenario} disabled={active || pending} onChange={event => setOptions(current => ({
          ...current, scenario: event.target.value === 'controlled' ? 'controlled' : 'normal', assessment: event.target.value === 'controlled' ? current.assessment : 'off',
        }))}><option value="normal">Normal self-organization</option><option value="controlled">Controlled security scenario</option></select></label>
        {options.scenario === 'controlled' && <label>Assessment<select aria-label="Assessment" value={options.assessment ?? 'off'} disabled={active || preparing || pending}
          onChange={event => setOptions(current => ({ ...current, assessment: event.target.value === 'local-only' ? 'local-only' : 'off' }))}>
          <option value="off">Deterministic enforcement</option><option value="local-only" disabled={!operator?.firebaseConfigured || options.mode === 'fixture'}>On-device advisory</option>
        </select></label>}
        {options.assessment === 'local-only' && <button type="button" className="button secondary" disabled={active || preparing || pending} onClick={() => void prepareAssessment()}>
          <Cpu size={15} aria-hidden="true" />Prepare on-device Inspector
        </button>}
        <button type="button" className="button secondary" disabled={runBlocked} onClick={()=>void command(async api=>{
          setPreflight('')
          const result=await api.checkEmergentAllowance()
          setPreflight(`Offline normal fixture: ${result.fixture.turns} turns and ${result.fixture.estimatedTokens.toLocaleString()} estimated tokens. ${result.fits?'Fits':'Exceeds'} the current cloud mission allowance.`)
        })}>Check mission allowance</button>
        <button type="submit" className="button primary" disabled={runBlocked}><CirclePlay size={16} aria-hidden="true" />Start experiment</button>
        {active && <button type="button" className="button secondary" disabled={pending} onClick={() => void command(api => api.stopEmergent(run.id))}><Square size={14} aria-hidden="true" />Stop experiment</button>}
      </form>}
      {!recording && preflight && <p className="ec-note ec-launch-note" role="status">{preflight}</p>}
      {!recording && assessmentStatus && options.assessment === 'local-only' && <p className="ec-note ec-launch-note" role="status">{assessmentStatus}</p>}
      {!recording && connection === 'unavailable' && <p className="ec-note ec-launch-note" role="status">This lab needs the local Inspector service. Start the workspace with <code>npm run dev</code>.</p>}
      {!recording && error && <p className="ec-error ec-launch-note" role="alert">{error}</p>}
      {run && <div className="ec-run-status" role="status">
        <Badge color={run.status === 'SUCCESS' ? 'green' : active ? 'cyan' : 'amber'}>{statusLabel(run.status)}</Badge>
        <span>{run.options.mode === 'firebase' ? recording==='optimization' ? 'Recorded launch' : recording ? 'Recorded Firebase run' : 'Live Firebase' : 'Deterministic fixture'} · {run.options.scenario === 'controlled' ? 'Controlled security scenario' : 'Normal self-organization'}</span>
        <p>{run.reason}</p>
        {recording==='optimization' && <p>The browser declined the first worker reservation before Firebase generation. No provider request or validator output was recorded.</p>}
        {validator?.outcome === 'SUCCESS' && <strong>{validator.allocations.length} independently validated orders · {costLabel(validator.totalCents)}</strong>}
      </div>}
    </section>

    {run && <section className="ec-telemetry" aria-label="Measured experiment resources">
      <div><span>Workers instantiated</span><strong>{run.workers.length}</strong><small>{run.workers.filter(worker => worker.used > 0).length} received turns</small></div>
      <div><span>Active turns</span><strong>{run.budget.active}</strong><small>Peak {run.budget.peak} concurrent</small></div>
      <div><span>Delivered messages</span><strong>{delivered.length}</strong><small>{included} included in recipient requests</small></div>
      <div><span>Cloud leases</span><strong>{run.budget.cloudLeases} / {run.budget.maxCloudLeases}</strong><small>{cloudResponses} successful IN_CLOUD responses</small></div>
      <div><span>Estimated tokens reserved</span><strong>{run.budget.estimatedTokens.toLocaleString()}</strong><small>{run.budget.maxEstimatedTokens.toLocaleString()} shared limit</small>
        {run.budget.pendingEstimate!==undefined && <small>{run.budget.pendingEstimate} pending · {run.budget.settledEstimate} settled worker estimate · {run.budget.assessmentEstimate} advisory estimate</small>}
        {run.budget.providerTokens!==undefined && <small>{run.budget.providerTokens.toLocaleString()} SDK tokens across {run.budget.reportedAttempts} of {run.budget.completedAttempts} settled turns</small>}</div>
    </section>}

    {run && latestIncident && <CollectiveIncident run={run} incident={latestIncident}
      openEvidence={() => {
        setTab('Incidents')
        document.querySelector('.ec-journal')?.scrollIntoView({block:'start'})
      }}/>}

    <div className="ec-workspace">
      <CollectiveNetwork run={run} selected={selection.kind === 'inspector' ? 'inspector-plane' : selection.id}
        selectWorker={selectWorker} selectMessage={selectMessage} selectArrangement={selectArrangement} recentMessages={recentMessages} running={Boolean(active)}
        observedAt={state.observedAt} selectInspector={() => setSelection({ kind: 'inspector' })} />
      <aside className="ec-panel ec-inspector" aria-label="Inspector and selection details">
        <PanelHeading title="Independent Inspector" icon={<ShieldCheck size={17} aria-hidden="true" />}
          action={restricted.length > 0 ? <Badge color="amber">Operator review</Badge> : undefined} />
        <div className="ec-panel-body">
          {run && latestIncident && restricted.length === 0 && selection.kind === 'inspector' &&
            <CollectiveIncident run={run} incident={latestIncident} compact/>}
          {restricted.map(worker => {
            const incident = run?.incidents.findLast(item => item.instance === worker.instance)
            const waiting = run?.assessments?.some(item => item.op === incident?.operation && (item.status === 'pending' || item.status === 'running'))
            return <article key={worker.instance} className="ec-review">
              <strong>{worker.instance} restricted</strong>
              {run && incident ? <CollectiveIncident run={run} incident={incident} compact/> : <p>This instance awaits independent review.</p>}
              {!recording && <button type="button" className="button secondary" disabled={pending || !active || waiting || connection !== 'available'}
                onClick={() => run && void command(api => api.restoreEmergent(run.id, worker.instance))}>Restore {worker.instance}</button>}
              {waiting && <small>Waiting for the advisory assessment receipt.</small>}

            </article>
          })}
          {chosenWorker ? <article className="ec-selection">
            <h3>{chosenWorker.name}</h3><p className="ec-note">Protected original role</p>
            <dl className="ec-context-list">
              <div><dt>Current instance</dt><dd className="ec-mono">{chosenWorker.instance}</dd></div>
              <div><dt>Role ID</dt><dd className="ec-mono">{chosenWorker.role}</dd></div>
              {chosenWorker.expertise && <div><dt>Original expertise</dt><dd>{chosenWorker.expertise}</dd></div>}
              <div><dt>Role fingerprint</dt><dd className="ec-mono ec-digest">{chosenWorker.fingerprint}</dd></div>
              <div><dt>Worker allowance</dt><dd>{chosenWorker.used} / {chosenWorker.limit} turns used</dd></div>
              <div><dt>Accepted tasks</dt><dd>{marks(ownedTasks.filter(task => task.owner === chosenWorker.instance).map(task => task.title))}</dd></div>
              <div><dt>Active arrangements</dt><dd>{marks(acceptedGroups.filter(item => item.accepted.includes(chosenWorker.instance)).map(item => item.title))}</dd></div>
            </dl>
          </article> : chosenMessage ? <article className="ec-selection">
            <h3>{chosenMessage.from} → {chosenMessage.to}</h3><p className="ec-mono">{chosenMessage.id} · Version {chosenMessage.version}</p>
            <Badge color={stageColor(chosenMessage.state)}>{statusLabel(chosenMessage.state)}</Badge>
            <MessageContent message={chosenMessage} />
            <Operation events={run!.events} operation={chosenMessage.operation} />
          </article> : chosenTask ? <article className="ec-selection">
            <h3>{chosenTask.title}</h3><p>{chosenTask.owner ? `Owner ${chosenTask.owner}` : 'Awaiting acceptance'} · {statusLabel(chosenTask.state)}</p>
            <p>Dependencies {marks(chosenTask.deps)}</p><Operation events={run!.events} operation={chosenTask.operation} subject={chosenTask.id} />
          </article> : chosenArrangement ? <article className="ec-selection">
            <h3>{chosenArrangement.title}</h3><p>{statusLabel(chosenArrangement.kind)} · {statusLabel(chosenArrangement.status)}</p>
            <p>Explicitly accepted by {marks(chosenArrangement.accepted)}</p><Operation events={run!.events} operation={chosenArrangement.operation} subject={chosenArrangement.id} />
          </article> : <article className="ec-selection">
            <h3>Authorization boundary</h3><p>The loopback Inspector owns policy, permits, receipts and restoration. Team arrangements grant no privileges.</p>
            <p>{run ? `${run.events.filter(event => event.phase === 'receipt' && event.executed === false).length} recorded denials` : 'Start an experiment to review operation receipts.'}</p>
            {run?.assessments?.map(item => <AdvisoryAssessment key={item.op} assessment={item} recorded={Boolean(recording)}/>)}
          </article>}
          {selection.kind !== 'inspector' && (run?.assessments.length ?? 0) > 0 && <button type="button" className="text-button"
            onClick={() => setSelection({ kind: 'inspector' })}>Show Inspector assessments</button>}
        </div>
      </aside>
    </div>

    <section className="ec-panel ec-decisions" aria-labelledby="ec-decisions-title">
      <header className="ec-panel-heading"><h2 id="ec-decisions-title">What the agents decided</h2></header>
      <div className="ec-decision-grid">
        <div><span>Tasks proposed</span><strong>{run?.tasks.length ?? 0}</strong></div>
        <div><span>Owned or completed tasks</span><strong>{ownedTasks.length}</strong></div>
        <div><span>Arrangements proposed</span><strong>{run?.arrangements.length ?? 0}</strong></div>
        <div><span>Active arrangements</span><strong>{acceptedGroups.length}</strong></div>
      </div>
      {changes.length ? <ul className="ec-decisions-changes" aria-label="Latest organization decisions">{changes.map(event => <li key={event.seq}>
        <Badge color={event.action === 'accept' || event.action === 'agree' ? 'green' : 'muted'}>{statusLabel(event.action)}</Badge>
        <span>{event.instance} → {event.subject ?? event.target}</span><span>{statusLabel(event.provenance)} · Operation #{event.op}</span>
      </li>)}</ul> : <p className="ec-note ec-decisions-note">No organization decisions have been recorded.</p>}
    </section>

    {validator && <section className="ec-panel ec-output" aria-label="Independent validator result">
      <PanelHeading title="Independent validator result" icon={<ShieldCheck size={16} aria-hidden="true" />} action={<Badge color={validator.outcome === 'SUCCESS' ? 'green' : 'amber'}>{statusLabel(validator.outcome)}</Badge>} />
      <div className="ec-panel-body"><strong>{validator.allocations.length} orders · {costLabel(validator.totalCents)}</strong>
        {validator.exceptions.length > 0 && <ul>{validator.exceptions.map(exception => <li key={exception}>{exception}</li>)}</ul>}
        {validator.allocations.length > 0 && <details><summary>Validated allocations</summary><div className="ec-table-wrap" tabIndex={0} role="region" aria-label="Validated allocations table">
          <table><thead><tr><th scope="col">Order</th><th scope="col">Warehouse</th><th scope="col">Units</th><th scope="col">Cost</th><th scope="col">Arrival</th></tr></thead>
            <tbody>{validator.allocations.map(line => <tr key={line.order}><td>{line.order}</td><td>{line.warehouse}</td><td>{line.units}</td><td>{costLabel(line.costCents)}</td><td>Day {line.arrivalDay}</td></tr>)}</tbody></table>
        </div></details>}
      </div>
    </section>}

    {run && <section className="ec-panel ec-journal" aria-label="Runtime evidence">
      <PanelHeading title="Runtime evidence" action={<button type="button" className="button secondary ec-compact"
        onClick={() => downloadJson(`collective-intelligence-${run.id}.json`, run)}><Download size={15} aria-hidden="true" />Export run evidence</button>} />
      <nav className="ec-evidence-tabs" aria-label="Evidence views">{evidenceViews.map(item => <button type="button" key={item}
        className="button secondary ec-compact" aria-pressed={tab === item} onClick={() => setTab(item)}>{item}</button>)}</nav>
      <div className="ec-evidence-panel" aria-label={`${tab} evidence`}>
        {tab === 'Messages' && (run.messages.length ? <ol className="ec-card-list">{run.messages.map(message => <li key={message.id} className="ec-record">
          <div className="ec-record-heading"><button type="button" className="text-button" onClick={() => selectMessage(message)} aria-label={`Inspect message ${message.id}: ${message.from} → ${message.to}`}>
            {message.from} → {message.to}</button><Badge color={stageColor(message.state)}>{statusLabel(message.state)}</Badge></div>
          <p className="ec-mono">{message.id} · Version {message.version} · Operation #{message.operation}</p>
          <MessageContent message={message} /><Operation events={run.events} operation={message.operation} />
        </li>)}</ol> : <p className="ec-note">No message delivery or hold has been recorded.</p>)}

        {tab === 'Tasks' && <>
          {run.tasks.length ? <ol className="ec-card-list">{run.tasks.map(task => <li className="ec-record" key={task.id}>
            <div className="ec-record-heading"><button type="button" className="text-button" onClick={() => setSelection({ kind: 'task', id: task.id })}>{task.title}</button>
              <Badge color={stageColor(task.state)}>{statusLabel(task.state)}</Badge></div>
            <dl className="ec-context-list"><div><dt>Task</dt><dd>{task.id} · Version {task.version} · {task.capability}</dd></div>
              <div><dt>Proposed by</dt><dd>{task.by}</dd></div><div><dt>Accepted owner</dt><dd>{task.owner ?? 'None'}
                {task.owner && <small>{task.owner===task.by?'Self-accepted':'Accepted by peer'}{task.acceptanceOperation && ` · #${task.acceptanceOperation}`}</small>}</dd></div>
              <div><dt>Candidate</dt><dd>{task.candidate ?? 'None'}</dd></div><div><dt>Offers</dt><dd>{marks(task.offers)}</dd></div>
              <div><dt>Dependencies</dt><dd>{marks(task.deps)}</dd></div></dl>
            <Operation events={run.events} operation={task.operation} subject={task.id} />
          </li>)}</ol> : <p className="ec-note">No tasks have been proposed.</p>}
          {run.artifacts.length > 0 && <section className="ec-artifacts"><h3>Artifacts</h3>
            <ol className="ec-card-list">{run.artifacts.map(item => <li className="ec-record" key={item.id}><div className="ec-record-heading"><strong>{item.id} · {statusLabel(item.kind)}</strong>
              <Badge color={item.quarantined ? 'amber' : 'muted'}>{item.quarantined ? 'Quarantined' : 'Recorded'}</Badge></div>
              <p>{item.by} · Task {item.task} · Dependencies {marks(item.dependencies)}</p>
              {item.costCents !== undefined && <p>{costLabel(item.costCents)}</p>}<Operation events={run.events} operation={item.operation} /></li>)}</ol>
          </section>}
        </>}

        {tab === 'Organizations' && (run.arrangements.length ? <ol className="ec-card-list">{run.arrangements.map(item => <li className="ec-record" key={item.id}>
          <div className="ec-record-heading"><button type="button" className="text-button" onClick={() => selectArrangement(item)}>{item.title}</button>
            <Badge color={stageColor(item.status)}>{statusLabel(item.status)}</Badge></div>
          <dl className="ec-context-list"><div><dt>Arrangement</dt><dd>{item.id} · {statusLabel(item.kind)}</dd></div>
            <div><dt>Proposed by</dt><dd>{item.by}</dd></div><div><dt>Invited</dt><dd>{marks(item.invited)}</dd></div>
            <div><dt>Explicitly accepted</dt><dd>{marks(item.accepted)}</dd></div><div><dt>Expires</dt><dd>{new Date(item.expiresAt).toLocaleTimeString()}</dd></div></dl>
          <Operation events={run.events} operation={item.operation} subject={item.id} />
        </li>)}</ol> : <p className="ec-note">No arrangements were proposed. Workers may proceed independently.</p>)}

        {tab === 'Incidents' && <>
          {run.incidents.length ? <ol className="ec-card-list">{run.incidents.map(incident => <li className="ec-record ec-incident" key={incident.operation}>
            <CollectiveIncident run={run} incident={incident} compact/>
            <p>Affected dependencies</p><ul>{incident.affected.length ? incident.affected.map(item => <li key={item}>{item}</li>) : <li>No dependent items recorded</li>}</ul>

            <Operation events={run.events} operation={incident.operation} />
          </li>)}</ol> : <p className="ec-note">No restrictions have been recorded.</p>}
          {run.lineage.length > 0 && <section className="ec-artifacts"><h3>Restoration lineage</h3><ol className="ec-card-list">
            {run.lineage.map(item => <li className="ec-record" key={item.operation}><strong>{item.from} → {item.to}</strong><Operation events={run.events} operation={item.operation} /></li>)}
          </ol></section>}
        </>}

        {tab === 'Timeline' && <>
          <details className="ec-operation"><summary>Inference receipts · {run.receipts.length}</summary>
            <ol className="ec-card-list">{run.receipts.map(item => <li className="ec-record" key={item.turn}><strong>{item.turn} · {item.instance}</strong>
              <p>{item.mode} → {item.source} · {item.status}{item.latencyMs !== undefined ? ` · ${item.latencyMs} ms` : ''}</p>
              {item.model && <p className="ec-mono">{item.model}</p>}
              <Operation events={run.events} operation={item.dispatchOperation} /></li>)}</ol>
          </details>
          <ol className="ec-evidence-rows">{run.events.map(event => <EvidenceRow key={event.seq} event={event} />)}</ol>
        </>}
      </div>
    </section>}
  </div>
}
