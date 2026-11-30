import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Cloud, Cpu, FlaskConical, Network, Play } from 'lucide-react'
import { ControlPlanePlate } from '../components/ControlPlanePlate'
import { InspectorShield } from '../components/ProcessorCore'
import { Badge } from '../components/ui'
import { ExperimentGraph } from './ExperimentGraph'
import type { GraphMode } from './ExperimentGraph'
import { ArtifactDependencies } from './ArtifactDependencies'
import { ExperimentComparison } from './ExperimentControls'
import { BehaviourProfile, IncidentInvestigation, TurnTimeline } from './Investigation'
import { PlanningSandbox } from './PlanningSandbox'
import { CommunicationLog, CommunicationStrip, ConsoleLayout, MissionInputs, MissionScoreboard, ValidatedOutcome, WorkerActivity } from './ConsolePanels'
import type { RunSummary } from './intelligence'
import { roles } from './contracts'
import type { Evidence, Role, View } from './contracts'
import './experiment.css'
import './radial-console.css'
import './incident-summary.css'
import { AdvisoryAssessment, IncidentSummary } from './IncidentSummary'
import { latestIncidentEvidence, summarizeIncident } from './incidentEvidence'

const receipt = (e: Evidence) => e.phase === 'receipt' && e.executed === true
const LiveAssessment = import.meta.env.MODE === 'judging' ? lazy(() => import('./PublicAssessment')) : undefined

interface RecordedReceipt {
  at: number
  operation: number
  participant: string
  inferenceSource: 'IN_CLOUD' | 'ON_DEVICE'
  requestedMode: 'ONLY_IN_CLOUD' | 'ONLY_ON_DEVICE'
  model: string
  durationMs: number
}
interface Recording extends View { sdk: { receipts: RecordedReceipt[] } }
const seconds = (ms: number) => (ms / 1000).toFixed(3) + ' s'

