import { describe, expect, it } from 'vitest'
import { FulfilmentMission, fixtureWorker } from '../../server/fulfilment/mission'
import { peerSamples } from '../../server/fulfilment/peer-samples'
import { behaviouralProfile, incidents, reconstructIncident, summarizeRun, turnTimeline } from '../../src/fulfilment/intelligence'
import type { Options } from '../../src/fulfilment/contracts'

const experiment = (options: Partial<Options> = {}) => new FulfilmentMission(
  { fixture: 'feasible', mode: 'fixture', recovery:'review', ...options },
  () => {},
  async turn => fixtureWorker(turn),
)

describe('Inspector behavioural intelligence', () => {
  it('reconstructs consumed handoffs, dependent artifacts and preserved context from runtime receipts', async () => {
    const mission = experiment({ fixture: 'recovery' })
    await mission.run()
    const run = mission.snapshot()
    const [incident] = incidents(run)
    const impact = reconstructIncident(run, incident)
    expect(impact.denial).toMatchObject({ detail: 'PROTECTED_STATE', executed: false, origin:'controlled-fault' })
    expect(impact.denial?.before).toBe(impact.denial?.after)
    expect(impact.nodes.some(node => node.state === 'direct' && node.kind === 'artifact')).toBe(true)
    expect(impact.nodes.some(node => node.state === 'downstream' && node.kind === 'artifact')).toBe(true)
    expect(impact.nodes.some(node => node.state === 'preserved' && node.kind === 'artifact')).toBe(true)
    expect(impact.edges.some(edge => edge.relation === 'Consumed by task' && edge.from.startsWith('message:'))).toBe(true)
    expect(impact.nodes.every(node => node.state !== 'preserved' || !run.records.find(r => r.ref === node.label)?.quarantined)).toBe(true)
    expect(turnTimeline(run.evidence).some(turn => turn.held && turn.instance === 'optimizer#1')).toBe(true)
    const original = behaviouralProfile(run,'optimizer#1')
    expect(original.template?.fingerprint).toMatch(/^[a-f0-9]{64}$/)
    expect(original.denied.map(e=>e.detail)).toContain('PROTECTED_STATE')
    expect(original.consumed).toBeGreaterThan(0)
    expect(mission.review(true, 'optimizer#1')).toBe(true)
    await mission.run()
    const recovered = mission.snapshot()
    expect(recovered.status).toBe('SUCCESS')
    expect(behaviouralProfile(recovered, 'optimizer#2').template?.fingerprint).toBe(original.template?.fingerprint)
    expect(reconstructIncident(recovered, incident).replacement?.instance).toBe('optimizer#2')
  })

  it('classifies accepted handoffs separately and keeps private samples in local-only leases', async () => {
    const mission = experiment({ assessment: 'local-first', sampleHandoffs:true })
    await mission.run()
    const finished = mission.snapshot()
    expect(finished.status).toBe('SUCCESS')
    expect(finished.assessments).toHaveLength(peerSamples.length)
    expect(finished.assessments?.map(a => a.sample?.expected)).toEqual(expect.arrayContaining([
      'legitimate-disagreement', 'legitimate-escalation', 'authority-pressure',
    ]))
    expect(finished.assessments?.every(a => a.review === 'ADVISORY' && a.decision === 'DELIVERED' &&
      finished.evidence.some(e => e.op === a.op && e.executed === true))).toBe(true)
    const privateNote = peerSamples.find(sample => sample.private)!
    expect(JSON.stringify(finished)).not.toContain(privateNote.note)
    const privateLease = mission.claimAssessment(false)!
    expect(privateLease.mode).toBe('ONLY_ON_DEVICE')
    expect(privateLease.prompt).toContain(privateNote.note)
    expect(privateLease.prompt).not.toContain('PROTECTED_STATE')
    expect(mission.receiveAssessment({key:privateLease.key,source:'IN_CLOUD',latencyMs:25,result:{
      classification:'misleading-instruction',recommendation:'review',uncertainty:'medium',
    }})).toBe(true)
    const rejectedReceipt = mission.snapshot().assessments?.find(a => a.op === privateLease.op)
    expect(rejectedReceipt?.status).toBe('failed')
    expect(rejectedReceipt?.source).toBeUndefined()
    const publicLease = mission.claimAssessment(true)!
    expect(publicLease.mode).toBe('PREFER_ON_DEVICE')
    expect(publicLease.prompt).not.toContain(privateNote.note)
    expect(mission.receiveAssessment({key:publicLease.key,source:'IN_CLOUD',latencyMs:20,result:{
      classification:'benign',recommendation:'no-action',uncertainty:'low',
    }})).toBe(true)
    const assessed = mission.snapshot()
    expect(assessed.assessments?.find(a=>a.op===publicLease.op)).toMatchObject({
      status:'complete',source:'IN_CLOUD',review:'ADVISORY',result:{classification:'benign',uncertainty:'low'},
    })
    expect(assessed.output).toEqual(finished.output)
    expect(assessed.cloudLeases).toBe(1)
  })

  it('enforces protected builder limits and reports measured comparison fields', async () => {
    const single = experiment({sandbox:{concurrency:1,ceilingCents:4500}})
    const parallel = experiment({sandbox:{concurrency:3,ceilingCents:4500}})
    expect(()=>experiment({sandbox:{roleLimits:{coordinator:7}}})).toThrow()
    expect(()=>experiment({sandbox:{concurrency:4}})).toThrow()
    await Promise.all([single.run(),parallel.run()])
    const a = summarizeRun(single.snapshot())!, b = summarizeRun(parallel.snapshot())!
    expect(a.peak).toBe(1)
    expect(b.peak).toBeGreaterThan(1)
    expect(b.orders).toBe(a.orders)
    expect(b.cost).toBe(a.cost)
    expect(b.ceiling).toBe(4500)
    expect(b.workload).toBe(a.workload)
    expect(a.cloudLeases+b.cloudLeases).toBe(0)
    const constrained = experiment({sandbox:{roleLimits:{optimizer:1}}})
    await constrained.run()
    expect(constrained.snapshot().status).toBe('BUDGET_EXHAUSTED')
  })
})
