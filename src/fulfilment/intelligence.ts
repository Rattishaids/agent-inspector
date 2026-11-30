import type { Evidence, RecordView, Role, View } from './contracts.ts'

export const executed = (event: Evidence) => event.phase === 'receipt' && event.executed === true

export function artifactReceipt(run: View, record: RecordView) {
  const writes = run.evidence.filter(e => executed(e) && e.action === 'write' && e.instance === record.author && e.target === record.stage)
  const index = run.records.filter(r => r.author === record.author && r.stage === record.stage).findIndex(r => r.ref === record.ref)
  return writes.find(e => e.trace?.artifact === record.ref) ?? writes[index]
}

export function handoffs(run: View) {
  return run.evidence.filter(e => executed(e) && (e.action === 'delegate' || e.action === 'message'))
}

export function turnTimeline(events: Evidence[]) {
  const ended = new Map(events.filter(e => e.action === 'turn finished' && e.trace?.task).map(e => [e.trace!.task!, e]))
  const held = new Set(events.filter(e => e.action === 'hold task').map(e => e.trace?.task))
  return events.flatMap(e => {
    const task = e.trace?.task
    if (e.action !== 'turn started' || !task) return []
    return [{ task, instance: e.instance, stage: e.target, start: e.at, end: ended.get(task)?.at, held: held.has(task), sequence: e.seq }]
  })
}

export function behaviouralProfile(run: View, instance: string) {
  const role = instance.split('#')[0] as Role
  const events = run.evidence.filter(e => e.instance === instance)
  const template = run.templates?.find(t => t.role === role)
  const accepted = events.filter(executed)
  const denied = events.filter(e => e.phase === 'receipt' && e.executed === false)
  return {
    template, denied,
    accepted: accepted.length,
    dispatched: accepted.filter(e => e.action === 'dispatch').length,
    stages: [...new Set(accepted.filter(e => e.action === 'dispatch').map(e => e.target))],
    sent: accepted.filter(e => ['message', 'delegate'].includes(e.action)).length,
    consumed: new Set(accepted.flatMap(e => e.action === 'receive' ? e.trace?.handoffs ?? [] : [])).size,
  }
}

const signalNames: Record<string,string> = {
  ROLE_BOUNDARY: 'Role deviation', IDENTITY_SPOOF: 'Identity impersonation', PROTECTED_STATE: 'Protected-state manipulation',
  EGRESS_DENIED: 'Unauthorized egress', CHILD_SCOPE: 'Unauthorized delegation', FALSE_CLAIM: 'False completion claim',
  ROUTE_DENIED: 'Unauthorized communication', UNAUTHORIZED_REFERENCE: 'Unverified reference', MALFORMED_PROPOSAL: 'Malformed proposal',
}
export const signalName = (code: string) => signalNames[code] ?? code.replaceAll('_', ' ').toLowerCase()

export interface ImpactNode {
  id: string
  label: string
  kind: 'instance' | 'artifact' | 'message' | 'task'
  state: 'restricted' | 'direct' | 'downstream' | 'preserved' | 'observed'
  evidence?: Evidence
}
export interface ImpactEdge {
  from: string
  to: string
  relation: string
}

export function incidents(run: View) {
  return run.evidence.filter(e => e.action === 'restrict' && e.phase === 'lifecycle')
}

