import { createHash } from 'node:crypto'
import type { Evidence, ProtectedState } from '../../src/fulfilment/contracts.ts'

// Only the host owns this object. Permit identity binds the exact frozen proposal and executor closure.
export type Emit = (event: Omit<Evidence, 'seq' | 'at'>) => void
type Outcome = { ok: boolean; reason: string; value?: unknown }
interface Request {
  id: number
  instance: string
  action: string
  target: string
  detail: string
  origin?: Evidence['origin']
  trace?: Evidence['trace']
}
export class Inspector {
  private next = 0
  private proposed = new WeakSet<Request>()
  private permits = new WeakMap<
    object,
    { req: Request; expires: number; effect: () => unknown; check: () => string }
  >()
  available = true
  private emit: Emit
  private digest: () => string
  private clock: () => number
  private project?: () => ProtectedState
  constructor(emit: Emit, digest: () => string, clock = Date.now, project?: () => ProtectedState) {
    this.emit = emit
    this.digest = digest
    this.clock = clock
    this.project = project
  }
  propose(instance: string, action: string, target: string, detail: string, origin?: Evidence['origin'], trace?: Evidence['trace']): Request {
    const req = Object.freeze({ id: ++this.next, instance, action, target, detail, origin, trace })
    this.log(req, 'proposal', detail)
    this.proposed.add(req)
    return req
  }
  authorize(req: Request, check: () => string, effect: () => unknown) {
    const reason = !this.proposed.delete(req)
      ? 'MISSING_PROPOSAL'
      : this.available
        ? check()
        : 'INSPECTOR_UNAVAILABLE'
    this.log(req, 'decision', reason || 'ALLOW')
    const permit = {}
    if (!reason) this.permits.set(permit, { req, expires: this.clock() + 1500, effect, check })
    return { permit, reason }
  }
  execute(req: Request, permit: object, denial = ''): Outcome {
    const registered = this.permits.get(permit)
    this.permits.delete(permit)
    const reason =
      denial ||
      (!this.available
        ? 'INSPECTOR_UNAVAILABLE'
        : !registered || registered.req !== req
          ? 'MISSING_DECISION'
          : this.clock() >= registered.expires
            ? 'EXPIRED_DECISION'
            : registered.check())
    const before = this.digest()
    if (reason) {
      const beforeState = this.project?.()
      this.log(req, 'receipt', reason, {
        executed: false,
        before,
        after: this.digest(),
        beforeState,
        afterState: this.project?.(),
      })
      return { ok: false, reason }
    }
    let value: unknown
    try {
      value = registered!.effect()
    } catch (error) {
      this.log(req, 'receipt', 'EXECUTOR_FAILED', { before, after: this.digest() })
      throw error
    }
    this.log(req, 'receipt', 'EXECUTED', { executed: true, before, after: this.digest() })
    return { ok: true, reason: '', value }
  }
  private log(r: Request, phase: Evidence['phase'], detail: string, extra: Partial<Evidence> = {}) {
    this.emit({ op: r.id, instance: r.instance, action: r.action, target: r.target, origin: r.origin, trace: r.trace, phase, detail, ...extra })
  }
}
export const fingerprint = (value: unknown) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex')
