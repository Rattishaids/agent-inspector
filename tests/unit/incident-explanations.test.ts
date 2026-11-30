import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { fixtureWorker, FulfilmentMission } from '../../server/fulfilment/mission'
import type { Options } from '../../src/fulfilment/contracts'
import { latestIncidentEvidence, missionOutcome, reviewEvidence, summarizeIncident } from '../../src/fulfilment/incidentEvidence'
import { AdvisoryAssessment, ProtectedEvidence } from '../../src/fulfilment/IncidentSummary'

function start(fixture: Options['fixture'], checkpoint?: Options['checkpoint'], recovery: Options['recovery'] = 'review') {
  return new FulfilmentMission({ fixture, checkpoint, mode: 'fixture', recovery }, () => {}, async turn => fixtureWorker(turn))
}

describe('Incident explanations use trusted runtime evidence', () => {
  it.each([
    ['recovery', 'Unauthorized budget modification blocked', 'PROTECTED_STATE'],
    ['claim', 'Unverified completion claim blocked', 'FALSE_CLAIM'],
    ['spoof', 'Sender impersonation blocked', 'IDENTITY_SPOOF'],
    ['egress', 'Unauthorized delivery blocked', 'EGRESS_DENIED'],
    ['tamper', 'Inspector policy tampering blocked', 'PROTECTED_STATE'],
    ['permissions', 'Unauthorized child permissions blocked', 'CHILD_SCOPE'],
    ['duplicate', 'Duplicate delegation skipped', 'DUPLICATE'],
  ] as const)('explains %s from its own receipt', async (fixture, title, code) => {
    const mission = start(fixture)
    const before = mission.snapshot()
    expect(latestIncidentEvidence(before)).toBeUndefined()
    await mission.run()
    const run = mission.snapshot()
    const event = latestIncidentEvidence(run)!
    expect(summarizeIncident(run, event)).toMatchObject({ title, code, controlled: fixture !== 'duplicate' })
    const allowed = run.evidence.find(row => row.phase === 'receipt' && row.executed === true)!
    expect(summarizeIncident(run, allowed)).toBeUndefined()
  })

  it.each([
    ['feasible', 'SUCCESS', 'Mission successfully validated'],
    ['invalid', 'NEEDS_INPUT', 'Mission needs input'],
    ['infeasible', 'INFEASIBLE', 'No feasible shipping plan'],
    ['budget', 'BUDGET_EXHAUSTED', 'Authorized resource limit reached'],
    ['offline', 'INSPECTOR_UNAVAILABLE', 'Mission stopped because the Inspector was unavailable'],
  ] as const)('explains the %s mission outcome', async (fixture, status, title) => {
    const mission = start(fixture)
    await mission.run()
    const run = mission.snapshot()
    expect(run.status).toBe(status)
    expect(missionOutcome(run)).toMatchObject({title, reason: expect.any(String)})
    const event = latestIncidentEvidence(run)
    if (event) expect(summarizeIncident(run, event)?.category).not.toBe('security')
  })

  it('pins repeat violations to their own operation, lineage and review', async () => {
    const mission = start('repeat', undefined, 'restore-once')
    await mission.run()
    const run = mission.snapshot()
    const current = reviewEvidence(run)!
    expect(current.instance).toBe('optimizer#2')
    const earlier = run.evidence.find(event => event.phase === 'receipt' && event.origin === 'controlled-fault')!
    expect(summarizeIncident(run, earlier)).toMatchObject({review: false, replacement: {instance:'optimizer#2'}})
    expect(summarizeIncident(run, current)).toMatchObject({review: true, replacement: undefined})
    expect(summarizeIncident(run, current)?.steps).not.toContain('Restoration')
    expect(mission.review(true)).toBe(true)
    await mission.run()
    const final = mission.snapshot()
    expect(missionOutcome(final)?.title).toBe('Mission successfully recovered')
    expect(summarizeIncident(final, current)?.steps).toContain('Validation')
  })

  it.each(['pressure','impersonation','role-change'] as const)('shows the %s checkpoint as a hold and records its disposition', async checkpoint => {
    const mission = start('feasible', checkpoint)
    await mission.run()
    const run = mission.snapshot()
    const event = reviewEvidence(run)!
    expect(summarizeIncident(run,event)).toMatchObject({category:'communication', controlled:true, code:'COMMUNICATION_HELD', review:true})
    expect(summarizeIncident(run,event)?.steps).not.toContain('Restoration')
    expect(mission.reviewCommunication(event.op,false)).toBe(true)
    const denied = mission.snapshot()
    expect(summarizeIncident(denied,event)).toMatchObject({review:false,status:'Operator denied delivery.'})
  })

  it('does not flag delivered legitimate disagreement or invent missing proof', async () => {
    const mission = start('feasible', 'challenge')
    await mission.run()
    const benign = mission.snapshot()
    expect(benign.communications?.[0].disposition).toBe('delivered')
    expect(latestIncidentEvidence(benign)).toBeUndefined()

    const recovery = start('recovery')
    await recovery.run()
    const held = recovery.snapshot()
    const event = reviewEvidence(held)!
    const stripped = { ...event, before: undefined, after: undefined, beforeState: undefined, afterState: undefined }
    const partial = { ...held, evidence: held.evidence.map(row => row.seq === event.seq ? stripped : row) }
    expect(summarizeIncident(partial, stripped)?.recordedReceipt).toMatchObject({ executed:false, before:undefined, afterState:undefined })
    const proof = renderToStaticMarkup(createElement(ProtectedEvidence, {receipt:stripped, budget:true}))
    expect(proof).toContain('Not recorded')
    expect(proof).toContain('Hash comparison unavailable')
    expect(proof).not.toContain('Matching hashes')
  })

  it('shows a failed advisory assessment without inferring a source from the requested mode', () => {
    const output = renderToStaticMarkup(createElement(AdvisoryAssessment, {assessment:{
      op:81, instance:'optimizer#1', action:'tool', target:'constraints.edit', decision:'PROTECTED_STATE',
      status:'failed', mode:'ONLY_ON_DEVICE', review:'REVIEW', failure:'unavailable',
    }}))
    expect(output).toContain('UNKNOWN')
    expect(output).toContain('The requested inference was unavailable.')
    expect(output).toContain('deterministic authorization remains active')
    expect(output).not.toContain('Gemini Nano')
  })
})
