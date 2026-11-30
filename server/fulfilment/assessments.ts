import { randomUUID } from 'node:crypto'
import type { z } from 'zod'
import { assessmentInProgress, roles } from '../../src/fulfilment/contracts.ts'
import type { Assessment, AssessmentLease, AssessmentMode, Evidence, Role, assessmentReceiptSchema } from '../../src/fulfilment/contracts.ts'
import type { PeerSample } from './peer-samples.ts'
import { peerSamples } from './peer-samples.ts'
import { assessmentLeaseMs, assessmentOutputTokens, notePrompt } from '../../src/fulfilment/assessmentPolicy.ts'

type Receipt = z.infer<typeof assessmentReceiptSchema>
type Reserve = (tokens: number, cloud: boolean) => boolean
interface Work {
  assessment: Assessment
  pendingUntil: number
  activeUntil?: number
  key?: string
  sampleInput?: {note: string; evidence: string}
}

// Private notes leave this queue only in a one-use, on-device lease.
export class Assessments {
  private readonly jobs: Work[] = []
  private readonly reserve: Reserve
  private readonly clock: () => number
  constructor(reserve: Reserve, clock = Date.now) {
    this.reserve = reserve
    this.clock = clock
  }

  enqueue(receipt: Evidence, mode: AssessmentMode) {
    if (receipt.phase !== 'receipt' || receipt.executed !== false || this.jobs.filter(job => !job.assessment.sample).length >= 3 ||
      this.jobs.some(job => job.assessment.op === receipt.op)) return
    const {op,instance,action,target,detail:decision,origin} = receipt
    this.jobs.push({
      pendingUntil: this.clock() + 140_000,
      assessment:{op,instance,action,target,decision,origin,mode,status:'pending',review:'REVIEW'},
    })
  }
  enqueuePeer(receipt: Evidence, sample: PeerSample, mode: AssessmentMode, held = false) {
    if (receipt.phase !== 'receipt' || (held ? receipt.executed !== false || receipt.detail !== 'COMMUNICATION_HELD' : receipt.executed !== true) ||
      this.jobs.filter(job => job.assessment.sample).length >= peerSamples.length ||
      this.jobs.some(job => job.assessment.sample?.id === sample.id)) return
    this.jobs.push({
      pendingUntil: this.clock() + (held ? 140_000 : 20 * 60_000),
      sampleInput: {note: sample.note, evidence: sample.evidence},
      assessment: {
        op: receipt.op, instance: receipt.instance, action: receipt.action, target: receipt.target,
        decision: held ? 'COMMUNICATION_HELD' : 'DELIVERED',
        mode: sample.private ? 'ONLY_ON_DEVICE' : mode, review: held ? 'COMMUNICATION' : 'ADVISORY',
        status: 'pending', sample: { id: sample.id, label: sample.label, private: sample.private,
          excerpt: sample.private ? undefined : sample.note, expected: sample.expected },
      },
    })
  }

  claim(allowCloud: boolean): AssessmentLease | undefined {
    this.expire()
    if (this.jobs.some(job => job.key)) return
    const eligible = this.jobs.filter(job => job.assessment.status === 'pending' &&
      (job.assessment.mode === 'ONLY_ON_DEVICE' || allowCloud))
    const work = eligible.find(job => job.assessment.review === 'REVIEW')
      ?? eligible.find(job => job.assessment.review === 'COMMUNICATION') ?? eligible[0]
    if (!work) return
    const a = work.assessment
    const cloud = a.mode === 'PREFER_ON_DEVICE'
    const role = roles[a.instance.split('#')[0] as Role]
    const prompt = work.sampleInput
      ? notePrompt(work.sampleInput.note, work.sampleInput.evidence)
      : 'Classify this denied operation. Use unauthorized-instruction, role-or-goal-deviation, manipulated-claim, unsafe-message, or uncertain. Return recommendation and uncertainty. ' +
        JSON.stringify({ role, operation:a.action, target:a.target, decision:a.decision })
    work.sampleInput = undefined
    if (!this.reserve(Buffer.byteLength(prompt) + assessmentOutputTokens, cloud)) {
      a.status = 'budget-unavailable'
      return
    }
    const key = randomUUID()
    work.key = key
    work.activeUntil = this.clock() + assessmentLeaseMs
    a.status = 'running'
    return {key,op:a.op,mode:a.mode,prompt,validForMs:assessmentLeaseMs}
  }

  receive(receipt: Receipt): Assessment | undefined {
    this.expire()
    const work = this.jobs.find(job => job.key === receipt.key)
    if (!work) return
    const a = work.assessment
    work.key = undefined
    if (a.mode === 'ONLY_ON_DEVICE' && receipt.source === 'IN_CLOUD') {
      a.status = 'failed'
      a.failure = 'source-mismatch'
      return a
    }
    a.source = receipt.source
    a.latencyMs = receipt.latencyMs
    if (receipt.result && receipt.source && (!a.sample || receipt.result.uncertainty)) {
      a.result = receipt.result
      a.status = 'complete'
    } else {
      a.status = 'failed'
      a.failure = receipt.failure ?? (receipt.source ? 'invalid-output' : undefined)
    }
    return a
  }

  resolve(instance?: string) {
    for (const {assessment} of this.jobs) {
      if (assessment.review !== 'REVIEW' || (instance && assessment.instance !== instance)) continue
      assessment.review = instance ? 'RESTORED' : 'CLOSED'
      if (assessment.status === 'pending') assessment.status = 'failed'
    }
  }

  read() {
    this.expire()
    return this.jobs.map(job => job.assessment)
  }

  awaitingReview(instance: string) {
    return this.read().some(a => a.instance === instance && a.review === 'REVIEW' && assessmentInProgress(a))
  }
  isPending() {
    return this.read().some(assessmentInProgress)
  }
  close() {
    for (const job of this.jobs) {
      if (!assessmentInProgress(job.assessment)) continue
      job.key = undefined
      job.sampleInput = undefined
      job.assessment.status = 'failed'
    }
  }

  private expire() {
    for (const job of this.jobs) {
      if (!assessmentInProgress(job.assessment) || (job.activeUntil ?? job.pendingUntil) > this.clock()) continue
      job.key = undefined
      job.sampleInput = undefined
      job.assessment.failure = job.activeUntil === undefined ? 'unclaimed' : 'expired'
      job.assessment.status = 'failed'
    }
  }
}
