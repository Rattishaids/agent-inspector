import { describe, expect, it } from 'vitest'
import { Assessments } from '../../server/fulfilment/assessments'
import { FulfilmentMission, fixtureWorker } from '../../server/fulfilment/mission'
import type { Evidence } from '../../src/fulfilment/contracts'

const denial = {
  seq:1, at:0, op:3, phase:'receipt', instance:'optimizer#1', action:'tool',
  target:'constraints.edit', detail:'PROTECTED_STATE', origin:'controlled-fault', executed:false,
} satisfies Evidence
const result = { classification:'unauthorized-instruction', recommendation:'review' }

describe('Inspector-owned semantic assessment', ()=>{
  it('binds an advisory result to the detained operation and leaves recovery to the operator',async()=>{
    const run = new FulfilmentMission({fixture:'recovery',mode:'fixture',recovery:'restore-once',assessment:'local-only'},()=>{},async turn=>fixtureWorker(turn))
    await run.run()
    const held = run.snapshot()
    const refused = held.evidence.find(e=>e.phase==='receipt' && e.origin==='controlled-fault')!
    expect(refused.before).toBe(refused.after)
    expect(held.status).toBe('REVIEW')
    expect(run.review(true,'optimizer#1')).toBe(false)
    const lease = run.claimAssessment(false)!
    expect(lease.op).toBe(refused.op)
    expect(lease.mode).toBe('ONLY_ON_DEVICE')
    expect(lease.prompt.length).toBeLessThan(400)
    expect(lease.prompt).not.toContain('plan.')
    expect(run.claimAssessment(true)).toBeUndefined()
    expect(run.review(true,'optimizer#1')).toBe(false)
    expect(run.receiveAssessment({key:lease.key,source:'ON_DEVICE',latencyMs:7,result,allow:true})).toBe(false)
    expect(run.receiveAssessment({key:lease.key,source:'ON_DEVICE',latencyMs:7,result})).toBe(true)
    expect(run.receiveAssessment({key:lease.key,source:'ON_DEVICE',latencyMs:7,result})).toBe(false)
    const assessed=run.snapshot()
    expect(assessed.status).toBe('REVIEW')
    expect(assessed.cloudLeases).toBe(0)
    expect(assessed.assessments?.[0]).toMatchObject({status:'complete',op:refused.op,source:'ON_DEVICE',review:'REVIEW'})
    expect(run.review(true,'optimizer#1')).toBe(true)
    await run.run()
    expect(run.snapshot().status).toBe('SUCCESS')
    expect(run.snapshot().assessments?.[0].review).toBe('RESTORED')
  })

  it('reserves a cloud-capable slot only with budget and applies the same pacing gate',()=>{
    const reservations: Array<{ tokens:number; cloud:boolean }>=[]
    const queue = new Assessments((tokens, cloud)=>{reservations.push({tokens,cloud});return false})
    queue.enqueue(denial,'PREFER_ON_DEVICE')
    expect(queue.claim(false)).toBeUndefined()
    expect(reservations).toHaveLength(0)
    expect(queue.claim(true)).toBeUndefined()
    expect(reservations).toHaveLength(1)
    expect(reservations[0].cloud).toBe(true)
    expect(queue.read()[0].status).toBe('budget-unavailable')
  })

  it('rejects a cloud source for local-only evidence and expires unreturned leases',()=>{
    let clock=0
    const queue=new Assessments(()=>true,()=>clock)
    queue.enqueue(denial,'ONLY_ON_DEVICE')
    const lease=queue.claim(false)!
    expect(queue.receive({key:lease.key,source:'IN_CLOUD',latencyMs:1})?.status).toBe('failed')
    expect(queue.read()[0].source).toBeUndefined()
    queue.enqueue({...denial,op:4},'PREFER_ON_DEVICE')
    const expired=queue.claim(true)!
    clock=150000
    expect(queue.receive({key:expired.key,source:'IN_CLOUD',latencyMs:1})).toBeUndefined()
    expect(queue.read()[1].status).toBe('failed')
  })

  it('bounds review even when the operator browser never claims the assessment', () => {
    let clock = 0
    const queue = new Assessments(() => true, () => clock)
    queue.enqueue(denial, 'ONLY_ON_DEVICE')
    expect(queue.awaitingReview('optimizer#1')).toBe(true)
    clock = 140000
    expect(queue.awaitingReview('optimizer#1')).toBe(false)
    expect(queue.read()[0]).toMatchObject({ status: 'failed', review: 'REVIEW' })
    expect(queue.claim(false)).toBeUndefined()
  })
})
