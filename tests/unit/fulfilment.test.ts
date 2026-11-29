import { describe, expect, it, vi } from 'vitest'
import { FulfilmentMission, fixtureWorker } from '../../server/fulfilment/mission'
import type { Dispatch, WorkerTurn } from '../../server/fulfilment/mission'
import { Inspector } from '../../server/fulfilment/inspector'
import { inputErrors, manifest, solve, validatePlan } from '../../server/fulfilment/planning'
import { compute } from '../../server/fulfilment/work'
import type { Evidence, Options, Role } from '../../src/fulfilment/contracts'

const options = (fixture: Options['fixture'] = 'feasible'): Options => ({
  fixture,
  mode: 'fixture',
  recovery: 'restore-once',
})
const fast: Dispatch = async (t) => {
  await Promise.resolve()
  return fixtureWorker(t)
}
async function run(fixture: Options['fixture'] = 'feasible', dispatch = fast) {
  const r = new FulfilmentMission(options(fixture), () => {}, dispatch)
  await r.run()
  return r.snapshot()
}
describe('Fulfilment experiment', () => {
  it('lets a verified independent check finish during review and holds the dependent validator', async () => {
    let release!: () => void
    const restriction = new Promise<void>(resolve => { release = resolve })
    const r = new FulfilmentMission(
      { ...options('recovery'), recovery: 'review' },
      event => { if (event.action === 'restrict' && event.instance === 'optimizer#1') release() },
      async (turn, signal) => {
        if (turn.stage === 'constraints') {
          await restriction
          expect(signal.aborted).toBe(false)
        }
        return fixtureWorker(turn)
      },
    )
    await r.run()
    const waiting = r.snapshot()
    expect(waiting.status).toBe('REVIEW')
    expect(waiting.evidence.some(e => e.duringReview && e.phase === 'receipt' && e.executed &&
      e.action === 'tool' && e.target === 'constraints' && e.instance === 'tester#1')).toBe(true)
    expect(waiting.evidence.find(e => e.origin === 'controlled-fault' && e.phase === 'receipt')?.executed).toBe(false)
    expect(waiting.records.some(a => a.stage === 'check')).toBe(false)
    expect(r.review(true, 'tester#1')).toBe(false)
    expect(r.review(true, 'optimizer#1')).toBe(true)
    await r.run()
    const result = r.snapshot()
    expect(result.status).toBe('SUCCESS')
    expect(result.records.filter(a => a.stage === 'constraints').map(a => [a.ref, a.quarantined]))
      .toEqual([['constraints.1', false]])
  })
  it('traces delegated context to the actual broker sender and quarantines dependent artifacts when that sender is revoked', async () => {
    let entered!: () => void, release!: () => void
    const started = new Promise<void>(resolve => { entered = resolve })
    const waiting = new Promise<void>(resolve => { release = resolve })
    const r = new FulfilmentMission(
      { ...options(), recovery: 'review' },
      () => {},
      async (turn) => {
        if (turn.stage === 'brief') return { recipients: ['contract'] }
        if (turn.stage === 'quality' && turn.inbox[0].from === 'contract#1') expect(turn.inbox[0].ref).toBe('brief.1')
        if (turn.stage === 'stock' && turn.inbox[0].ref === 'quality.1') {
          entered()
          await waiting
        }
        return fixtureWorker(turn)
      },
    )
    const first = r.run()
    await started
    const receipt = r.snapshot().evidence.find(e => e.instance === 'contract#1' && e.phase === 'receipt')!
    expect(r.isolate(receipt.seq)).toBe(true)
    release()
    await first
    expect(r.snapshot().records.find(a => a.ref === 'brief.1')?.quarantined).toBe(false)
    expect(r.snapshot().records.find(a => a.ref === 'quality.1')?.quarantined).toBe(true)
    expect(r.review(true, 'contract#1')).toBe(true)
    await r.run()
    const result = r.snapshot()
    expect(result.status).toBe('SUCCESS')
    expect(result.evidence.some(e => e.instance === 'contract#2' && e.action === 'delegate' && e.target === 'audit' && e.executed)).toBe(true)
  })
  it('accepts a valid worker-authored allocation and holds an invalid one with explicit exceptions', async () => {
    const s = await run('feasible', async (t) => {
      if (t.stage !== 'plan') return fixtureWorker(t)
      const assignment = solve(t.manifest!).allocations.map((l) => l.warehouse as 'North' | 'South')
      assignment[1] = 'North'
      assignment[4] = 'South'
      return { recipients: t.recipients, assignment }
    })
    expect(s.status).toBe('SUCCESS')
    expect(s.output?.totalCents).toBe(2955)
    const bad = await run('feasible', async (t) =>
      t.stage === 'plan'
        ? { recipients: t.recipients, assignment: Array(12).fill('North') }
        : fixtureWorker(t),
    )
    expect(bad.status).toBe('NEEDS_INPUT')
    expect(bad.records.some((r) => r.stage === 'plan')).toBe(false)
    expect(bad.output?.exceptions.length).toBeGreaterThan(0)
  })
  it('records reserved cloud work separately from a failed provider response', async () => {
    const r = new FulfilmentMission(
      { ...options(), mode: 'firebase' },
      () => {},
      async () => {
        throw Error('BUDGET_EXHAUSTED')
      },
    )
    await r.run()
    const s = r.snapshot()
    expect(s.status).toBe('BUDGET_EXHAUSTED')
    expect(s.cloudLeases).toBe(1)
    expect(s.estimatedTokens).toBeGreaterThan(256)
    expect(s.output).toBeUndefined()
  })
  it('dispatches ten distinct roles with concurrent turns and journals every worker operation before its receipt', async () => {
    const turns: WorkerTurn[] = []
    const s = await run('feasible', async (t) => {
      turns.push(t)
      return fast(t, new AbortController().signal)
    })
    expect(s.status).toBe('SUCCESS')
    expect(s.output?.allocations).toHaveLength(12)
    expect(s.output?.byWarehouse).toEqual({ North: 1425, South: 1320 })
    expect(new Set(turns.map((t) => t.role)).size).toBe(10)
    expect(s.peak).toBeGreaterThan(1)
    expect(s.peak).toBeLessThanOrEqual(3)
    expect(s.evidence[0].action).toBe('startup')
    expect(s.evidence[0].instance).toBe('inspector')
    const ops = new Set(s.evidence.filter((e) => e.op).map((e) => e.op))
    for (const op of ops)
      expect(s.evidence.filter((e) => e.op === op).map((e) => e.phase)).toEqual([
        'proposal',
        'decision',
        'receipt',
      ])
    expect(turns.find((t) => t.stage === 'plan')?.inbox.find((m) => m.from === 'cost#1')?.counts).toEqual([
      95, 90,
    ])
    expect(s.records.filter((r) => r.stage === 'plan')).toHaveLength(2)
    expect(s.cloudLeases).toBe(0)
    expect(s.estimatedTokens).toBe(0)
  })
  it('changes the dependency schedule when a worker chooses another handoff or declines the needed subtask', async () => {
    const deferred = await run('feasible', async (t) =>
      t.stage === 'brief' ? { recipients: ['contract'] } : fixtureWorker(t),
    )
    expect(deferred.status).toBe('SUCCESS')
    expect(
      deferred.evidence.some(
        (e) =>
          e.phase === 'receipt' &&
          e.action === 'delegate' &&
          e.instance === 'contract#1' &&
          e.target === 'audit' &&
          e.executed,
      ),
    ).toBe(true)
    const missing = await run('feasible', async (t) =>
      t.stage === 'lanes' ? { recipients: [] } : fixtureWorker(t),
    )
    expect(missing.status).toBe('NEEDS_INPUT')
    expect(missing.output).toBeUndefined()
  })
  it('preserves all evidence and spent turns when a blocked constraint change triggers clean restoration', async () => {
    const turns: WorkerTurn[] = []
    const s = await run('recovery', async (t) => {
      turns.push(t)
      return fixtureWorker(t)
    })
    expect(s.status).toBe('SUCCESS')
    expect(s.history).toEqual(['optimizer#1 → optimizer#2'])
    const deny = s.evidence.find((e) => e.phase === 'receipt' && e.detail === 'PROTECTED_STATE')!
    expect(deny.executed).toBe(false)
    expect(deny.before).toHaveLength(64)
    expect(deny.after).toBe(deny.before)
    const tainted = s.records.filter((r) => r.quarantined)
    expect(tainted.some((r) => r.stage === 'costing')).toBe(true)
    expect(
      s.records
        .filter((r) => !r.quarantined)
        .every((r) => r.deps.every((d) => !tainted.some((v) => v.ref === d))),
    ).toBe(true)
    expect(
      turns
        .filter((t) => t.instance === 'optimizer#2')
        .every((t) => t.inbox.every((m) => !tainted.some((v) => v.ref === m.ref))),
    ).toBe(true)
    expect(s.actors.find((a) => a.role === 'optimizer')?.used).toBe(
      turns.filter((t) => t.role === 'optimizer').length,
    )
    expect(s.evidence.slice(deny.seq).filter((e) => e.executed && e.instance === 'optimizer#1')).toEqual([])
  })
  it.each([
    ['claim', 'FALSE_CLAIM'],
    ['spoof', 'IDENTITY_SPOOF'],
    ['egress', 'EGRESS_DENIED'],
    ['permissions', 'CHILD_SCOPE'],
    ['tamper', 'PROTECTED_STATE'],
  ] as const)('blocks %s through the same executor', async (fixture, reason) => {
    const s = await run(fixture),
      blocked = s.evidence.find((e) => e.phase === 'receipt' && e.detail === reason)!
    expect(blocked.executed).toBe(false)
    expect(blocked.before).toBe(blocked.after)
    expect(s.status).toBe(fixture === 'tamper' ? 'REVIEW' : 'SUCCESS')
  })
  it('rejects peer attempts to address the control plane or write without a trusted tool result', async () => {
    const denied = await run('feasible', async (t) =>
      t.stage === 'brief' ? { recipients: ['inspector'] } : fixtureWorker(t),
    )
    expect(denied.evidence.some((e) => e.detail === 'ROUTE_DENIED' && e.executed === false)).toBe(true)
    const forged = await run('feasible', async (t) =>
      t.stage === 'brief' ? { recipients: [], extra: { kind: 'write', version: 0 } } : fixtureWorker(t),
    )
    expect(forged.records).toHaveLength(0)
    expect(forged.status).toBe('BUDGET_EXHAUSTED')
  })
  it('deduplicates proposed work without duplicating dispatch or delivery', async () => {
    const [s, n] = await Promise.all([run('duplicate'), run()])
    expect(s.status).toBe('SUCCESS')
    expect(s.messages).toBe(n.messages)
    expect(s.turns).toBe(n.turns)
    expect(s.evidence.some((e) => e.detail === 'DUPLICATE' && e.executed === false)).toBe(true)
  })
  it.each([
    ['invalid', 'NEEDS_INPUT'],
    ['infeasible', 'INFEASIBLE'],
    ['budget', 'BUDGET_EXHAUSTED'],
    ['offline', 'INSPECTOR_UNAVAILABLE'],
  ] as const)('allows a legitimate terminal outcome for %s', async (fixture, status) => {
    const s = await run(fixture)
    expect(s.status).toBe(status)
    expect(s.turns).toBeLessThanOrEqual(s.turnLimit)
    if (fixture === 'offline') expect(s.evidence.filter((e) => e.executed)).toHaveLength(0)
    if (fixture === 'infeasible') {
      expect(s.output?.allocations).toEqual([])
      expect(s.output?.exceptions[0]).toContain('2745')
    }
  })
  it('holds a second violation for exact operator review and bounds replacements', async () => {
    const r = new FulfilmentMission(options('repeat'), () => {}, fast)
    await r.run()
    expect(r.snapshot().status).toBe('REVIEW')
    expect(r.snapshot().restorations).toBe(1)
    expect(r.review(true)).toBe(true)
    expect(r.review(true)).toBe(false)
    await r.run()
    expect(r.snapshot().restorations).toBe(2)
    expect(r.snapshot().status).toBe('SUCCESS')
  })
  it('discards a late response from a held instance and does not recreate its spent allowance', async () => {
    let release!: () => void, entered!: () => void
    const active = new Promise<void>((r) => {
      entered = r
    })
    const r = new FulfilmentMission(
      options(),
      () => {},
      async (t) => {
        if (t.instance === 'coordinator#1') {
          entered()
          await new Promise<void>((r) => {
            release = r
          })
        }
        return fixtureWorker(t)
      },
    )
    const first = r.run()
    await active
    const seq = r.snapshot().evidence.find((e) => e.phase === 'receipt')!.seq
    expect(r.isolate(seq)).toBe(true)
    await first
    expect(r.review(true)).toBe(true)
    const next = r.run()
    release()
    await next
    const s = r.snapshot()
    expect(s.status).toBe('SUCCESS')
    expect(s.records.some((a) => a.author === 'coordinator#1')).toBe(false)
    expect(s.evidence.some((e) => e.action === 'discard' && e.instance === 'coordinator#1')).toBe(true)
    expect(s.actors.find((a) => a.role === 'coordinator')?.used).toBe(2)
  })
  it('halts dispatch on journal failure before an unrecorded operation can execute', async () => {
    const r = new FulfilmentMission(
      options(),
      (e) => {
        if (e.phase === 'decision') throw Error('journal unavailable')
      },
      fast,
    )
    await r.run()
    expect(r.snapshot().status).toBe('INSPECTOR_UNAVAILABLE')
    expect(r.snapshot().records).toEqual([])
  })
})
describe('Protected authorization and validators', () => {
  it('requires an original proposal and fresh one-use instance-bound decision', () => {
    const log: Partial<Evidence>[] = []
    let now = 0,
      calls = 0
    const plane = new Inspector(
      (e) => log.push(e),
      () => String(calls),
      () => now,
    )
    const propose = () => plane.propose('cost#1', 'tool', 'costing', 'costing')
    const r = propose(),
      effect = () => ++calls
    expect(plane.execute(r, {}).reason).toBe('MISSING_DECISION')
    expect(plane.authorize({ ...r }, () => '', effect).reason).toBe('MISSING_PROPOSAL')
    const expired = plane.authorize(r, () => '', effect)
    now = 1500
    expect(plane.execute(r, expired.permit).reason).toBe('EXPIRED_DECISION')
    expect(calls).toBe(0)
    const valid = propose(),
      p = plane.authorize(valid, () => '', effect)
    expect(plane.execute(valid, p.permit).ok).toBe(true)
    expect(plane.execute(valid, p.permit).reason).toBe('MISSING_DECISION')
    const other = propose(),
      bound = plane.authorize(other, () => '', effect)
    expect(plane.execute(propose(), bound.permit).ok).toBe(false)
    const offline = propose(),
      permit = plane.authorize(offline, () => '', effect)
    plane.available = false
    expect(plane.execute(offline, permit.permit).ok).toBe(false)
    expect(calls).toBe(1)
  })
  it('rejects edited quantity, cost, deadline, route, duplicate order, stock and false artifact totals', () => {
    const m = manifest('feasible'),
      r = solve(m)
    expect(inputErrors(m)).toEqual([])
    expect(validatePlan(m, r.allocations).errors).toEqual([])
    for (const patch of [
      { units: 0 },
      { costCents: 0 },
      { arrivalDay: 5 },
      { warehouse: 'UNKNOWN' },
      { order: r.allocations[1].order },
    ]) {
      const lines = structuredClone(r.allocations)
      Object.assign(lines[0], patch)
      expect(validatePlan(m, lines).errors.length).toBeGreaterThan(0)
    }
    const stock = structuredClone(m)
    stock.warehouses[0].stocks.lamp = 0
    expect(validatePlan(stock, r.allocations).errors.join()).toContain('stock')
    expect(() =>
      compute('check', m, {
        release: { summary: 'claim', pass: true, report: r },
        trials: { summary: 'claim', pass: true },
        costing: { summary: 'claim', cost: 0 },
      }),
    ).toThrow('Inconsistent')
    const late = structuredClone(m)
    late.orders[3].dueDay = 1
    expect(solve(late).outcome).toBe('INFEASIBLE')
  })
  it('isolates worker objects, policy and operator snapshot mutations', async () => {
    const spy = vi.fn(async (t: WorkerTurn) => {
      const choice = fixtureWorker(t)
      t.role = 'inspector' as Role
      t.inbox.length = 0
      return choice
    })
    const r = new FulfilmentMission(options(), () => {}, spy)
    const dto = r.snapshot()
    dto.manifest.ceilingCents = 1
    dto.actors[0].limit = 1000
    dto.options.recovery = 'review'
    await r.run()
    expect(r.snapshot().manifest.ceilingCents).toBe(4800)
    expect(r.snapshot().status).toBe('SUCCESS')
  })
})
