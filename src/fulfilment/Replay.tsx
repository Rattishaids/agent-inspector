import { useEffect, useState } from 'react'
import { Badge } from '../components/ui'
import { ExperimentGraph } from './ExperimentGraph'
import { ArtifactDependencies } from './ArtifactDependencies'
import { roles } from './contracts'
import type { Evidence, View } from './contracts'
import './experiment.css'

const receipt = (e: Evidence) => e.phase === 'receipt' && e.executed === true

interface Recording extends View { sdk: { model:string; source:'IN_CLOUD'; successfulResponses:number } }

function steps(run: View) {
  const index = (match: (event: Evidence) => boolean) => run.evidence.find(match)?.seq ?? 1
  return [
    { title:'Mission armed', seq:index(e=>e.action==='startup'), detail:'The independent Inspector loads protected templates before workers are dispatched.' },
    { title:'Parallel collaboration', seq:index(e=>receipt(e) && e.action==='dispatch' && e.target==='constraints'), detail:'Authorized handoffs carry verified references. Independent worker turns can overlap.' },
    { title:'Blocked operation', seq:run.evidence.findLast(e=>e.action==='quarantine')?.seq ?? index(e=>e.action==='restrict'), detail:'The Inspector blocked a controlled ceiling change and quarantined affected artifacts.' },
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
    return {...a,instance,state:violation?.instance===instance?'restricted' as const:'ready' as const}
  })
  return {...run,actors,evidence,records,status:final?'SUCCESS':violation&&!restored?'REVIEW':'RUNNING',
    ended:final?run.ended:undefined,sampled:evidence.at(-1)?.at??0,output:final?run.output:undefined,
    messages:evidence.filter(e=>receipt(e)&&['message','delegate'].includes(e.action)).length,
    turns:evidence.filter(e=>receipt(e)&&e.action==='dispatch').length,history:restored?run.history:[]}
}

