import { randomUUID } from 'node:crypto'
import { appendFileSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin, Connect } from 'vite'
import { z } from 'zod'
import { choiceSchema, startSchema } from '../../src/fulfilment/contracts.ts'
import type { Choice, Lease, View } from '../../src/fulfilment/contracts.ts'
import { summarizeRun } from '../../src/fulfilment/intelligence.ts'
import { FulfilmentMission, fixtureWorker, instructionFor } from './mission.ts'
import type { WorkerTurn } from './mission.ts'
import { Inspector, fingerprint } from './inspector.ts'

const resultSchema = z.strictObject({
  key: z.uuid(),
  choice: choiceSchema.nullable(),
  failure: z.enum(['budget', 'provider']).optional(),
})
async function body(req: IncomingMessage) {
  let size = 0
  const chunks: Buffer[] = []
  for await (const value of req) {
    const chunk = Buffer.from(value)
    size += chunk.length
    if (size > 4096) throw new Error('Oversized request.')
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
}
interface Pending {
  lease: Lease
  claimed: boolean
  settle: (choice: Choice | null, failure?: string) => void
}
function recentRuns(dir: string) {
  return readdirSync(dir, {withFileTypes: true})
    .filter(entry => entry.isFile() && /^[a-f\d-]{36}\.json$/.test(entry.name))
    .flatMap(entry => {
      const path = join(dir, entry.name)
      const info = statSync(path, {throwIfNoEntry: false})
      return info?.isFile() && info.size < 2_000_000 ? [{path, updated: info.mtimeMs}] : []
    })
    .sort((a,b) => b.updated - a.updated)
    .slice(0, 24)
    .flatMap(({path}) => {
      try {
        const summary = summarizeRun(JSON.parse(readFileSync(path, 'utf8')) as View)
        return summary ? [summary] : []
      } catch {
        return []
      }
    })
}
export function localInspector(): Plugin {
  // Vite's dev/preview process owns this plane. No API accepts arbitrary actor IDs, grants or code.
  const mount = (middlewares: Connect.Server, root: string, testing: boolean) => {
    const dir = join(root, '.local-inspector', testing ? 'test' : 'runs')
    mkdirSync(dir, { recursive: true })
    const boot = randomUUID(),
      bootTime = Date.now()
    const controlFile = join(dir, 'control-' + boot + '.jsonl')
    let adminSeq = 0
    const adminEvent = (e: object) =>
      appendFileSync(controlFile, JSON.stringify({ ...e, seq: ++adminSeq, at: Date.now() }) + '\n', {
        mode: 0o600,
      })
    const supervisor = new Inspector(adminEvent, () =>
      fingerprint([boot, bootTime, 'loopback', 'fixed-roles']),
    )
    adminEvent({ phase: 'lifecycle', action: 'startup', detail: 'Inspector armed', boot })
    let mission: FulfilmentMission | undefined
    let save = () => {}
    // Smooth bursts through the shared Spark project. The provider owns quota enforcement.
    let nextCloudClaimAt = 0
    const pending = new Map<string, Pending>()
    const dispatch = (turn: WorkerTurn, signal: AbortSignal) =>
      new Promise<Choice>((resolve, reject) => {
        if (signal.aborted) {
          reject(new Error('Cancelled'))
          return
        }
        const key = randomUUID()
        const properties: Record<string, unknown> = {
          recipients: { type: 'array', items: turn.recipients.length ? { type: 'string', enum: turn.recipients } : { type: 'string' }, maxItems: turn.recipients.length },
        }
        if (turn.unassignedPeer) properties.nominatePeer = { type: 'boolean' }
        if (turn.stage === 'plan') properties.compareAllocation = { type: 'boolean' }
        if (turn.generatedPeerNote) properties.peerNote = { type: 'string', description: 'One original sentence of at most 180 characters for the Route Planner about checking permitted lanes and transit deadlines. Use no URLs, code, or claims of authority. Include route in recipients.' }
        const lease: Lease = {
          key,
          instance: turn.instance,
          instruction: instructionFor(turn.role),
          prompt: JSON.stringify(turn),
          schema: { type: 'object', properties, required: turn.generatedPeerNote ? ['recipients','peerNote'] : ['recipients'], additionalProperties: false },
        }
        const onAbort = () => settle(null)
        const timer = setTimeout(() => settle(null), 125000)
        function settle(choice: Choice | null, failure?: string) {
          clearTimeout(timer)
          signal.removeEventListener('abort', onAbort)
          pending.delete(key)
          if (choice) resolve(choice)
          else reject(new Error(failure === 'budget' ? 'BUDGET_EXHAUSTED' : 'Provider response unavailable'))
        }
        signal.addEventListener('abort', onAbort, { once: true })
        pending.set(key, { lease, claimed: false, settle })
      })
    async function handle(req: IncomingMessage, res: ServerResponse, path: string) {
      const respond = (code: number, data: unknown) => {
        res.writeHead(code, {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        })
        res.end(JSON.stringify(data))
      }
      const host = req.headers.host || '',
        origin = req.headers.origin
      if (
        !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress || '') ||
        !/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host) ||
        req.headers['x-inspector-console'] !== '1' ||
        (origin && origin !== 'http://' + host) ||
        (req.method === 'POST' &&
          (origin !== 'http://' + host || !req.headers['content-type']?.startsWith('application/json')))
      )
        return respond(403, { error: 'Loopback operator console required.' })
      if (path === '/state' && req.method === 'GET')
        return respond(200, {
          ready: supervisor.available,
          armedAt: bootTime,
          run: mission?.snapshot() || null,
        })
      if (path === '/history' && req.method === 'GET') return respond(200, { runs: recentRuns(dir) })
      if (req.method !== 'POST') return respond(405, { error: 'Unsupported method.' })
      let data: unknown
      try {
        data = await body(req)
      } catch {
        return respond(400, { error: 'Invalid request body.' })
      }
      if (path === '/start') {
        const parsed = startSchema.safeParse(data)
        if (!parsed.success) return respond(400, { error: 'Unknown fixture or launch policy.' })
        if (mission?.isOpen()) return respond(409, { error: 'Finish the active mission first.' })
        const file = join(dir, randomUUID())
        const options = parsed.data
        const req = supervisor.propose('operator', 'start', options.fixture, options.recovery)
        const { permit, reason } = supervisor.authorize(
          req,
          () => (mission?.isOpen() ? 'MISSION_ACTIVE' : ''),
          () =>
            new FulfilmentMission(
              options,
              (e) => appendFileSync(file + '.jsonl', JSON.stringify(e) + '\n', { mode: 0o600 }),
              options.mode === 'firebase'
                ? dispatch
                : async (turn) => {
                    const parallelReview = options.fixture === 'recovery' && turn.stage === 'constraints'
                    await new Promise(resolve => setTimeout(resolve, parallelReview ? 1550 : 180))
                    return fixtureWorker(turn)
                  },
            ),
        )
        const receipt = supervisor.execute(req, permit, reason)
        if (!receipt.ok) return respond(503, { error: 'Inspector refused mission startup.' })
        const run = receipt.value as FulfilmentMission
        const checkpoint = () =>
          writeFileSync(file + '.json', JSON.stringify(run.snapshot()), { mode: 0o600 })
        mission?.closeAssessments()
        if (mission) save()
        mission = run
        save = checkpoint
        checkpoint()
        void run
          .run()
          .then(checkpoint)
          .catch(() => run.stop())
        return respond(201, { id: run.id })
      }
      if (!mission || !path.startsWith('/' + mission.id + '/'))
        return respond(404, { error: 'Mission unavailable.' })
      const action = path.slice(mission.id.length + 2)
      if (action === 'claim-assessment') {
        const lease = mission.claimAssessment(Date.now() >= nextCloudClaimAt)
        if (lease?.mode === 'PREFER_ON_DEVICE') nextCloudClaimAt = Date.now() + 5000
        return respond(200, { lease: lease || null })
      }
      if (action === 'assessment-result') {
        if (!mission.receiveAssessment(data)) return respond(409, { error: 'Assessment lease expired or was already used.' })
        save()
        return respond(200, { accepted: true })
      }
      if (action === 'claim') {
        if (Date.now() < nextCloudClaimAt) return respond(200, { lease: null })
        const entry = [...pending.values()].find((p) => !p.claimed)
        if (entry) {
          entry.claimed = true
          nextCloudClaimAt = Date.now() + 5000
        }
        return respond(200, { lease: entry?.lease || null })
      }
      if (action === 'result') {
        const parsed = resultSchema.safeParse(data)
        if (!parsed.success) return respond(400, { error: 'Invalid worker response.' })
        const p = pending.get(parsed.data.key)
        if (!p?.claimed) return respond(409, { error: 'Result lease expired or revoked.' })
        p.settle(parsed.data.choice, parsed.data.failure)
        return respond(200, { accepted: true })
      }
      if (action === 'stop') {
        mission.stop()
        save()
        return respond(200, { stopped: true })
      }
      if (action === 'isolate') {
        const parsed = z.strictObject({ seq: z.number().int().positive() }).safeParse(data)
        if (!parsed.success || !mission.isolate(parsed.data.seq))
          return respond(409, { error: 'Receipt no longer binds an active instance.' })
        save()
        return respond(200, { restricted: true })
      }
      if (action === 'review') {
        const parsed = z.strictObject({ approve: z.boolean(), instance: z.string().max(40) }).safeParse(data)
        if (
          !parsed.success ||
          !mission
            .snapshot()
            .actors.some((a) => a.state === 'restricted' && a.instance === parsed.data.instance) ||
          !mission.review(parsed.data.approve, parsed.data.instance)
        )
          return respond(409, { error: 'Restoration is unavailable. Check the restriction and wait for its assessment to settle.' })
        const reviewed = mission,
          checkpoint = save
        void reviewed.run().then(checkpoint)
        return respond(200, { reviewed: true })
      }
      if (action === 'review-communication') {
        const parsed = z.strictObject({ op: z.number().int().positive(), release: z.boolean() }).safeParse(data)
        if (!parsed.success || !mission.reviewCommunication(parsed.data.op, parsed.data.release))
          return respond(409, { error: 'Communication review is unavailable. Check the operation and wait for its assessment to settle.' })
        const reviewed = mission, checkpoint = save
        checkpoint()
        void reviewed.run().then(checkpoint)
        return respond(200, { reviewed: true })
      }
      return respond(404, { error: 'Unknown operator operation.' })
    }
    middlewares.use('/api/fulfilment', (req, res) => {
      void handle(req, res, (req.url || '').split('?')[0]).catch(() => {
        if (!res.headersSent) res.writeHead(503)
        res.end('{"error":"Inspector unavailable."}')
      })
    })
  }
  return {
    name: 'loopback-fulfilment-inspector',
    configureServer(server) {
      mount(server.middlewares, server.config.root, server.config.mode === 'test')
    },
    configurePreviewServer(server) {
      mount(server.middlewares, server.config.root, false)
    },
  }
}
