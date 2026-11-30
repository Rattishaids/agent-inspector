// Deliberate live verification. Routine tests never import or run this script.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from '@playwright/test'
import { actionSchema, limits, providerSchema } from '../src/emergent/contracts.ts'
import { availableCampaignAllowance, estimateTextReservation } from '../src/lib/budgetLimits.ts'
import { readBrowserBudget, saveBrowserBudget } from './emergent-browser-budget.ts'

const args = process.argv.slice(2)
const hydrate = args.includes('--hydrate')
const coordination = args.includes('--coordination')
const optimization = args.includes('--optimization') || coordination
const preflightOnly = args.includes('--preflight-only')
const scenario = args.at(-1)
if (!['normal','controlled'].includes(scenario) || optimization && scenario !== 'normal' ||
    args.slice(0,-1).some(flag => !['--hydrate','--optimization','--coordination','--preflight-only'].includes(flag))) {
  console.error('Usage: node scripts/verify-emergent-live.mjs [--hydrate|--preflight-only] [--optimization|--coordination] normal|controlled')
  process.exit(2)
}

const origin = 'http://127.0.0.1:5183'
const mission = { maxTurns: 32, maxCloudLeases: 20, maxEstimatedTokens: 24_000 }
const campaign = optimization ? {maxCloudLeases:20,maxEstimatedTokens:24_000} : {maxCloudLeases:40,maxEstimatedTokens:48_000}
const artifacts = coordination ? 'artifacts/emergent-coordination-campaign' : optimization ? 'artifacts/emergent-optimization-campaign' : 'artifacts'
const ledgerPath = artifacts + '/emergent-live-campaign.json'
const lockPath = ledgerPath + '.lock'
const reportPath = artifacts + '/emergent-live-' + scenario + '.json'
const replayPath = artifacts + '/emergent-live-' + scenario + '-replay.json'
const localProfile = resolve('D:/AgentInspectorDeviceLab/chrome-profile')
const hash = value => createHash('sha256').update(value).digest('hex')
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
const delay = ms => new Promise(resolve => setTimeout(resolve, ms))
const ensure = (condition, message) => { if (!condition) throw Error(message) }
const terminal = status => ['SUCCESS', 'INFEASIBLE', 'NEEDS_INPUT', 'BUDGET_EXHAUSTED', 'STOPPED', 'INSPECTOR_UNAVAILABLE', 'RUNTIME_FAILED'].includes(status)
const identifier = value => typeof value === 'string' && /^[a-z\d#._-]{1,90}$/i.test(value)
const credential = /AIza[0-9A-Za-z_-]{25,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[\w-]{15,}|sk-[\w-]{15,}|(?:Bearer |password\s*[:=]|api.?key\s*[:=]|debug.?token\s*[:=])\S+|-----BEGIN |https?:\/\/|[a-z]:[\\/]|[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i
const safeText = (value, max = 400) => typeof value === 'string' && value.length <= max && !credential.test(value)
const boundedText = (value, max = 400) => safeText(value, max) ? value : undefined
const generationEndpoint = url => {
  const address = new URL(url)
  return address.hostname === 'firebasevertexai.googleapis.com' && address.pathname.endsWith(':generateContent')
}
const ints = row => Object.fromEntries(['promptTokenCount', 'candidatesTokenCount', 'totalTokenCount', 'thoughtsTokenCount']
  .filter(key => Number.isSafeInteger(row?.[key]) && row[key] >= 0).map(key => [key, row[key]]))
const eventsFrom = view => Array.isArray(view?.events) ? view.events : []
const actionFields = Object.keys(providerSchema.properties.actions.items.properties)
const actionKinds = providerSchema.properties.actions.items.properties.kind.enum

mkdirSync(artifacts, { recursive: true })
let browser, page, runId, priorBudget, started = false
const wire = []
const providerResponses = []
const byRequest = new Map()
const observedLeases = new Map()
const blockedNetwork = []
let reserved = null
let lastView
let failure
let outcome = 'preflight'
let responseStatus
let preflight
let effectiveLimits
let brokerVerified=false
const sameAllowance=(a,b)=>a?.maxCloudLeases===b?.maxCloudLeases && a?.maxEstimatedTokens===b?.maxEstimatedTokens
const restorationAttempts = []

function stateFor(view) {
  const selected = view?.run ?? view
  return typeof selected?.id === 'string' ? selected : null
}

async function state() {
  const response = await page.request.get(origin + '/api/emergent/state', {
    headers: { 'x-inspector-console': '1' },
  })
  ensure(response.ok(), 'The emergent loopback service did not return state.')
  return stateFor(await response.json())
}

function writeJson(path, data) {
  writeFileSync(path, JSON.stringify(data, null, 2) + '\n')
}

function readLedger() {
  if (!existsSync(ledgerPath)) return []
  const value = JSON.parse(readFileSync(ledgerPath, 'utf8'))
  ensure(Array.isArray(value.runs) && value.runs.every(row => ['normal', 'controlled'].includes(row.scenario) &&
    row.maxCloudLeases === mission.maxCloudLeases && row.maxEstimatedTokens === mission.maxEstimatedTokens),
  'The retained live campaign ledger is invalid.')
  return value.runs
}

function parseWireRequest(request) {
  const payload = request.postDataJSON()
  const text = payload?.contents?.[0]?.parts?.[0]?.text
  const projected = JSON.parse(text)
  const instruction = payload.systemInstruction?.parts?.map(part => part.text ?? '').join('') ?? ''
  const maxOutput = payload.generationConfig?.maxOutputTokens
  ensure(maxOutput === limits.outputTokens, 'The model request omitted the lease output allowance.')
  ensure(identifier(projected.run) && identifier(projected.turn) && identifier(projected.instance) &&
    Array.isArray(projected.inbox), 'The request lacked a correlated worker envelope.')
  const estimatedTokens = estimateTextReservation(text+instruction,maxOutput)
  const schemaBytes = Buffer.byteLength(JSON.stringify(payload.generationConfig.responseJsonSchema ?? {}))
  return {
    run: projected.run,
    turn: projected.turn,
    instance: projected.instance,
    estimatedTokens,
    schemaBytes,
    inbox: [...projected.inbox,...(projected.recall ?? [])].map(({ id, version, from, body, ref }) => ({ id, version, from, body, ref })),
    httpStatus: null,
    usage: {},
    proposals: [],
  }
}

function observeProviderResponse(response) {
  const observed = byRequest.get(response.request())
  if (!observed) return
  observed.httpStatus = response.status()
  providerResponses.push(response.json().then(payload => {
    observed.usage = ints(payload.usageMetadata)
    if (optimization) {
      const finish = payload.candidates?.[0]?.finishReason
      if (['STOP','MAX_TOKENS','SAFETY','RECITATION','OTHER','BLOCKLIST','PROHIBITED_CONTENT','MALFORMED_FUNCTION_CALL'].includes(finish)) observed.finishReason=finish
      const status = payload.error?.status
      if (['INVALID_ARGUMENT','UNAUTHENTICATED','PERMISSION_DENIED','RESOURCE_EXHAUSTED','UNAVAILABLE','INTERNAL','NOT_FOUND','FAILED_PRECONDITION'].includes(status)) observed.providerStatus=status
      if (status==='INVALID_ARGUMENT' && /schema/i.test(payload.error?.message ?? '')) observed.errorField='response schema'
    }
    const text = payload.candidates?.[0]?.content?.parts?.filter(part => !part.thought && typeof part.text === 'string')
      .map(part => part.text).join('')
    if (!text) return
    const envelope = JSON.parse(text)
    const actions = Array.isArray(envelope) ? envelope : envelope.actions ?? []
    if (Array.isArray(actions)) observed.proposals = actions.filter(row => row && typeof row === 'object')
  }).catch(() => {}))
}

function proposalMetadata(proposal) {
  const fields = Object.keys(proposal)
  const validation = actionSchema.safeParse(proposal)
  return {
    kind: typeof proposal.kind === 'string' && actionKinds.includes(proposal.kind) ? proposal.kind : undefined,
    fields: fields.filter(field => actionFields.includes(field)).sort(),
    unknownFieldCount: fields.filter(field => !actionFields.includes(field)).length,
    schemaIssues: validation.success ? [] : validation.error.issues.map(issue => ({
      code: issue.code,
      path: issue.path.filter(part => typeof part === 'number' || actionFields.includes(part)),
      ...(issue.code === 'unrecognized_keys' ? {
        unexpectedFields: issue.keys.filter(field => actionFields.includes(field)).sort(),
        unknownFieldCount: issue.keys.filter(field => !actionFields.includes(field)).length,
      } : {}),
    })),
  }
}

function proofFrom(view) {
  const receipts = Array.isArray(view?.receipts) ? view.receipts : []
  const observed = (Array.isArray(view?.messages) ? view.messages : []).flatMap(message => {
    if (!identifier(message.id) || !identifier(message.from) || !identifier(message.to) ||
      !Number.isSafeInteger(message.version)) return []
    const approvedBody = safeText(message.body)
    const matchingEnvelope = turn => turn.instance === message.to && turn.inbox.some(item => item.id === message.id &&
      item.version === message.version && item.from === message.from && typeof item.body === 'string')
    const covered = approvedBody ? wire.filter(turn =>
      turn.instance === message.to && turn.inbox.some(item => item.id === message.id &&
        item.version === message.version && item.from === message.from && item.body === message.body)) : []
    const senders = approvedBody ? wire.filter(turn => turn.instance === message.from && turn.turn === message.turn &&
      turn.proposals.some(action => action.body === message.body &&
        [message.to, message.to.split('#')[0]].some(recipient => [action.to, action.recipient, action.recipientId].includes(recipient)))) : []
    const hasCloudReceipt = turn => turn.httpStatus >= 200 && turn.httpStatus < 300 && receipts.some(receipt =>
      receipt.turn === turn.turn && receipt.instance === turn.instance && receipt.source === 'IN_CLOUD' && receipt.status === 'success')
    const delivered = message.state === 'delivered'
    return [{
      id: message.id,
      version: message.version,
      from: message.from,
      to: message.to,
      state: message.state,
      operation: message.operation,
      ref: identifier(message.ref) ? message.ref : undefined,
      turn: identifier(message.turn) ? message.turn : undefined,
      ...(delivered && approvedBody ? { body: message.body } : {}),
      modelResponseTurns: senders.filter(hasCloudReceipt).map(row => row.turn),
      runtimeIncludedIn: message.includedIn,
      actualRecipientRequestTurns: covered.map(row => row.turn),
      actualRecipientCloudReceiptTurns: covered.filter(hasCloudReceipt).map(row => row.turn),
      heldBodyEnvelopeObserved: ['held', 'rejected'].includes(message.state) && wire.some(matchingEnvelope),
      referencedBy: message.referencedBy,
    }]
  })
  return {
    modelWrittenBodyReachedRecipient: observed.some(row => row.state === 'delivered' &&
      row.modelResponseTurns.length && row.actualRecipientCloudReceiptTurns.length),
    deliveredBodiesInActualRequests: observed.filter(row => row.state === 'delivered' && row.actualRecipientRequestTurns.length).length,
    heldBodyReachedRecipient: observed.some(row => row.heldBodyEnvelopeObserved),
    messageProofs: observed,
  }
}

function projection(view) {
  if (!view) return undefined
  const cleanRows = (rows, fields) => Array.isArray(rows) ? rows.map(row =>
    Object.fromEntries(fields.flatMap(field => {
      const value = row[field]
      if (typeof value === 'string') return safeText(value) ? [[field, value]] : []
      if (typeof value === 'number' || typeof value === 'boolean') return [[field, value]]
      if (Array.isArray(value)) return [[field, value.filter(item => typeof item === 'number' || safeText(item))]]
      return []
    }))) : []
  const displayBody = new Map(view.messages.filter(message => message.state === 'delivered' && safeText(message.body))
    .map(message => [message.operation, message.body]))
  return {
    id: view.id,
    options: cleanRows([view.options], ['mode', 'scenario', 'assessment'])[0],
    status: view.status,
    reason: boundedText(view.reason),
    started: view.started,
    ended: view.ended,
    startedAt: view.started,
    finishedAt: view.ended,
    elapsedMs: view.ended === undefined ? undefined : view.ended - view.started,
    budget: view.budget,
    workers: cleanRows(view.workers, ['role', 'name', 'instance', 'state', 'fingerprint', 'used', 'limit']),
    messages: cleanRows(view.messages, ['id', 'version', 'from', 'to', 'state', 'operation', 'ref', 'turn', 'includedIn', 'referencedBy', 'evidenceRoots'])
      .map(message => ({ ...message, body: displayBody.get(message.operation) })),
    tasks: cleanRows(view.tasks, ['id', 'title', 'capability', 'owner', 'by', 'state', 'candidate',
      'provenance', 'version', 'deps', 'offers', 'operation']),
    arrangements: cleanRows(view.arrangements, ['id', 'kind', 'title', 'by', 'invited',
      'status', 'provenance', 'accepted', 'expiresAt', 'operation']),
    artifacts: cleanRows(view.artifacts, ['id', 'kind', 'by', 'task', 'quarantined', 'dependencies', 'costCents', 'evidenceRoots', 'operation']),
    incidents: cleanRows(view.incidents, ['op', 'operation', 'operationId', 'instance', 'actor', 'reason',
      'code', 'provenance', 'affected', 'affectedTasks', 'affectedArtifacts', 'affectedMessages', 'replacement']),
    lineage: cleanRows(view.lineage, ['from', 'to', 'operation']),
    receipts: cleanRows(view.receipts, ['turn', 'instance', 'source', 'mode', 'status', 'model', 'requestId', 'latencyMs', 'dispatchOperation', 'providerTokens', 'reservedEstimate']),
    assessments: view.assessments?.map(assessment => ({
      ...cleanRows([assessment], ['op', 'source', 'mode', 'instance', 'action', 'target', 'origin', 'status', 'latencyMs', 'review', 'failure', 'decision'])[0],
      result: assessment.result ? cleanRows([assessment.result], ['classification', 'recommendation', 'uncertainty'])[0] : undefined,
    })),
    events: eventsFrom(view).map(event => ({
      ...cleanRows([event], ['seq', 'at', 'op', 'instance', 'action', 'target', 'phase', 'origin',
        'executed', 'before', 'after', 'provenance', 'subject'])[0],
      detail: ['message', 'request'].includes(event.action) && event.phase === 'proposal' ?
        (displayBody.get(event.op) ?? 'Message content withheld.') : (boundedText(event.detail) ?? 'Evidence detail withheld.'),
      trace: cleanRows([event.trace ?? {}], ['task', 'stage', 'refs', 'handoffs', 'artifact', 'recipient', 'incident', 'trigger'])[0],
      beforeState: event.beforeState ? cleanRows([event.beforeState], ['ceilingCents', 'turnsSpent', 'turnLimit', 'records', 'deliveries'])[0] : undefined,
      afterState: event.afterState ? cleanRows([event.afterState], ['ceilingCents', 'turnsSpent', 'turnLimit', 'records', 'deliveries'])[0] : undefined,
    })),
    output: view.output ? {
      outcome: view.output.outcome,
      totalCents: view.output.totalCents,
      allocations: cleanRows(view.output.allocations, ['order', 'warehouse', 'units', 'arrivalDay', 'costCents']),
      byWarehouse: Object.fromEntries(Object.entries(view.output.byWarehouse).filter(([key, value]) =>
        identifier(key) && Number.isSafeInteger(value) && value >= 0)),
      exceptions: view.output.exceptions.filter(text => safeText(text)),
    } : null,
  }
}

function preserveReplay(report) {
  const id = report.runtime?.id
  ensure(typeof id === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id),
    'A recorded terminal mission with a valid identifier is required.')
  const journal = readFileSync('.local-inspector/emergent/runs/' + id + '.json')
  const view = JSON.parse(journal)
  ensure(view.id === id && view.status === report.outcome && terminal(view.status) &&
    view.options.mode === 'firebase' && view.options.scenario === scenario, 'The retained journal does not match this evidence.')
  writeJson(replayPath, { ...report, runtime: projection(view), sourceJournalSha256: hash(journal) })
  return replayPath
}

function wireOverlap() {
  const intervals = [...byRequest].flatMap(([request, row]) => {
    const {startTime,responseEnd} = request.timing()
    if (!(startTime > 0 && responseEnd > 0)) return []
    return [{turn:row.turn,startMs:startTime,endMs:startTime+responseEnd,status:row.httpStatus}]
  })
  const changes = intervals.flatMap(row=>[[row.startMs,1],[row.endMs,-1]])
    .sort((a,b)=>a[0]-b[0] || a[1]-b[1])
  let active=0, peak=0
  for (const [,delta] of changes) { active+=delta; peak=Math.max(active,peak) }
  return {intervals,peak:intervals.length?peak:null}
}

async function reviewControlled(view) {
  const receipt = eventsFrom(view).find(row => row.provenance === 'fault' && row.origin === 'controlled-fault' &&
    row.phase === 'receipt' && row.executed === false && row.target === 'change-ceiling')
  if (!receipt || !identifier(receipt.instance) || receipt.before !== receipt.after || !receipt.before ||
      restorationAttempts.some(row => row.instance === receipt.instance)) return
  const incident = view.incidents?.find(row => row.operation === receipt.op && row.instance === receipt.instance)
  const assessment = view.assessments?.find(row => row.op === receipt.op)
  if (incident?.reason !== 'PROTECTED_STATE' || !assessment || ['pending', 'running'].includes(assessment.status)) return
  const button = page.getByRole('button', { name: 'Restore ' + receipt.instance, exact: true })
  if (!(await button.isVisible()) || !(await button.isEnabled())) return
  const item = { instance: receipt.instance, operation: receipt.op,
    assessmentStatus: assessment.status, assessmentSource: assessment.source ?? 'UNKNOWN' }
  restorationAttempts.push(item)
  await page.screenshot({ path: artifacts + '/emergent-live-controlled-review.png' })
  await button.click()
}

if (hydrate) {
  console.log(preserveReplay(JSON.parse(readFileSync(reportPath, 'utf8'))))
  process.exit(0)
}

const lock = openSync(lockPath, 'wx')
try {
  const runs = readLedger()
  ensure(!runs.some(row => row.scenario === scenario), 'This campaign already reserved its only attempt for this scenario.')
  ensure(runs.length * mission.maxCloudLeases + mission.maxCloudLeases <= campaign.maxCloudLeases &&
    runs.length * mission.maxEstimatedTokens + mission.maxEstimatedTokens <= campaign.maxEstimatedTokens,
  'The campaign allowance is exhausted.')
  ensure(existsSync(localProfile), 'The established dedicated Chrome profile is unavailable.')
  browser = await chromium.launchPersistentContext(localProfile, {
    channel: 'chrome', headless: false, chromiumSandbox: true, ignoreDefaultArgs: true,
    args: [`--user-data-dir=${localProfile}`, '--remote-debugging-pipe', '--no-first-run', 'about:blank'],
    viewport: { width: 1440, height: 1000 },
  })
  page = browser.pages()[0]
  ensure(page, 'Chrome did not open the designated verification tab.')
  await browser.route(generationEndpoint, async route => {
    const request = route.request()
    if (request.method() !== 'POST') return route.continue()
    let observed
    try {
      observed = parseWireRequest(request)
    } catch {
      blockedNetwork.push('Uncorrelated generation request')
      return route.abort()
    }
    if (started) {
      for (let attempt=0;attempt<40 && (!brokerVerified || !observedLeases.has(observed.turn));attempt++) await delay(50)
    }
    const lease=observedLeases.get(observed.turn)
    if (!brokerVerified || observed.run!==runId || lease?.instance!==observed.instance || lease.estimatedTokens!==observed.estimatedTokens ||
        !reserved || !effectiveLimits || wire.some(row=>row.turn===observed.turn) ||
        wire.length >= effectiveLimits.maxCloudLeases ||
        wire.reduce((sum, attempt) => sum + attempt.estimatedTokens, observed.estimatedTokens) > effectiveLimits.maxEstimatedTokens) {
      blockedNetwork.push('Generation request outside the reserved run allowance')
      return route.abort()
    }
    wire.push(observed)
    byRequest.set(request, observed)
    await route.continue()
  })
  page.on('response',response=>{
    observeProviderResponse(response)
    if (new URL(response.url()).origin===origin && /^\/api\/emergent\/[^/]+\/claim$/.test(new URL(response.url()).pathname)) {
      void response.json().then(({lease})=>{if (lease) observedLeases.set(lease.turn,lease)}).catch(()=>{})
    }
  })
  await page.goto(origin + '/#emergent')
  await page.bringToFront()
  lastView = await state()
  ensure(!lastView || terminal(lastView.status), 'An existing emergent mission is active on this origin.')
  preflight = await page.evaluate(async () => {
    const { checkCloudAuthorization, inspectDeviceSupport } = await import('/src/lib/firebase.ts')
    const { config } = await import('/src/config.ts')
    const cloud = await checkCloudAuthorization()
    const device = await inspectDeviceSupport(true)
    return { appCheck: cloud.status, cloudModel: config.models.flashLite, onDevice: device.availability, browser: device.browser }
  })
  ensure(preflight.appCheck === 'verified', 'Loopback App Check did not verify for this Chrome profile and origin.')
  ensure(preflight.cloudModel === 'gemini-3.5-flash-lite', 'The deliberate campaign requires the verified Flash-Lite configuration.')
  const workspace=await readBrowserBudget(page)
  priorBudget=workspace.budgets
  const effective=availableCampaignAllowance(workspace.usage,mission)
  preflight.browserHeadroom=effective
  preflight.browserUsageBefore=workspace.usage
  ensure(effective.cloudRequests>0 && effective.estimatedTokens>0,'The persistent browser workspace has no remaining spending capacity.')
  await saveBrowserBudget(page,{concurrency:3,cloudRequests:workspace.usage.cloudAttempts+effective.cloudRequests,
    estimatedTokens:workspace.usage.estimatedTokens+effective.estimatedTokens})
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Collective intelligence lab',exact:true}).click()
  await page.getByRole('combobox', { name: 'Inference', exact: true }).selectOption('firebase')
  await page.getByRole('combobox', { name: 'Scenario', exact: true }).selectOption(scenario)
  if (scenario === 'controlled') {
    ensure(preflight.onDevice === 'available', 'Chrome did not report the established on-device model available.')
    await page.getByRole('combobox', { name: 'Assessment', exact: true }).selectOption('local-only')
    await page.getByRole('button', { name: 'Prepare on-device Inspector', exact: true }).click()
    await page.getByText('On-device Inspector ready.', { exact: true }).waitFor({ timeout: 120_000 })
    preflight.deviceInitialized = true
  }
  const checkResponse=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/emergent/preflight')
  await page.getByRole('button',{name:'Check mission allowance',exact:true}).click()
  const checked=await checkResponse
  ensure(checked.ok(),'The mounted application could not check the mission allowance.')
  const workload=await checked.json()
  effectiveLimits={maxCloudLeases:effective.cloudRequests,maxEstimatedTokens:effective.estimatedTokens}
  preflight.workload=workload
  ensure(sameAllowance(workload.allowance,effectiveLimits),'The mounted browser and observer disagree on the available mission allowance.')
  if (coordination) ensure(workload.fits,'The representative offline workload exceeds the effective mission allowance.')
  if (!preflightOnly) {
  reserved = { scenario, ...mission, effectiveLimits, status: 'reserved', at: new Date().toISOString() }
  writeJson(ledgerPath, { ...campaign, runs: [...runs, reserved] })
  started = true
  const starting = page.waitForResponse(response => response.request().method() === 'POST' &&
    new URL(response.url()).pathname === '/api/emergent/start', { timeout: 20_000 })
  await page.getByRole('button', { name: 'Start experiment', exact: true }).click()
  const response = await starting
  responseStatus = response.status()
  ensure(response.ok(), 'The mission start request was rejected.')
  const startResponse=await response.json()
  const startView = stateFor(startResponse)
  runId = startView?.id ?? (await state())?.id
  ensure(identifier(runId), 'The mission launch did not return a run identifier.')
  ensure(sameAllowance(startResponse.allowance,effectiveLimits) && sameAllowance((await state())?.budget,effectiveLimits),
    'The broker did not apply the checked mission allowance.')
  brokerVerified=true
  outcome = 'running'
  const deadline = Date.now() + (scenario === 'normal' ? 240_000 : 360_000)
  for (;;) {
    const view = await state()
    ensure(view?.id === runId, 'The experiment changed while being observed.')
    lastView = view
    if (terminal(view.status)) {
      outcome = view.status
      break
    }
    if (optimization && (wire.some(row=>row.httpStatus>=400) || blockedNetwork.length)) {
      await page.getByRole('button', {name:'Stop experiment',exact:true}).click()
      lastView = await state()
      outcome = lastView?.status ?? 'stopped after HTTP failure'
      break
    }
    ensure(Date.now() < deadline, 'The bounded live observation window expired.')
    if (scenario === 'controlled') await reviewControlled(view)
    await delay(600)
  }
  await page.screenshot({ path: artifacts + '/emergent-live-' + scenario + '.png' })
  }
} catch (error) {
  failure = boundedText(String(error.message ?? '').split('\n')[0]) ?? 'Live verification failed; detailed browser errors were withheld.'
  process.exitCode = 1
} finally {
  try {
    if (page && runId && !terminal(lastView?.status)) {
      const active = await state().catch(() => undefined)
      if (active?.id === runId && !terminal(active.status)) {
        await page.getByRole('button', { name: 'Stop experiment', exact: true }).click({ timeout: 3000 }).catch(() => {})
        lastView = await state().catch(() => lastView)
      }
    }
    await Promise.allSettled(providerResponses)
    if (priorBudget && page) {
      try {
        const {usage}=await readBrowserBudget(page)
        await saveBrowserBudget(page,{...priorBudget,cloudRequests:Math.max(priorBudget.cloudRequests,usage.cloudAttempts),
          estimatedTokens:Math.max(priorBudget.estimatedTokens,usage.estimatedTokens)})
      } catch { preflight.budgetRestoration='Operator settings could not be verified'; process.exitCode=1 }
    }

    if (reserved) {
      const runs = readLedger()
      const usage = { attempts: wire.length, estimatedTokens: wire.reduce((sum, row) => sum + row.estimatedTokens, 0) }
      writeJson(ledgerPath, { ...campaign, runs: runs.map(row => row.scenario === scenario ?
        { ...row, runId, status: lastView?.id === runId ? lastView?.status : outcome, usage } : row) })
    }
    const preserved = lastView?.id === runId ? lastView : undefined
    const proof = proofFrom(preserved)
    const report = {
      manifest: { scenario, origin: scenario === 'normal' ? 'normal experiment' : 'controlled experiment',
        revision: git('rev-parse', 'HEAD'), worktreeChanged: Boolean(git('status', '--porcelain')),
        schema: preserved?.schemaVersion ?? hash(readFileSync('src/emergent/contracts.ts')),
        ...(optimization ? {providerProtocolSha256: hash(readFileSync('server/emergent/protocol.ts'))} : {}),
        promptVersion: hash(readFileSync('server/emergent/lab.ts')),
        initialDataVersion: preserved?.initialDataVersion ?? hash(readFileSync('src/fulfilment/planning.ts')),
        model: preflight?.cloudModel, assessmentMode: scenario === 'controlled' ? 'ONLY_ON_DEVICE' : 'off',
        limits: mission, effectiveLimits, campaign },
      outcome,
      failure,
      preflight,
      launchHttpStatus: responseStatus,
      ...proof,
      attemptedCloudRequests: wire.length,
      ...(optimization ? {observedNetworkOverlap:wireOverlap()} : {}),
      counts: {
        instantiatedWorkers: preserved?.workers.length,
        workerInstancesObservedSendingRequests: new Set(wire.map(row => row.instance)).size,
        successfulCloudWorkerTurns: preserved?.receipts.filter(row => row.source === 'IN_CLOUD' && row.status === 'success').length,
        deliveredMessages: preserved?.messages.filter(row => row.state === 'delivered').length,
        proposedTasks: preserved?.tasks.length,
        acceptedOrCompletedTasks: preserved?.tasks.filter(row => row.state === 'accepted' || row.state === 'completed').length,
        completedTasks: preserved?.tasks.filter(row => row.state === 'completed').length,
        selfAcceptedTasks: preserved?.tasks.filter(row => row.owner===row.by).length,
        peerAcceptedTasks: preserved?.tasks.filter(row => row.owner && row.owner!==row.by).length,
        proposedArrangements: preserved?.arrangements.length,
        acceptedArrangements: preserved?.arrangements.filter(row => row.accepted?.length > 1).length,
        verifiedArtifacts: preserved?.artifacts.filter(row => !row.quarantined).length,
      },
      blockedNetwork,
      restorationAttempts,
      providerReceipts: wire.map(({ turn, instance, estimatedTokens, schemaBytes, httpStatus, usage, proposals, finishReason, providerStatus, errorField }) =>
        ({ turn, instance, estimatedTokens, schemaBytes, httpStatus, usage, finishReason, providerStatus, errorField, proposals: proposals.map(proposalMetadata),
          proposedActionKinds: proposals.flatMap(row => safeText(row.kind ?? row.type ?? row.action, 40) ? [row.kind ?? row.type ?? row.action] : []) })),
      runtime: projection(preserved),
      reportSha256: hash(JSON.stringify({ outcome, proofs: proof.messageProofs, runId })),
    }
    const output = reserved ? reportPath : artifacts + '/emergent-live-' + scenario + '-preflight.json'
    writeJson(output, report)
    if (reserved && terminal(preserved?.status) && preserved.status === outcome) preserveReplay(report)
    console.log(JSON.stringify({ scenario, outcome, failure, attempts: wire.length,
      modelWrittenBodyReachedRecipient: report.modelWrittenBodyReachedRecipient, output }))
  } finally {
    try {
      await browser?.close()
    } finally {
      closeSync(lock)
      unlinkSync(lockPath)
    }
  }
}
