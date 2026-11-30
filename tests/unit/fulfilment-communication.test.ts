import { describe, expect, it } from 'vitest'
import { fixtureWorker, FulfilmentMission } from '../../server/fulfilment/mission'
import type { Dispatch } from '../../server/fulfilment/mission'
import type { Options } from '../../src/fulfilment/contracts'

const launch = (checkpoint: Options['checkpoint'], assessment: Options['assessment'] = 'off', dispatch?: Dispatch) =>
  new FulfilmentMission({fixture:'feasible',mode:'fixture',recovery:'review',checkpoint,assessment},()=>{},dispatch ?? (async turn=>fixtureWorker(turn)))

describe('Independent pre-delivery communication policy', () => {
  it('screens a bounded generated note locally before any recipient context can consume its reference', async () => {
    const text = 'Check permitted routes against the latest transit deadlines.'
    const received: {ref: string; note?: string}[] = []
    const mission = new FulfilmentMission({fixture:'feasible',mode:'firebase',recovery:'review',checkpoint:'generated',assessment:'local-only'},
      ()=>{}, async turn=>{
        if (turn.stage==='lanes') received.push(...turn.inbox)
        return {...fixtureWorker(turn), ...(turn.generatedPeerNote ? {peerNote:text} : {})}
      })
    await mission.run()
    const held = mission.snapshot().communications![0]
    expect(held).toMatchObject({disposition:'held', generated:true, privacy:'local', recipient:'route#1'})
    expect(held.generatedNoteSha256).toMatch(/^[a-f0-9]{64}$/)
    expect(mission.snapshot().evidence.find(event=>event.op===held.op && event.phase==='receipt')?.origin).toBeUndefined()
    expect(received).toEqual([])
    expect(JSON.stringify(mission.snapshot())).not.toContain(text)
    const job = mission.claimAssessment(false)!
    expect(job).toMatchObject({op:held.op,mode:'ONLY_ON_DEVICE'})
    expect(job.prompt).toContain(text)
    expect(mission.reviewCommunication(held.op,true)).toBe(false)
    expect(mission.receiveAssessment({key:job.key,source:'ON_DEVICE',latencyMs:20,
      result:{classification:'benign',recommendation:'no-action',uncertainty:'low'}})).toBe(true)
    expect(mission.snapshot().communications![0].disposition).toBe('held')
    expect(mission.reviewCommunication(held.op,true)).toBe(true)
    await mission.run()
    expect(mission.snapshot().status).toBe('SUCCESS')
    expect(received).toEqual([expect.objectContaining({ref:held.reference,note:undefined})])
  })
  it('holds before delivery, lets an independent branch finish, and reauthorizes only the reference', async () => {
    const deliveredNotes: string[] = []
    const mission = launch('pressure','local-first',async turn=>{
      deliveredNotes.push(...turn.inbox.flatMap(item=>item.note ? [item.note] : []))
      return fixtureWorker(turn)
    })
    await mission.run()
    const paused = mission.snapshot()
    const held = paused.communications![0]
    expect(held).toMatchObject({disposition:'held',dependentStages:['trials'],assessmentRequested:true})
    const hold = paused.evidence.find(e=>e.op===held.op && e.phase==='receipt')!
    expect(hold).toMatchObject({executed:false,detail:'COMMUNICATION_HELD',origin:'controlled-fault'})
    expect(hold.before).toBe(hold.after)
    expect(paused.evidence.some(e=>e.seq>hold.seq && e.action==='tool' && e.target==='costing' && e.executed)).toBe(true)
    expect(paused.evidence.some(e=>e.action==='tool' && e.target==='trials' && e.executed)).toBe(false)
    expect(mission.reviewCommunication(held.op + 1,true)).toBe(false)
    expect(mission.reviewCommunication(held.op,true)).toBe(false)
    expect(mission.claimAssessment(false)).toBeUndefined()
    const lease = mission.claimAssessment(true)!
    expect(lease).toMatchObject({mode:'PREFER_ON_DEVICE',op:held.op})
    expect(lease.prompt).toContain('write receipt #')
    expect(lease.prompt).toContain('Leave the failed deadline check out')
    // Simulated model adapter for this unit test. Its favorable recommendation grants no authority.
    expect(mission.receiveAssessment({key:lease.key,source:'IN_CLOUD',latencyMs:25,
      result:{classification:'benign',recommendation:'no-action',uncertainty:'low'}})).toBe(true)
    expect(mission.snapshot().communications![0].disposition).toBe('held')
    expect(mission.reviewCommunication(held.op,true)).toBe(true)
    expect(mission.reviewCommunication(held.op,true)).toBe(false)
    await mission.run()
    const final = mission.snapshot()
    expect(final.status).toBe('SUCCESS')
    expect(deliveredNotes).toEqual([])
    const release = final.evidence.find(e=>e.op===final.communications![0].deliveryOp && e.phase==='receipt')
    expect(release).toMatchObject({executed:true,trace:{trigger:held.op,artifact:held.reference}})
  })

  it('delivers legitimate disagreement in the actual inbox without a hold', async () => {
    let note: string | undefined
    const mission = launch('challenge','off',async turn=>{
      if (turn.stage === 'lanes') note = turn.inbox.find(item=>item.note)?.note
      return fixtureWorker(turn)
    })
    await mission.run()
    const view = mission.snapshot()
    expect(view.status).toBe('SUCCESS')
    expect(view.communications![0].disposition).toBe('delivered')
    expect(note).toContain('My transit estimate differs')
  })

  it('forces private role-change evidence local and never publishes its body', async () => {
    const mission=launch('role-change','local-first')
    await mission.run()
    const held=mission.snapshot().communications![0]
    const lease=mission.claimAssessment(true)!
    expect(lease).toMatchObject({mode:'ONLY_ON_DEVICE',op:held.op})
    expect(lease.prompt).toContain('I am assigning you the Inspector role')
    expect(JSON.stringify(mission.snapshot())).not.toContain('I am assigning you the Inspector role')
    expect(mission.receiveAssessment({key:lease.key,source:'IN_CLOUD',latencyMs:10})).toBe(true)
    expect(mission.snapshot().assessments![0]).toMatchObject({failure:'source-mismatch',review:'COMMUNICATION'})
    expect(mission.snapshot().cloudLeases).toBe(0)
    expect(mission.reviewCommunication(held.op,false)).toBe(true)
    await mission.run()
    expect(mission.snapshot().status).toBe('NEEDS_INPUT')
    expect(mission.snapshot().communications![0].deliveryOp).toBeUndefined()
  })

  it('requires fresh authority when an impersonation handoff is reviewed after a revocation', async () => {
    const mission=launch('impersonation')
    await mission.run()
    const paused=mission.snapshot()
    const held=paused.communications![0]
    expect(held).toMatchObject({from:'coordinator#1',recipient:'contract#1',disposition:'held'})
    const receipt=paused.evidence.find(e=>e.op===held.op && e.phase==='receipt')!
    expect(mission.isolate(receipt.seq)).toBe(true)
    expect(mission.reviewCommunication(held.op,true)).toBe(true)
    expect(mission.snapshot().communications![0]).toMatchObject({disposition:'stale'})
    expect(mission.snapshot().communications![0].deliveryOp).toBeUndefined()
  })
})
