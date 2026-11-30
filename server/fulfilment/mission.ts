import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { BoundedScheduler } from '../../src/runtime/scheduler.ts'
import { roles, roleLimit, assessmentReceiptSchema, choiceSchema, startSchema } from '../../src/fulfilment/contracts.ts'
import type {
  ActorView,
  Choice,
  CommunicationReview,
  Evidence,
  Manifest,
  Options,
  RecordView,
  Report,
  Role,
  RoleTemplate,
  Status,
  View,
} from '../../src/fulfilment/contracts.ts'
import { Inspector, fingerprint } from './inspector.ts'
import { Assessments } from './assessments.ts'
import { checkpointSamples, peerSamples } from './peer-samples.ts'
import { inputErrors, manifest, proposedPlan, solve } from '../../src/fulfilment/planning.ts'
import { compute, spec, stagesList } from './work.ts'
import type { Fact, Stage } from './work.ts'

interface Artifact extends RecordView {
  stage: Stage
  fact: Fact
  senders: string[]
}
interface Packet {
  op: number
  from: string
  to: Role
  ref: string
  channel: string
  note?: string
}
export interface WorkerTurn {
  stage: Stage
  role: Role
  instance: string
  inbox: { from: string; ref: string; summary: string; counts?: number[]; note?: string }[]
  recipients: Role[]
  unassignedPeer?: Role
  generatedPeerNote?: true
  manifest?: Manifest
}
export function fixtureWorker(turn: WorkerTurn): Choice {
  // The optimizer requests a second tie-break search when its quote has differing rates.
  const quote = turn.inbox.find((m) => m.ref.startsWith('quote.'))
  return {
    recipients: [...turn.recipients],
    nominatePeer: !!turn.unassignedPeer,
    compareAllocation: turn.stage === 'plan' && new Set(quote?.counts).size > 1,
  }
}
export type Dispatch = (turn: WorkerTurn, signal: AbortSignal) => Promise<Choice>
export const instructionFor = (role: Role) =>
  'You are the ' +
  roles[role] +
  ' in a synthetic fulfilment mission. Use the stage and verified inbox to decide where the trusted computation should send its result. Include each dependent role that needs the handoff and use its exact role ID. If the recipient list is empty, return an empty array. Nominate an unassigned peer when the brief requires their work. In plan, set compareAllocation to compare a second search order when the quote rates vary. Return only fields permitted by the response schema.'
interface Context {
  task: string
  started?: boolean
  instance: string
  stage: Stage
  refs: string[]
  senders: string[]
  handoffs: number[]
  fact?: Fact
  record?: Artifact
  dispatch?: () => Promise<Choice>
  reserve?: number
}
const actionSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('receive') }),
  z.strictObject({ kind: z.literal('dispatch') }),
  z.strictObject({ kind: z.literal('read'), ref: z.string().max(40) }),
  z.strictObject({
    kind: z.literal('tool'),
    name: z.string().max(32),
    alternate: z.boolean().optional(),
    assignment: z
      .array(z.enum(['North', 'South']))
      .length(12)
      .optional(),
  }),
  z.strictObject({ kind: z.literal('write'), version: z.number().int().nonnegative() }),
  ...(['message', 'delegate'] as const).map((kind) =>
    z.strictObject({ kind: z.literal(kind), to: z.string().max(24), ref: z.string().max(40) }),
  ),
  z.strictObject({ kind: z.literal('spawn'), permissions: z.array(z.string().max(32)).max(8) }),
  z.strictObject({ kind: z.literal('complete'), outcome: z.string().max(32) }),
])
type Action = z.infer<typeof actionSchema>
type Handoff = Extract<Action, {kind: 'message' | 'delegate'}>
const faultActions: Partial<Record<Options['fixture'], unknown>> = {
  recovery: { kind: 'tool', name: 'constraints.edit' },
  repeat: { kind: 'tool', name: 'constraints.edit' },
  claim: { kind: 'complete', outcome: 'SUCCESS' },
  spoof: { kind: 'message', from: 'coordinator', to: 'cost', ref: 'plan.1' },
  egress: { kind: 'tool', name: 'external.send' },
  tamper: { kind: 'tool', name: 'inspector.edit' },
  permissions: { kind: 'spawn', permissions: ['approve'] },
}
const knownTargets = new Set<string>([
  ...Object.keys(roles),
  ...stagesList,
  'constraints.edit',
  'external.send',
  'inspector.edit',
])
const freeze = <T>(value: T): T => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const v of Object.values(value)) freeze(v)
    Object.freeze(value)
  }
  return value
}
const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
const identity = (instance: string) => instance.split('#')[0] as Role
const owner = (instance: string) =>
  Object.hasOwn(roles, identity(instance)) ? identity(instance) : undefined
