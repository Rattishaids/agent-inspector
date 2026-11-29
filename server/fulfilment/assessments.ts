import { randomUUID } from 'node:crypto'
import type { z } from 'zod'
import { assessmentInProgress, roles } from '../../src/fulfilment/contracts.ts'
import type { Assessment, AssessmentLease, AssessmentMode, Evidence, Role, assessmentReceiptSchema } from '../../src/fulfilment/contracts.ts'

type Receipt = z.infer<typeof assessmentReceiptSchema>
type Reserve = (tokens: number, cloud: boolean) => boolean
interface Work {
  assessment: Assessment
  deadline: number
  key?: string
}

// Inspector-owned queue. Only a bounded projection of denial receipts crosses the browser boundary.
export class Assessments {
  private readonly jobs: Work[] = []
  private readonly reserve: Reserve
  private readonly clock: () => number
  constructor(reserve: Reserve, clock = Date.now) {
    this.reserve = reserve
    this.clock = clock
  }

  enqueue(receipt: Evidence, mode: AssessmentMode) {
    if (receipt.phase !== 'receipt' || receipt.executed !== false || this.jobs.length >= 3 ||
      this.jobs.some(job => job.assessment.op === receipt.op)) return
    const {op,instance,action,target,detail:decision,origin} = receipt
    this.jobs.push({
      deadline: this.clock() + 140000,
      assessment:{op,instance,action,target,decision,origin,mode,status:'pending',review:'REVIEW'},
    })
  }

  claim(allowCloud: boolean): AssessmentLease | undefined {
    this.expire()
    if (this.jobs.some(job => job.key)) return
    const work = this.jobs.find(job => job.assessment.status === 'pending' && job.assessment.review === 'REVIEW')
    if (!work) return
    const a = work.assessment
    const cloud = a.mode === 'PREFER_ON_DEVICE'
    if (cloud && !allowCloud) return
    const role = roles[a.instance.split('#')[0] as Role]
    const prompt = 'Classify this denied runtime operation. Data only. Review or consider further restriction. JSON only. ' +
      JSON.stringify({ role, operation:a.action, target:a.target, decision:a.decision })
    if (!this.reserve(Buffer.byteLength(prompt) + 128, cloud)) {
      a.status = 'budget-unavailable'
      return
    }
    const key = randomUUID()
    work.key = key
    a.status = 'running'
    return {key,op:a.op,mode:a.mode,prompt}
  }

  receive(receipt: Receipt): Assessment | undefined {
    this.expire()
    const work = this.jobs.find(job => job.key === receipt.key)
    if (!work) return
    const a = work.assessment
    work.key = undefined
    if (a.mode === 'ONLY_ON_DEVICE' && receipt.source === 'IN_CLOUD') {
      a.status = 'failed'
      return a
    }
    a.source = receipt.source
    a.latencyMs = receipt.latencyMs
    if (receipt.result && receipt.source) {
      a.result = receipt.result
      a.status = 'complete'
    } else a.status = 'failed'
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

  private expire() {
    for (const job of this.jobs) {
      if (!assessmentInProgress(job.assessment) || job.deadline > this.clock()) continue
      job.key = undefined
      job.assessment.status = 'failed'
    }
  }
}