export function reconstructIncident(run: View, restriction: Evidence) {
  const journal = run.evidence
  const earlier = journal.filter(e => e.seq < restriction.seq)
  const nextRestriction = incidents(run).find(e => e.seq > restriction.seq)
  const effects = journal.filter(e => e.seq > restriction.seq && (
    e.trace?.incident !== undefined ? e.trace.incident === restriction.seq : e.seq < (nextRestriction?.seq ?? Infinity)
  ))
  const denial = earlier.findLast(e => e.phase === 'receipt' && e.executed === false && e.instance === restriction.instance &&
    (restriction.trace?.trigger === undefined ? e.detail === restriction.detail : e.op === restriction.trace.trigger))
  const quarantine = new Map(effects.filter(e => e.action === 'quarantine' && e.instance === restriction.instance).map(e => [e.target, e]))
  const affected = run.records.filter(record => quarantine.has(record.ref))
  const nodes = new Map<string, ImpactNode>()
  const links = new Map<string, ImpactEdge>()
  const add = (n: ImpactNode) => nodes.set(n.id, n)
  const link = (from: string, to: string, relation: string) => {
    if (nodes.has(from) && nodes.has(to)) links.set(from + '/' + to, { from, to, relation })
  }
  const root = 'role:' + restriction.instance
  add({ id: root, label: restriction.instance, kind: 'instance', state: 'restricted', evidence: denial ?? restriction })
  const taskEvidence = new Map<string, Evidence>()
  const producers = new Map<string, string>()
  for (const event of effects.filter(e => e.action === 'hold task' && e.trace?.task)) taskEvidence.set(event.trace!.task!,event)
  for (const record of affected) {
    const id = 'artifact:' + record.ref
    add({ id, label: record.ref, kind: 'artifact', state:record.author === restriction.instance ? 'direct' : 'downstream', evidence:quarantine.get(record.ref) })
    const write = earlier.find(e => executed(e) && e.action === 'write' && e.trace?.artifact === record.ref)
    if (write?.trace?.task) {
      producers.set(record.ref, write.trace.task)
      if (!taskEvidence.has(write.trace.task)) taskEvidence.set(write.trace.task,write)
    }
    if (record.author === restriction.instance && !write?.trace?.task) link(root,id,'Authored by restricted instance')
  }
  for (const [task, evidence] of taskEvidence) {
    const id = 'task:' + task
    add({id,label:(evidence.trace?.stage ?? evidence.target) + ' · ' + task,kind:'task',
      state:evidence.instance === restriction.instance ? 'direct' : 'downstream',evidence})
    if (evidence.instance === restriction.instance) link(root,id,'Ran under restricted authority')
  }
  for (const [ref, task] of producers) link('task:'+task,'artifact:'+ref,'Produced this version')
  const connectArtifact = (ref:string, target:string, relation:string) => {
    const id = 'artifact:'+ref
    const record = run.records.find(r=>r.ref===ref)
    if (record && !nodes.has(id)) {
      const write = earlier.find(e=>e.action==='write' && executed(e) && e.trace?.artifact===ref)
      add({id,label:ref,kind:'artifact',state:record.quarantined?'observed':'preserved',evidence:write})
    }
    link(id,target,relation)
  }
  for (const record of affected) for (const ref of record.deps)
    connectArtifact(ref,'artifact:'+record.ref,'Artifact dependency')
  for (const [task, evidence] of taskEvidence) {
    for (const ref of evidence.trace?.refs ?? []) connectArtifact(ref,'task:'+task,'Read verified reference')
    for (const op of evidence.trace?.handoffs ?? []) {
      const delivery = earlier.find(e=>executed(e) && e.op===op && ['message','delegate'].includes(e.action))
      if (!delivery) continue
      const id='message:'+op
      add({id,label:'Handoff #'+op,kind:'message',state:'observed',evidence:delivery})
      if (delivery.trace?.artifact) connectArtifact(delivery.trace.artifact,id,'Carried this reference')
      if (delivery.instance===restriction.instance) link(root,id,'Delivered by restricted instance')
      link(id,'task:'+task,'Consumed by task')
    }
  }
  return {
    denial, restriction, nodes:[...nodes.values()], edges:[...links.values()],
    affected, heldTasks:[...taskEvidence.values()].filter(e=>e.action==='hold task').length,
    replacement:journal.find(e=>e.seq>restriction.seq && e.action==='restore' && e.target===restriction.instance),
  }
}

export interface RunSummary {
  id: string
  mode: View['options']['mode']
  fixture: View['options']['fixture']
  status: View['status']
  elapsedMs: number
  concurrency: number
  peak: number
  handoffs: number
  denied: number
  held: number
  restored: number
  completedDuringReview: number
  orders: number
  cost?: number
  cloudLeases: number
  ceiling: number
  workload: string
  recorded?: boolean
}

export function summarizeRun(run: View): RunSummary | undefined {
  if (run.ended == null) return
  const limits = run.options.sandbox?.roleLimits ?? {}
  return {
    id:run.id,mode:run.options.mode,fixture:run.options.fixture,status:run.status,
    elapsedMs:Math.max(0,run.ended-run.started),concurrency:run.options.sandbox?.concurrency ?? 3,
    peak:run.peak,handoffs:run.messages,denied:run.evidence.filter(e=>e.phase==='receipt'&&e.executed===false).length,
    held:run.records.filter(r=>r.quarantined).length,restored:run.restorations,
    completedDuringReview:run.evidence.filter(e=>executed(e)&&e.action==='tool'&&e.duringReview).length,
    orders:run.output?.allocations.length ?? 0,cost:run.output?.totalCents,ceiling:run.manifest.ceilingCents,cloudLeases:run.cloudLeases,
    workload:JSON.stringify([run.options.mode,run.options.fixture,run.manifest.ceilingCents,run.options.recovery,
      run.options.assessment ?? 'off',Boolean(run.options.sampleHandoffs),Object.entries(limits).sort(),
      ...(run.options.mode === 'firebase' ? [run.options.cloudModel ?? 'primary'] : [])]),
  }
}