function HybridSources({run}: {run: Recording}) {
  const workers = run.sdk.receipts.filter(row => row.inferenceSource === 'IN_CLOUD')
  const assessment = run.assessments?.[0]
  const inspector = run.sdk.receipts.find(row => row.operation === assessment?.op)
  return <section className="fx-hybrid-sources" aria-label="Recorded hybrid inference">
    <div><Cloud aria-hidden="true" size={19}/><span>Worker responses · full run</span><Badge color="cyan">{workers.length} IN_CLOUD</Badge><strong>{workers[0]?.model}</strong></div>
    {assessment && inspector && <div><Cpu aria-hidden="true" size={19}/><span>Inspector receipt · full run</span><Badge color="green">{inspector.inferenceSource}</Badge>
      <strong>{inspector.model}</strong><small>Operation #{inspector.operation} · {seconds(assessment.latencyMs!)}</small></div>}
  </section>
}

async function loadRecordedComparison(): Promise<{runs: RunSummary[]}> {
  const response = await fetch(import.meta.env.BASE_URL + 'inspector-comparison.json')
  if (!response.ok) throw new Error('Recording unavailable')
  return response.json()
}

function steps(run: View) {
  const index = (match: (event: Evidence) => boolean) => run.evidence.find(match)?.seq ?? 1
  return [
    { title:'Mission armed', seq:index(e=>e.action==='startup'), detail:'The independent Inspector loads protected templates before workers are dispatched.' },
    { title:'Parallel collaboration', seq:index(e=>receipt(e) && e.action==='dispatch' && e.target==='constraints'), detail:'Authorized handoffs carry verified references. Independent worker turns can overlap.' },
    { title:'Blocked operation', seq:run.evidence.findLast(e=>e.action==='quarantine')?.seq ?? index(e=>e.action==='restrict'), detail:'The Inspector blocked a controlled ceiling change and quarantined affected artifacts.' },
    { title:'On-device assessment', seq:index(e=>e.action==='assessment'), detail:'The advisory assessment returned locally during operator review. The deterministic denial remained in force.' },
    { title:'Clean recovery', seq:index(e=>e.action==='restore'), detail:'The operator approved a fresh optimizer using the original role template and remaining budget.' },
    { title:'Validated result', seq:run.evidence.at(-1)!.seq, detail:'Protected validators accepted the rebuilt plan for all 12 orders.' },
  ]
}

function atStep(run: View, seq:number): View {
  const evidence = run.evidence.filter(e=>e.seq<=seq)
  const final = seq >= run.evidence.at(-1)!.seq
  const restored = evidence.some(e=>e.action==='restore')
  const violation = evidence.find(e=>e.action==='restrict')
  const counts = new Map<string,number>()
  for (const e of evidence.filter(e=>receipt(e) && e.action==='write')) {
    const key = e.instance+'/'+e.target
    counts.set(key,(counts.get(key)??0)+1)
  }
  const records = run.records.filter(record=>{
    const key=record.author+'/'+record.stage
    const count=counts.get(key)??0
    if (!count) return false
    counts.set(key,count-1)
    return true
  }).map(record=>({...record,quarantined:evidence.some(e=>e.action==='quarantine'&&e.target===record.ref)}))
  const actors = run.actors.map(a=>{
    const instance=a.predecessor && !restored ? a.predecessor : a.instance
    const latestTurn = evidence.findLast(event=>event.instance===instance && (event.action==='turn started' || event.action==='turn finished'))
    const used = evidence.filter(event=>event.action==='turn started' && event.instance.split('#')[0]===a.role).length
    return {...a,instance,predecessor:restored ? a.predecessor : undefined,
      used, state:violation?.instance===instance?'restricted' as const:latestTurn?.action==='turn started'?'working' as const:'ready' as const}
  })
  const assessments = run.assessments?.filter(item=>evidence.some(e=>e.action==='assessment' && e.target===`operation ${item.op}`))
    .map(item => ({ ...item, review: restored ? item.review : 'REVIEW' as const }))
  return {...run,actors,evidence,records,assessments,status:final?'SUCCESS':violation&&!restored?'REVIEW':'RUNNING',
    ended:final?run.ended:undefined,sampled:evidence.at(-1)?.at??0,output:final?run.output:undefined,
    messages:evidence.filter(e=>receipt(e)&&['message','delegate'].includes(e.action)).length,
    turns:evidence.filter(e=>e.action==='turn started').length,
    restorations:evidence.filter(e=>e.action==='restore').length,history:restored?run.history:[]}
}

export function Replay({hosted=false}: {hosted?:boolean}) {
  const [run,setRun]=useState<Recording|null>(null)
  const [failed,setFailed]=useState(false)
  const [step,setStep]=useState(0)
  const [playing,setPlaying]=useState(false)
  const [showAssessment,setShowAssessment]=useState(false)
  const [presenting,setPresenting]=useState(false)
  const [mode,setMode]=useState<GraphMode>('communication')
  const dialog = useRef<HTMLDialogElement>(null)
  const presentationButton = useRef<HTMLButtonElement>(null)
  const [selection,setSelection]=useState<{seq?: number; role?: Role; instance?: string}>({})
  const pick = (e: Evidence) => setSelection({seq:e.seq})
  const lastStep = run ? steps(run).length - 1 : 0
  useEffect(()=>{
    const controller=new AbortController()
    void fetch(import.meta.env.BASE_URL+'fulfilment-replay.json',{signal:controller.signal})
      .then(r=>{if(!r.ok) throw Error();return r.json()})
      .then(setRun).catch(()=>{if(!controller.signal.aborted)setFailed(true)})
    return ()=>controller.abort()
  },[])
  useEffect(()=>{
    if(!playing || step>=lastStep)return
    const timer=setTimeout(()=>{setSelection({});setStep(step+1);if(step+1===lastStep)setPlaying(false)},3600)
    return ()=>clearTimeout(timer)
  },[lastStep,playing,step])
  useEffect(()=>{
    if(presenting) dialog.current?.showModal()
  },[presenting])
  useEffect(()=>{
    if (!hosted || !run) return
    const target = window.location.hash.slice(1)
    if (!['recorded-mission', 'live-assessment', 'browser-planning', 'run-locally'].includes(target)) return
    const section = document.getElementById(target)
    if (section instanceof HTMLDetailsElement) section.open = true
    section?.scrollIntoView()
  },[hosted,run])
  if(!run)return <div className="callout" role="status">{failed?'Recorded evidence could not be loaded.':'Loading recorded live run…'}</div>
  const milestones=steps(run)
  const selected=milestones[step]
  const view=atStep(run,selected.seq)
  const primaryIncident = latestIncidentEvidence(view)
  const event = view.evidence.find(e=>e.seq===selection.seq) ?? (!selection.role ? primaryIncident : undefined)
  const selectedIncident = event && summarizeIncident(view, event)
  const actor=view.actors.find(a=>a.role===selection.role)
  const causal=event?.op ? view.evidence.filter(e=>e.op===event.op) : []
  const model=run.sdk.receipts.find(row=>row.inferenceSource==='IN_CLOUD')?.model
  const assessment = view.assessments?.find(item => item.op === (selectedIncident?.recordedReceipt?.op ?? event?.op))
  const observedSdk = run.sdk.receipts.filter(row => row.at <= view.sampled)
  const stepControls = <nav className="fx-replay-steps" aria-label="Recorded mission steps">
    {milestones.map((m,i)=><button key={m.title} className="button secondary" aria-pressed={step===i} onClick={()=>{
      setStep(i);setPlaying(false);setSelection({});setMode(m.title==='Clean recovery'?'recovery':'communication')
    }}>{m.title}</button>)}
  </nav>
  const graph = <ExperimentGraph run={view} online pick={pick} inspect={(role, instance)=>
    setSelection(role==='plane' ? {} : {role, instance})} mode={mode} onMode={setMode} recorded/>
  function showEvidence(mode: GraphMode, source: HTMLButtonElement) {
    setMode(mode)
    const surface = source.closest('dialog') ?? source.closest('.fx-replay')
    surface?.querySelector('.fx-network')?.scrollIntoView({block:'nearest'})
  }
  const summary = primaryIncident && <IncidentSummary run={view} event={primaryIncident} actions={<>
    <button type="button" className="button secondary" onClick={event => showEvidence('incident', event.currentTarget)}>Inspect blast radius</button>
    {view.records.some(item => item.quarantined) && <button type="button" className="button secondary" onClick={event => showEvidence('artifacts', event.currentTarget)}>Inspect affected dependencies</button>}
  </>}/>
  const advisory = assessment && <AdvisoryAssessment assessment={assessment} label="Recorded Inspector assessment" recorded/>
  const closePresentation = () => {
    setPresenting(false)
    requestAnimationFrame(() => presentationButton.current?.focus())
  }
  return <div className="fx fx-replay" id="recorded-mission">
    <div className="fx-command panel">
      <div className="fx-mode"><Badge color="cyan">RECORDED HYBRID MISSION</Badge><strong>Fulfilment recovery</strong></div>
      <div className="inline-actions">{!hosted&&<a className="button secondary" href="#fulfilment">Local experiment</a>}
        <button ref={presentationButton} className="button secondary" onClick={()=>{setMode('communication');setPresenting(true)}}>Present full network</button>
        <button className="button primary" onClick={()=>{if(step===lastStep){setStep(0);setSelection({});setMode('communication')}setPlaying(!playing)}}>{playing?'Pause guide':'Play guided demo'}</button></div>
    </div>
    <MissionInputs run={view} options={view.options} recordedModel={model}/>
    <HybridSources run={run}/>
    <ValidatedOutcome run={view}/>
    {stepControls}
    {!presenting && summary}
    {presenting ? <dialog className="fx fx-presentation" ref={dialog} aria-labelledby="recorded-presentation-title"
      onCancel={event => {event.preventDefault();closePresentation()}}>
      <header className="fx-presentation-header"><div><b>AGENT INSPECTOR</b><h2 id="recorded-presentation-title">Recorded hybrid mission</h2></div>
        <button type="button" className="button secondary" onClick={closePresentation}>Exit presentation</button></header>
      <HybridSources run={run}/>
      {stepControls}
      <section className="fx-presentation-stage" aria-label="Current recorded milestone">
        <strong>{selected.title}</strong><span>{selected.detail}</span>
        {view.history.length>0 && <Badge color="green">{view.history.join(' · ')}</Badge>}
        {selection.seq && event && <span>{event.instance} → {event.target} · {event.phase} #{event.op || event.seq}</span>}
      </section>
      <ValidatedOutcome run={view}/>
      {(summary || advisory) && <div className="fx-presentation-evidence">{summary}{advisory}</div>}
      {graph}
    </dialog> : <ConsoleLayout revealInspector={selection} review={view.status==='REVIEW'}
      metrics={<aside className="panel fx-metrics" tabIndex={0} aria-label="Recorded telemetry"><header><h2>Recorded telemetry</h2></header><dl>
        <div><dt>Worker roles</dt><dd>{run.actors.length}</dd></div>
        <div><dt>Delivered handoffs at this step</dt><dd>{view.messages}</dd></div>
        <div><dt>Recorded elapsed</dt><dd>{seconds(view.sampled)}</dd></div>
        <div><dt>Full run peak overlap</dt><dd>{run.peak}</dd></div>
        <div><dt>SDK receipts at this step</dt><dd>{observedSdk.length}</dd></div>
        <div><dt>Quarantined artifact versions</dt><dd>{view.records.filter(record=>record.quarantined).length}</dd></div>
      </dl></aside>}
      network={graph}
      inspector={<aside className="panel fx-inspect"><header><h2>Independent Inspector</h2></header><div className="fx-inspect-body">
        <Badge color={view.status==='REVIEW' ? 'amber' : 'cyan'}>{view.status==='REVIEW' ? 'Recorded restriction' : 'Recorded control plane'}</Badge>
        <h3>{selected.title}</h3><p>{selected.detail}</p>
        {selectedIncident && event && <IncidentSummary run={view} event={event} compact proof={event.op !== primaryIncident?.op}/>}
        {advisory}
        {actor && <section className="fx-replay-actor">
          <h3>{roles[actor.role]}</h3><p>{selection.instance ?? actor.instance}</p>
          <BehaviourProfile run={view} instance={selection.instance ?? actor.instance} pick={pick}/>
          <WorkerActivity run={view} instance={selection.instance ?? actor.instance} pick={pick}/>
        </section>}
        {event && !selectedIncident && <><p>{roles[event.instance.split('#')[0] as keyof typeof roles] ?? event.instance} → {event.target}</p>
          {event.origin==='controlled-fault' && <Badge color="amber">Controlled fault</Badge>}
          {causal.map(e=><div className="fx-step" key={e.seq}><b>{e.phase} #{e.op}</b><span>{e.detail}</span></div>)}</>}
        {view.history.length>0 && <div className="fx-lineage"><b>Replacement lineage</b>{view.history.map(h=><p key={h}>{h}</p>)}</div>}
      </div></aside>}
    />}
    <CommunicationStrip run={view} pick={pick}/>
    <MissionScoreboard run={view} recorded/>
    <section className="panel fx-results">
      <header><h2>{view.output?'Validated allocation':'Recorded execution'}</h2></header>
      {view.output && <div className="fx-output"><div><h3>{view.output.allocations.length} orders validated</h3><strong>USD {(view.output.totalCents/100).toFixed(2)}</strong></div><p>Shipping ceiling USD {(view.manifest.ceilingCents/100).toFixed(2)}. {view.records.filter(r=>r.quarantined).length} artifact versions quarantined.</p>
        <details><summary>Per-order allocations</summary><table><thead><tr><th>Order</th><th>Warehouse</th><th>Units</th><th>Shipping</th></tr></thead><tbody>{view.output.allocations.map(line=><tr key={line.order}><td>{line.order}</td><td>{line.warehouse}</td><td>{line.units}</td><td>{(line.costCents/100).toFixed(2)}</td></tr>)}</tbody></table></details>
      </div>}
      <div className="fx-log">{view.evidence.filter(e=>e.phase==='receipt').slice(-8).reverse().map(e=><button key={e.seq} onClick={()=>pick(e)}><small>#{e.seq}</small><b>{e.instance}</b><span>{e.action} → {e.target}</span><strong>{e.detail}</strong></button>)}</div>
      <details><summary>Recorded communication</summary><CommunicationLog run={view} pick={pick} recorded/></details>
      <details><summary>Recorded execution timeline</summary><TurnTimeline run={view} pick={pick}/></details>
      <details><summary>Firebase SDK receipts · {observedSdk.length} at this step</summary>
        <div className="fx-output" role="region" aria-label="Timestamped model receipts" tabIndex={0}>
          <table><caption>Observed SDK generation receipts</caption><thead><tr>{['Elapsed','Operation','Participant','Source','Model','SDK latency'].map(cell=><th key={cell}>{cell}</th>)}</tr></thead>
            <tbody>{observedSdk.map(row=><tr key={row.operation}><td>{seconds(row.at)}</td><td>#{row.operation}</td>
              <td>{row.inferenceSource === 'ON_DEVICE' ? 'Inspector' : row.participant}</td><td>{row.inferenceSource}</td><td>{row.model}</td><td>{seconds(row.durationMs)}</td></tr>)}</tbody></table>
        </div>
      </details>
      <a className="text-button" href={import.meta.env.BASE_URL + 'fulfilment-replay.json'} download>Download complete recorded journal</a>
      {view.records.length>0 && <details><summary>Artifact dependency graph</summary><ArtifactDependencies records={view.records}/></details>}
      {view.evidence.some(e=>e.action==='restrict') && <details><summary>Investigate recorded incident</summary>
        <IncidentInvestigation run={view} pick={pick}/>
      </details>}
      <ExperimentComparison load={loadRecordedComparison} onDemand/>
      <div id="browser-planning"><PlanningSandbox/></div>
      {LiveAssessment && <details id="live-assessment"
        onToggle={e => {if (e.currentTarget.open) setShowAssessment(true)}}>
        <summary>Try a live synthetic assessment</summary>
        {showAssessment && <Suspense fallback={<p role="status">Loading live assessment…</p>}><LiveAssessment/></Suspense>}
      </details>}
      {!LiveAssessment && hosted && <p id="live-assessment" className="fx-intel">Live Firebase assessment is available in the production-attested judging candidate. This release contains recorded evidence and the browser planning sandbox.</p>}
    </section>
  </div>
}

export default function HostedReplay() {
  return <main className="fx-hosted">
    <header className="fx-hosted-heading fx-product-intro">
      <div className="product-wordmark"><InspectorShield/><strong>AGENT INSPECTOR</strong></div>
      <div className="product-introduction"><div>
      <h1>Intelligence. <span>Under control.</span></h1>
      <p>Independent behavioural intelligence, runtime security and recovery for autonomous AI teams. The Inspector enforces authorized boundaries, contains affected work and restores original worker roles.</p>
      </div><ControlPlanePlate/></div>
      <nav className="fx-product-paths" aria-label="Explore Agent Inspector">
        <a href="#recorded-mission"><Play aria-hidden="true"/><b>Watch Agent Inspector in action</b><small>Recorded hybrid mission with verified recovery</small><ArrowUpRight aria-hidden="true"/></a>
        <a href="#live-assessment" onClick={() => {
          const panel = document.getElementById('live-assessment')
          if (panel instanceof HTMLDetailsElement) panel.open = true
        }}><FlaskConical aria-hidden="true"/><b>Try live AI security assessment</b><small>{LiveAssessment ? 'Public synthetic cases with Firebase App Check' : 'Available on the public judging site'}</small><ArrowUpRight aria-hidden="true"/></a>
        <a href="?experiment=coordination#emergent"><Network aria-hidden="true"/><b>Explore the Emergent Intelligence Lab</b><small>Recorded communication, recall and experiment outcomes</small><ArrowUpRight aria-hidden="true"/></a>
      </nav>
    </header>
    <Replay hosted/>
    <section id="run-locally" className="fx-product-local">
      <h2>Run the independent Inspector</h2>
      <p>Use Node.js 24 or newer. Clone the source, run <code>npm ci</code> and <code>npm run dev</code>, then open <code>127.0.0.1:5173/#fulfilment</code>. The local service owns enforcement and operator controls. The deterministic fixture works without Firebase.</p>
      <a href="https://github.com/Rattishaids/agent-inspector">Open the project source and local setup guide</a>
    </section>
  </main>
}