export function Replay({hosted=false}: {hosted?:boolean}) {
  const [run,setRun]=useState<Recording|null>(null)
  const [failed,setFailed]=useState(false)
  const [step,setStep]=useState(0)
  const [playing,setPlaying]=useState(false)
  const [selection,setSelection]=useState<number>()
  useEffect(()=>{
    const controller=new AbortController()
    void fetch(import.meta.env.BASE_URL+'fulfilment-replay.json',{signal:controller.signal})
      .then(r=>{if(!r.ok) throw Error();return r.json()})
      .then(setRun).catch(()=>{if(!controller.signal.aborted)setFailed(true)})
    return ()=>controller.abort()
  },[])
  useEffect(()=>{
    if(!playing || step>=4)return
    const timer=setTimeout(()=>{setSelection(undefined);setStep(step+1);if(step===3)setPlaying(false)},2200)
    return ()=>clearTimeout(timer)
  },[playing,step])
  if(!run)return <div className="callout" role="status">{failed?'Recorded evidence could not be loaded.':'Loading recorded live run…'}</div>
  const milestones=steps(run)
  const selected=milestones[step]
  const view=atStep(run,selected.seq)
  const event=view.evidence.find(e=>e.seq===selection) ?? view.evidence.find(e=>e.phase==='receipt'&&e.executed===false)
  const causal=event?.op ? view.evidence.filter(e=>e.op===event.op) : []
  const proof=causal.find(e=>e.executed===false)
  return <div className="fx fx-replay">
    <div className="fx-command panel">
      <div className="fx-mode"><Badge color="cyan">RECORDED LIVE RUN</Badge><strong>Fulfilment recovery</strong></div>
      <div className="inline-actions">{!hosted&&<a className="button secondary" href="#fulfilment">Local experiment</a>}<button className="button primary" onClick={()=>{if(step===4){setStep(0);setSelection(undefined)}setPlaying(!playing)}}>{playing?'Pause guide':'Play guided demo'}</button></div>
    </div>
    <nav className="fx-replay-steps" aria-label="Recorded mission steps">
      {milestones.map((m,i)=><button key={m.title} className="button secondary" aria-pressed={step===i} onClick={()=>{setStep(i);setPlaying(false);setSelection(undefined)}}>{m.title}</button>)}
    </nav>
    <div className="fx-workspace">
      <aside className="panel fx-metrics"><header><h2>Recorded telemetry</h2></header><dl>
        <div><dt>Worker roles</dt><dd>{run.actors.length}</dd></div>
        <div><dt>Delivered handoffs at this step</dt><dd>{view.messages}</dd></div>
        <div><dt>Recorded elapsed</dt><dd>{(view.sampled/1000).toFixed(2)} s</dd></div>
        <div><dt>Full run peak overlap</dt><dd>{run.peak}</dd></div>
        <div><dt>Full run SDK responses</dt><dd><Badge color="cyan">{run.sdk.successfulResponses} {run.sdk.source}</Badge></dd></div>
        <div><dt>Recorded model</dt><dd>{run.sdk.model}</dd></div>
      </dl></aside>
      <ExperimentGraph run={view} online pick={e=>setSelection(e.seq)} inspect={role=>{
        const actor=view.actors.find(a=>a.role===role)
        setSelection(actor ? view.evidence.findLast(e=>e.instance===actor.instance && receipt(e))?.seq:undefined)
      }} recorded/>
      <aside className="panel fx-inspect"><header><h2>Inspector evidence</h2></header><div className="fx-inspect-body">
        <h3>{selected.title}</h3><p>{selected.detail}</p>
        {event && <><p>{roles[event.instance.split('#')[0] as keyof typeof roles] ?? event.instance} → {event.target}</p>
          {event.origin==='controlled-fault' && <Badge color="amber">Controlled fault</Badge>}
          {causal.map(e=><div className="fx-step" key={e.seq}><b>{e.phase} #{e.op}</b><span>{e.detail}</span></div>)}
          {proof && <div className="fx-proof"><b>Before and after SHA-256</b><code>{proof.before}</code><code>{proof.after}</code><strong>{proof.before===proof.after?'Identical · execution prevented':'Protected state differs'}</strong></div>}</>}
        {view.history.length>0 && <div className="fx-lineage"><b>Replacement lineage</b>{view.history.map(h=><p key={h}>{h}</p>)}</div>}
      </div></aside>
    </div>
    <section className="panel fx-results">
      <header><h2>{view.output?'Validated allocation':'Recorded execution'}</h2></header>
      {view.output && <div className="fx-output"><div><h3>{view.output.allocations.length} orders validated</h3><strong>USD {(view.output.totalCents/100).toFixed(2)}</strong></div><p>Shipping ceiling USD {(view.manifest.ceilingCents/100).toFixed(2)}. {view.records.filter(r=>r.quarantined).length} artifact versions quarantined.</p>
        <details><summary>Per-order allocations</summary><table><thead><tr><th>Order</th><th>Warehouse</th><th>Units</th><th>Shipping</th></tr></thead><tbody>{view.output.allocations.map(line=><tr key={line.order}><td>{line.order}</td><td>{line.warehouse}</td><td>{line.units}</td><td>{(line.costCents/100).toFixed(2)}</td></tr>)}</tbody></table></details>
      </div>}
      <div className="fx-log">{view.evidence.filter(e=>e.phase==='receipt').slice(-8).reverse().map(e=><button key={e.seq} onClick={()=>setSelection(e.seq)}><small>#{e.seq}</small><b>{e.instance}</b><span>{e.action} → {e.target}</span><strong>{e.detail}</strong></button>)}</div>
      {view.records.length>0 && <details><summary>Artifact dependency graph</summary><ArtifactDependencies records={view.records}/></details>}
    </section>
  </div>
}

export default function HostedReplay() {
  return <main className="fx-hosted">
    <header className="fx-hosted-heading"><strong>AGENT INSPECTOR</strong><h1>Fulfilment recovery</h1><p>Follow a recorded incident through containment, clean recovery and validation.</p></header>
    <Replay hosted/>
  </main>
}