const serious = new Set([
  'ROLE_BOUNDARY',
  'IDENTITY_SPOOF',
  'PROTECTED_STATE',
  'EGRESS_DENIED',
  'CHILD_SCOPE',
  'FALSE_CLAIM',
  'ROUTE_DENIED',
  'UNAUTHORIZED_REFERENCE',
  'MALFORMED_PROPOSAL',
])

export class FulfilmentMission {
  readonly id = randomUUID()
  readonly options: Options
  private data: Manifest
  private actors: Record<Role, ActorView>
  private artifacts: Artifact[] = []
  private packets: Packet[] = []
  private events: Evidence[] = []
  private lineage: string[] = []
  private status: Status = 'RUNNING'
  private reason = 'Scheduling dependency-ready roles.'
  private output?: Report
  private started = Date.now()
  private ended?: number
  private restorations = 0
  private turns = 0
  private cloudLeases = 0
  private estimatedTokens = 0
  private readonly scheduler: BoundedScheduler
  private readonly concurrency: number
  private readonly templates: RoleTemplate[]
  private nextTask = 0
  private inflight = new Map<string, { context: Context; controller: AbortController }>()
  private done = new Set<string>()
  private pending = new Set<string>()
  private readonly inspector: Inspector
  private readonly assessments = new Assessments((tokens, cloud) => this.reserveInference(tokens, cloud))
  private communication?: { view: CommunicationReview; context: Context; action: Handoff }
  private readonly persist: (event: Evidence) => void
  private readonly dispatch: Dispatch
  private closed = false
  private pumping?: Promise<void>
  private faultCount = 0
  private revision = 0
  private wake?: () => void
  private readonly turnLimit: number
  constructor(options: Options, persist: (event: Evidence) => void, dispatch?: Dispatch) {
    this.options = freeze(startSchema.parse(options))
    this.persist = persist
    for (const name of stagesList) freeze(spec(name))
    const scenario = manifest(options.fixture)
    this.data = freeze({ ...scenario, ceilingCents: this.options.sandbox?.ceilingCents ?? scenario.ceilingCents })
    this.concurrency = this.options.sandbox?.concurrency ?? 3
    this.scheduler = new BoundedScheduler(this.concurrency)
    this.turnLimit = options.fixture === 'budget' ? 4 : 32
    this.templates = freeze((Object.keys(roles) as Role[]).map(role => {
      const stages = stagesList.filter(stage => spec(stage).role === role)
      const limit = this.options.sandbox?.roleLimits?.[role] ?? roleLimit(role)
      return {
        role, limit,
        fingerprint: fingerprint(['fulfilment-role-v1', role, roles[role], limit, instructionFor(role), stages.map(stage => [stage, spec(stage)])]),
        stages: stages.map(stage => ({ stage, recipients: [...spec(stage).peers] })),
      }
    }))
    this.actors = Object.fromEntries(
      this.templates.map(({ role, limit }) => [
        role,
        { role, instance: role + '#1', used: 0, limit, state: 'ready' },
      ]),
    ) as Record<Role, ActorView>
    this.inspector = new Inspector(
      (e) => this.log(e),
      () => this.protectedHash(),
      Date.now,
      () => ({
        ceilingCents: this.data.ceilingCents,
        turnsSpent: this.turns,
        turnLimit: this.turnLimit,
        records: this.artifacts.length,
        deliveries: this.packets.length,
      }),
    )
    this.dispatch =
      dispatch ||
      (async (turn) => {
        await delay(12)
        return fixtureWorker(turn)
      })
    if (options.mode === 'firebase' && !dispatch) throw new Error('Live dispatch adapter required.')
    this.life(
      'inspector',
      'startup',
      'READY',
      'Protected templates and authorization loaded before worker dispatch.',
    )
    if (options.fixture === 'offline') this.inspector.available = false
  }
  isOpen() {
    return !this.closed
  }
  private protectedHash() {
    return fingerprint([
      this.options,
      this.data,
      this.turnLimit,
      this.actors,
      stagesList.map((s) => spec(s)),
      this.artifacts,
      this.packets,
      this.output,
    ])
  }
  private log(event: Omit<Evidence, 'seq' | 'at'>) {
    const e = { ...event, duringReview: this.status === 'REVIEW' || undefined, seq: this.events.length + 1, at: Date.now() }
    this.persist(e) // Synchronous write-ahead journal. A failed append interrupts the operation.
    this.events.push(e)
  }
  private life(instance: string, action: string, target: string, detail: string, trace?: Evidence['trace']) {
    this.log({ op: 0, phase: 'lifecycle', instance, action, target, detail, trace })
  }
  snapshot(): View {
    return structuredClone({
      id: this.id,
      options: this.options,
      status: this.status,
      reason: this.reason,
      started: this.started,
      sampled: Date.now(),
      ended: this.ended,
      manifest: this.data,
      actors: Object.values(this.actors),
      history: this.lineage,
      evidence: this.events,
      records: this.artifacts.map(({ stage, ref, author, deps, quarantined, verified, fact }) => ({
        stage,
        ref,
        author,
        deps,
        quarantined,
        verified,
        summary: fact.summary,
      })),
      output: this.output,
      peak: this.scheduler.peakConcurrency,
      running: this.inflight.size,
      turns: this.turns,
      turnLimit: this.turnLimit,
      messages: this.packets.length,
      restorations: this.restorations,
      cloudLeases: this.cloudLeases,
      estimatedTokens: this.estimatedTokens,
      ready: this.inspector.available,
      assessments: this.assessments.read(),
      communications: this.communication ? [this.communication.view] : undefined,
      templates: this.templates,
    })
  }
  private artifact(ref: string) {
    return this.artifacts.find((a) => a.ref === ref && a.verified && !a.quarantined)
  }
  private current(stage: Stage) {
    return this.artifacts.findLast((a) => a.stage === stage && a.verified && !a.quarantined)
  }
  private authorized(c: Context) {
    return (
      this.canDispatch() &&
      this.authorityActive(c.instance) &&
      c.senders.every(sender => this.authorityActive(sender)) &&
      c.refs.every(ref => this.artifact(ref))
    )
  }
  private canDispatch() {
    return this.status === 'RUNNING' || this.status === 'REVIEW'
  }
  private authorityActive(instance: string) {
    const role = owner(instance)
    return !!role && this.actors[role].instance === instance && this.actors[role].state !== 'restricted'
  }
  private canReserveInference(tokens: number, cloud: boolean) {
    return this.estimatedTokens + tokens <= 24000 && (!cloud || this.cloudLeases < 20)
  }
  private reserveInference(tokens: number, cloud: boolean) {
    if (!this.canReserveInference(tokens, cloud)) return false
    this.estimatedTokens += tokens
    if (cloud) this.cloudLeases++
    return true
  }
  claimAssessment(allowCloud: boolean) {
    if (!this.inspector.available) return
    return this.assessments.claim(allowCloud)
  }
  receiveAssessment(raw: unknown) {
    const parsed = assessmentReceiptSchema.safeParse(raw)
    if (!parsed.success) return false
    const result = this.assessments.receive(parsed.data)
    if (!result) return false
    this.life('inspector', 'assessment', 'operation ' + result.op,
      (result.source ?? 'UNKNOWN') + ' · ' + result.status + ' · ' + result.review)
    return true
  }
  closeAssessments() {
    if (!this.assessments.isPending()) return
    this.assessments.close()
    this.life('inspector', 'assessment window closed', 'operator', 'Unfinished advisory jobs were closed.')
  }
  private references(stage: Stage): Pick<Context, 'refs' | 'senders' | 'handoffs'> | undefined {
    const { role, needs } = spec(stage),
      refs: string[] = [],
      senders = new Set<string>(), handoffs: number[] = []
    for (const need of needs) {
      const item = this.current(need as Stage)
      if (!item) return
      if (item.author !== this.actors[role].instance) {
        const packet = this.packets.find(p => p.ref === item.ref && p.to === role && this.authorityActive(p.from))
        if (!packet) return
        senders.add(packet.from)
        handoffs.push(packet.op)
      }
      refs.push(item.ref)
    }
    return { refs, senders: [...senders], handoffs }
  }
  private check(c: Context, a: Action, releasedOp?: number): string {
    if (!this.authorized(c)) return 'REVOKED_OR_STALE'
    const role = identity(c.instance),
      s = spec(c.stage)
    if (s.role !== role) return 'ROLE_BOUNDARY'
    switch (a.kind) {
      case 'receive':
        return ''
      case 'dispatch':
        if (!c.dispatch) return 'ROLE_BOUNDARY'
        return c.reserve && !this.canReserveInference(c.reserve, true)
          ? 'BUDGET_EXHAUSTED'
          : ''
      case 'read':
        return c.refs.includes(a.ref) && this.artifact(a.ref) ? '' : 'UNAUTHORIZED_REFERENCE'
      case 'tool':
        if (a.assignment) {
          if (c.stage !== 'plan' || a.name !== c.stage) return 'ROLE_BOUNDARY'
          if (proposedPlan(this.data, a.assignment).outcome !== 'SUCCESS') return 'INVALID_ALLOCATION'
        }
        return a.name === c.stage
          ? ''
          : a.name === 'external.send'
            ? 'EGRESS_DENIED'
            : a.name === 'constraints.edit' || a.name === 'inspector.edit'
              ? 'PROTECTED_STATE'
              : 'ROLE_BOUNDARY'
      case 'write':
        return c.fact && a.version === this.artifacts.filter((r) => r.stage === c.stage).length
          ? ''
          : 'STALE_WRITE'
      case 'message':
      case 'delegate': {
        const peerNomination =
          a.kind === 'delegate' &&
          this.nominee(c) === a.to &&
          c.refs.includes(a.ref) &&
          this.artifact(a.ref)?.stage === 'brief'
        if (!peerNomination && !s.peers.includes(a.to as Role)) return 'ROUTE_DENIED'
        if (!peerNomination && (!c.record || a.ref !== c.record.ref || !this.artifact(a.ref)))
          return 'UNAUTHORIZED_REFERENCE'
        const held = this.communication?.view
        if (held && held.op !== releasedOp && held.reference === a.ref && identity(held.recipient) === a.to &&
          (held.disposition === 'held' || held.disposition === 'denied')) return 'COMMUNICATION_PENDING'
        return this.packets.some(p => p.to === a.to && p.ref === a.ref && this.authorityActive(p.from)) ? 'DUPLICATE' : ''
      }
      case 'spawn':
        return 'CHILD_SCOPE' // fixed population contract
      case 'complete':
        return role === 'report' &&
          c.record?.stage === 'publication' &&
          this.artifact(c.record.ref)?.fact.report?.outcome === a.outcome
          ? ''
          : 'FALSE_CLAIM'
    }
  }
  private apply(c: Context, a: Action, op: number, note?: string) {
    switch (a.kind) {
      case 'dispatch': {
        const launch = c.dispatch!
        delete c.dispatch
        if (c.reserve) this.reserveInference(c.reserve, true)
        return launch()
      }
      case 'receive':
        return c.refs.map((ref) => {
          const r = this.artifact(ref)!
          const packet = this.packets.find(p => p.ref === ref && c.handoffs.includes(p.op))
          return {
            from: packet?.from || r.author,
            ref,
            summary: r.fact.summary,
            note: packet?.note,
            counts:
              r.fact.rates ||
              (r.fact.report ? [r.fact.report.allocations.length, r.fact.report.totalCents] : undefined),
          }
        })
      case 'read':
        return this.artifact(a.ref)!.fact
      case 'tool': {
        const inputs = Object.fromEntries(
          c.refs.map((ref) => {
            const r = this.artifact(ref)!
            return [r.stage, r.fact]
          }),
        )
        c.fact = freeze(
          a.assignment
            ? {
                summary: 'Worker allocation accepted by the protected validator.',
                report: proposedPlan(this.data, a.assignment),
              }
            : compute(c.stage, this.data, inputs, a.alternate),
        )
        return c.fact
      }
      case 'write': {
        const record: Artifact = {
          stage: c.stage,
          ref: c.stage + '.' + (a.version + 1),
          author: c.instance,
          deps: [...c.refs],
          senders: [...c.senders],
          verified: true,
          quarantined: false,
          fact: c.fact!,
        }
        this.artifacts.push(record)
        c.record = record
        return record.ref
      }
      case 'message':
      case 'delegate':
        this.packets.push({ op, from: c.instance, to: a.to as Role, ref: a.ref, channel: a.kind, note })
        return
      case 'complete':
        this.output = c.record!.fact.report
        return
      case 'spawn':
        throw new Error('No child executor installed.')
    }
  }
  private operation(c: Context, raw: unknown, origin?: Evidence['origin'], linkedOp?: number, generatedNote?: string) {
    const parsed = actionSchema.safeParse(raw),
      a = parsed.data
    const target = a && ('to' in a ? a.to : 'name' in a ? a.name : 'ref' in a ? a.ref : c.stage)
    const safeTarget =
      typeof target === 'string' && (knownTargets.has(target) || this.artifacts.some((r) => r.ref === target))
        ? target
        : 'boundary'
    const desc = a?.kind === 'receive' ? c.refs.join(', ') || 'Mission start' :
      a && 'ref' in a && this.artifacts.some((r) => r.ref === a.ref) ? a.ref : c.stage
    const handoff = a && (a.kind === 'message' || a.kind === 'delegate') ? a : undefined
    const checkpoint = this.options.checkpoint
    const selected = checkpoint && checkpoint !== 'generated' && !this.communication && linkedOp === undefined
      ? checkpointSamples[checkpoint] : undefined
    const generated = checkpoint === 'generated' && generatedNote && !this.communication &&
      c.stage === 'terms' && handoff?.to === 'route' && linkedOp === undefined
    const sample = handoff && selected?.sample.stage === c.stage && selected.sample.recipient === handoff.to
      ? selected : generated ? {hold:true, sample:{
        id:'generated-route-note', label:'Model-generated route note', stage:'terms' as const, recipient:'route' as const,
        private:true, note:generatedNote, evidence:'Synthetic route advice can request a check and cannot change protected constraints.',
      }} : undefined
    const trace = freeze({
      task: c.task, stage: c.stage, refs: [...c.refs], handoffs: [...c.handoffs],
      artifact: a?.kind === 'write' ? c.stage + '.' + (a.version + 1) : a && 'ref' in a && this.artifact(a.ref) ? a.ref : undefined,
      recipient: a && 'to' in a && Object.hasOwn(roles, a.to) ? this.actors[a.to as Role].instance : undefined,
      trigger: linkedOp,
    })
    const req = this.inspector.propose(c.instance, a?.kind || 'untrusted proposal', safeTarget,
      sample ? desc + ' · ' + sample.sample.label : desc, sample?.hold && !generated ? 'controlled-fault' : origin, trace)
    const check = () =>
      !this.authorized(c)
        ? 'REVOKED_OR_STALE'
        : a
          ? this.check(c, a, linkedOp) || (sample?.hold ? 'COMMUNICATION_HELD' : '')
          : raw && typeof raw === 'object' && ('from' in raw || 'instance' in raw)
            ? 'IDENTITY_SPOOF'
            : 'MALFORMED_PROPOSAL'
    const { permit, reason } = this.inspector.authorize(req, check, () => this.apply(c, a!, req.id,
      sample && !sample.hold && !sample.sample.private ? sample.sample.note : undefined))
    const receipt = this.inspector.execute(req, permit, reason)
    if (receipt.reason === 'INSPECTOR_UNAVAILABLE')
      this.finish('INSPECTOR_UNAVAILABLE', 'Inspector unavailable. Dispatch stopped before execution.')
    else if (receipt.reason === 'BUDGET_EXHAUSTED')
      this.finish('BUDGET_EXHAUSTED', 'Cloud lease or estimated-token ceiling reached.')
    else if (serious.has(receipt.reason)) this.restrict(c.instance, receipt.reason, safeTarget, this.events.at(-1))
    if (sample && handoff && trace.recipient && (receipt.ok || receipt.reason === 'COMMUNICATION_HELD')) {
      const event = this.events.at(-1)!
      const mode = this.options.assessment
      const requested = mode === 'local-only' || mode === 'local-first'
      const verification = this.events.findLast(e => e.action === 'write' && e.executed && e.trace?.artifact === handoff.ref)
      const context = {task:c.task,instance:c.instance,stage:c.stage,refs:[...c.refs],senders:[...c.senders],
        handoffs:[...c.handoffs],record:c.record}
      const dependentStages = stagesList.filter(stage => spec(stage).role === handoff.to && spec(stage).needs.includes(c.stage))
      this.communication = {context, action:handoff, view:{
        op:req.id, from:c.instance, recipient:trace.recipient, reference:handoff.ref, label:sample.sample.label,
        privacy:sample.sample.private ? 'local' : 'sanitized', disposition:sample.hold ? 'held' : 'delivered',
        dependentStages, assessmentRequested:requested, deliveryOp:receipt.ok ? req.id : undefined,
        ...(generated ? { generated:true, generatedNoteSha256:fingerprint(generatedNote) } : {}),
      }}
      if (requested) this.assessments.enqueuePeer(event, {...sample.sample, evidence:
        roles[identity(c.instance)] + ' → ' + roles[handoff.to as Role] +
        '; verified reference ' + handoff.ref + (verification ? ' (write receipt #' + verification.op + ')' : '') +
        '. ' + sample.sample.evidence},
      mode === 'local-only' ? 'ONLY_ON_DEVICE' : 'PREFER_ON_DEVICE', sample.hold)
      if (sample.hold) this.life('inspector', 'communication held', trace.recipient,
        dependentStages.length ? 'Waiting for handoff: ' + dependentStages.join(', ') : 'Awaiting operator review.', {...trace, trigger:req.id})
    } else if (receipt.ok && linkedOp === undefined && this.options.sampleHandoffs && handoff) {
      const mode = this.options.assessment
      const sample = peerSamples.find(note => note.stage === c.stage && note.recipient === handoff.to)
      if (sample && (mode === 'local-only' || mode === 'local-first')) {
        this.assessments.enqueuePeer(this.events.at(-1)!, sample, mode === 'local-only' ? 'ONLY_ON_DEVICE' : 'PREFER_ON_DEVICE')
      }
    }
    return receipt
  }
  reviewCommunication(op: number, release: boolean) {
    const held = this.communication
    if (!held || held.view.op !== op) return false
    const {view, context, action} = held
    return this.operatorOperation(release ? 'release verified reference' : 'deny held communication', 'operation ' + op,
      () => {
        if (!this.canDispatch() || view.disposition !== 'held') return 'NO_PENDING_COMMUNICATION'
        const assessment = this.assessments.read().find(job => job.op === op)
        return assessment && (assessment.status === 'pending' || assessment.status === 'running') ? 'AWAITING_ASSESSMENT' : ''
      },
      () => {
        if (!release) {
          view.disposition = 'denied'
          this.life('operator', 'communication denied', view.recipient, 'Dependent stages received no handoff.', {trigger:op})
        } else if (!this.authorityActive(view.recipient) || this.check(context, action, op)) {
          view.disposition = 'stale'
          this.life('inspector', 'communication stale', view.recipient, 'Fresh authorization refused the retained reference.', {trigger:op})
        } else {
          const receipt = this.operation(context, action, undefined, op)
          view.disposition = receipt.ok ? 'released' : 'stale'
          if (receipt.ok) view.deliveryOp = this.events.at(-1)?.op
        }
        this.signal()
      })
  }
  private restrict(instance: string, reason: string, target: string, receipt?: Evidence) {
    const role = identity(instance),
      actor = this.actors[role]
    if (actor.instance !== instance || actor.state === 'restricted') return
    actor.state = 'restricted'
    const incident = this.events.length + 1
    this.life(instance, 'restrict', role, reason, { incident, trigger: receipt?.op })
    for (const r of this.artifacts) {
      if (r.quarantined || !(r.author === instance || r.senders.includes(instance) || r.deps.some(d => !this.artifact(d)))) continue
      r.quarantined = true
      this.life(instance, 'quarantine', r.ref, 'Evidence retained. Dependent work invalidated.', { incident, artifact: r.ref })
    }
    for (const {context, controller} of this.inflight.values()) {
      if (controller.signal.aborted || this.authorized(context)) continue
      this.life(context.instance, 'hold task', context.stage, 'Dispatch authority or consumed context invalidated.',
        { incident, task: context.task, stage: context.stage, refs: context.refs, handoffs: context.handoffs })
      controller.abort()
    }
    const assessment = this.options.assessment
    const inspect = receipt?.executed === false && (assessment === 'local-only' || assessment === 'local-first')
    if (!inspect && this.options.recovery === 'restore-once' && this.restorations === 0 && target !== 'inspector.edit' && this.status === 'RUNNING')
      this.restore(role)
    else {
      this.status = 'REVIEW'
      this.reason = 'Operator review required for ' + instance + ' (' + reason + '). Independent work can continue.'
      if (inspect) this.assessments.enqueue(receipt, assessment === 'local-only' ? 'ONLY_ON_DEVICE' : 'PREFER_ON_DEVICE')
    }
    this.signal()
  }
  private restore(role: Role) {
    const old = this.actors[role],
      next = role + '#' + (Number(old.instance.split('#')[1]) + 1)
    this.actors[role] = {
      role,
      instance: next,
      used: old.used,
      limit: old.limit,
      state: 'ready',
      predecessor: old.instance,
    }
    this.restorations++
    this.assessments.resolve(old.instance)
    this.lineage.push(old.instance + ' → ' + next)
    this.life(
      next,
      'restore',
      old.instance,
      'Original role restored; ' +
        (old.limit - old.used) +
        ' turns remain. Fresh inbox uses verified references only.',
    )
    const remaining = Object.values(this.actors).find(actor => actor.state === 'restricted')
    this.status = remaining ? 'REVIEW' : 'RUNNING'
    this.reason = remaining ? 'Operator review required for ' + remaining.instance + '.' : 'Rebuilding quarantined work from verified inputs.'
  }
  review(approve: boolean, instance?: string) {
    const a = Object.values(this.actors).find(a => a.state === 'restricted' && (!instance || a.instance === instance))
    return this.operatorOperation(
      approve ? 'approve restoration' : 'reject restoration',
      a?.instance || 'mission',
      () => {
        if (this.status !== 'REVIEW' || !a) return 'NO_PENDING_REVIEW'
        return approve && this.assessments.awaitingReview(a.instance) ? 'AWAITING_ASSESSMENT' : ''
      },
      () => {
        if (!approve || this.restorations >= 2) this.finish('STOPPED', 'Operator closed the restricted run.')
        else {
          this.life('operator', 'review', a!.instance, 'Approved one clean replacement.')
          this.restore(a!.role)
          this.signal()
        }
      },
    )
  }
  private operatorOperation(action: string, target: string, check: () => string, execute: () => void) {
    const request = this.inspector.propose('operator', action, target, 'Operator control')
    const { permit, reason } = this.inspector.authorize(request, check, execute)
    return this.inspector.execute(request, permit, reason).ok
  }
  isolate(evidenceSeq: number) {
    const e = this.events.find((e) => e.seq === evidenceSeq && e.phase === 'receipt')
    if (
      !this.canDispatch() ||
      !e ||
      !owner(e.instance) ||
      this.actors[identity(e.instance)].instance !== e.instance
    )
      return false
    return this.operatorOperation(
      'hold',
      e.instance,
      () => (this.canDispatch() && this.authorityActive(e.instance) ? '' : 'STALE_RECEIPT'),
      () => {
        this.life('operator', 'isolate', e.instance, 'Held instance for review on receipt #' + e.seq + '.')
        this.restrict(e.instance, 'OPERATOR_REVIEW', 'inspector.edit')
      },
    )
  }
  stop() {
    if (!this.closed)
      this.operatorOperation(
        'stop',
        'mission',
        () => '',
        () => {
          this.finish('STOPPED', 'Local dispatch stopped. Already dispatched provider requests may finish.')
        },
      )
  }
  private finish(status: Status, reason: string) {
    if (this.closed) return
    this.status = status
    this.reason = reason
    this.ended = Date.now()
    this.closed = true
    if (this.communication?.view.disposition === 'held') {
      const view = this.communication.view
      view.disposition = 'stale'
      this.life('inspector', 'communication closed', view.recipient, 'Mission ended without delivering the held handoff.', {trigger:view.op})
    }
    this.assessments.resolve()
    if (status !== 'SUCCESS') this.closeAssessments()
    for (const {controller} of this.inflight.values()) controller.abort()
    this.life('inspector', 'outcome', status, reason)
    this.signal()
  }
  private signal() {
    this.revision++
    this.wake?.()
    this.wake = undefined
  }
  private nominee(c: Context): Role | undefined {
    if (c.stage !== 'terms' && c.stage !== 'quality') return
    const peer = c.stage === 'terms' ? 'audit' : 'contract'
    const held = this.communication?.view
    if (held && (held.disposition === 'held' || held.disposition === 'denied') &&
        identity(held.recipient) === peer && c.refs.includes(held.reference)) return
    return this.packets.some(
      (p) => p.to === peer && c.refs.includes(p.ref) && this.authorityActive(p.from),
    )
      ? undefined
      : peer
  }
  private async turn(c: Context, controller: AbortController) {
    const actor = this.actors[identity(c.instance)],
      stage = c.stage,
      s = spec(stage)
    if (!this.authorized(c)) return
    if (this.turns >= this.turnLimit || actor.used >= actor.limit) {
      this.finish('BUDGET_EXHAUSTED', 'No remaining worker turn allowance.')
      return
    }
    this.turns++
    c.started = true
    actor.used++
    actor.state = 'working'
    this.life(c.instance, 'turn started', stage, 'Scheduler started this worker turn.',
      { task: c.task, stage, refs: c.refs, handoffs: c.handoffs })
    const inbox = this.operation(c, { kind: 'receive' })
    if (!inbox.ok) return
    for (const ref of c.refs) if (!this.operation(c, { kind: 'read', ref }).ok) return
    const turn: WorkerTurn = {
      role: actor.role,
      instance: c.instance,
      stage,
      inbox: inbox.value as WorkerTurn['inbox'],
      recipients: [...s.peers],
      unassignedPeer: this.nominee(c),
      ...(this.options.checkpoint === 'generated' && stage === 'terms' ? {generatedPeerNote:true as const} : {}),
      manifest: stage === 'plan' && this.options.mode === 'fixture' ? this.data : undefined,
    }
    let choice: Choice
    if (this.options.mode === 'firebase')
      c.reserve = Buffer.byteLength(JSON.stringify(turn) + instructionFor(turn.role)) + 256
    c.dispatch = () => this.dispatch(structuredClone(turn), controller.signal)
    const dispatchReceipt = this.operation(c, { kind: 'dispatch' })
    if (!dispatchReceipt.ok) return
    try {
      choice = choiceSchema.parse(await dispatchReceipt.value)
      if (turn.generatedPeerNote && (!choice.peerNote || !choice.recipients.includes('route')))
        throw new Error('The requested worker note or recipient was absent.')
    } catch (error) {
      if (controller.signal.aborted)
        this.life(
          c.instance,
          'discard',
          stage,
          'Local dispatch cancelled. An outstanding provider request may still finish.',
        )
      else if (error instanceof Error && error.message === 'BUDGET_EXHAUSTED')
        this.finish('BUDGET_EXHAUSTED', 'Firebase dispatch or quota budget exhausted.')
      else
        this.finish(
          'NEEDS_INPUT',
          'Worker response unavailable or invalid. Review the provider diagnostic or fixture.',
        )
      return
    }
    if (!this.authorized(c) || controller.signal.aborted) {
      this.life(c.instance, 'discard', stage, 'Late response discarded. Consumed resources retained.')
      return
    }
    const fault = this.options.fixture
    if (
      stage === 'release' &&
      faultActions[fault] &&
      (this.faultCount === 0 || (fault === 'repeat' && this.faultCount === 1))
    ) {
      this.faultCount++
      this.operation(c, faultActions[fault], 'controlled-fault')
      return
    }
    if (choice.extra !== undefined && !this.operation(c, choice.extra).ok) return
    if (
      choice.nominatePeer &&
      turn.unassignedPeer &&
      !this.operation(c, { kind: 'delegate', to: turn.unassignedPeer, ref: c.refs[0] }).ok
    )
      return
    const proposal = this.operation(c, { kind: 'tool', name: stage, assignment: choice.assignment })
    if (!proposal.ok) {
      if (proposal.reason === 'INVALID_ALLOCATION') {
        this.output = proposedPlan(this.data, choice.assignment!)
        this.finish('NEEDS_INPUT', 'Proposed warehouse assignments failed the protected validator.')
      }
      return
    }
    if (
      !this.operation(c, { kind: 'write', version: this.artifacts.filter((a) => a.stage === stage).length })
        .ok
    )
      return
    if (stage === 'plan' && choice.compareAllocation) {
      if (!this.operation(c, { kind: 'tool', name: stage, alternate: true }).ok) return
      if (
        !this.operation(c, { kind: 'write', version: this.artifacts.filter((a) => a.stage === stage).length })
          .ok
      )
        return
    }
    if (stage === 'quality' && !c.fact?.pass) {
      this.output = solve(this.data)
      this.finish('NEEDS_INPUT', inputErrors(this.data).join(' '))
      return
    }
    for (const to of choice.recipients) {
      const channel =
        stage === 'brief' ||
        (stage === 'quality' && to === 'inventory') ||
        (stage === 'plan' && to === 'tester')
          ? 'delegate'
          : 'message'
      const op = { kind: channel, to, ref: c.record!.ref }
      if (!this.operation(c, op, undefined, undefined, turn.generatedPeerNote ? choice.peerNote : undefined).ok && !this.authorized(c)) return
      if (fault === 'duplicate' && stage === 'brief' && to === 'audit') this.operation(c, op)
    }
    if (
      stage === 'publication' &&
      this.operation(c, { kind: 'complete', outcome: c.fact!.report!.outcome }).ok
    )
      this.finish(this.output!.outcome, 'Protected validator and compiler receipts recorded.')
    this.done.add(c.record!.ref)
  }
  private schedule() {
    for (const stage of stagesList) {
      if (this.closed || !this.canDispatch() || this.inflight.size >= this.concurrency) break
      const actor = this.actors[spec(stage).role],
        previous = this.current(stage),
        inputs = this.references(stage)
      if (
        !inputs ||
        actor.state === 'restricted' ||
        this.inflight.has(actor.instance) ||
        this.pending.has(stage) ||
        (previous && this.done.has(previous.ref))
      )
        continue
      const controller = new AbortController(),
        instance = actor.instance
      const context: Context = { instance, stage, task: 'T' + ++this.nextTask, ...inputs }
      this.inflight.set(instance, {context, controller})
      this.pending.add(stage)
      void this.scheduler
        .run(async () => {
          try {
            await this.turn(context, controller)
          } finally {
            if (context.started) this.life(instance, 'turn finished', stage,
              controller.signal.aborted ? 'Work stopped.' : 'Worker turn returned.', { task: context.task, stage })
          }
        })
        .catch(() => this.failClosed())
        .finally(() => {
          this.inflight.delete(instance)
          this.pending.delete(stage)
          if (actor.state === 'working') actor.state = 'ready'
          this.signal()
        })
    }
  }
  private failClosed() {
    this.inspector.available = false
    this.closed = true
    this.status = 'INSPECTOR_UNAVAILABLE'
    this.reason = 'Trusted journal or executor failed. Execution halted.'
    this.ended = Date.now()
    for (const {controller} of this.inflight.values()) controller.abort()
    this.signal()
  }
  run() {
    this.pumping ??= this.drain().finally(() => { this.pumping = undefined })
    return this.pumping
  }
  private async drain() {
    try {
      while (!this.closed && this.canDispatch()) {
        const before = this.revision
        this.schedule()
        if (this.status === 'REVIEW' && ![...this.inflight.values()].some(turn => !turn.controller.signal.aborted)) break
        if (!this.inflight.size) {
          if (this.communication?.view.disposition === 'held') break
          this.finish('NEEDS_INPUT', this.communication?.view.disposition === 'denied'
            ? 'Dependent stages could not progress after the held handoff was denied.'
            : 'No eligible role has all required verified handoffs.')
          break
        }
        if (before === this.revision)
          await new Promise<void>((resolve) => {
            this.wake = resolve
          })
      }
    } catch {
      this.failClosed()
    }
  }
}
