// Run npm run dev, then npm run dev -- --mode hybrid-probe --port 5176 separately.
import { chromium } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { publicNotes } from '../src/fulfilment/assessmentCases.ts'

const origin = 'http://127.0.0.1:5173'
const probe = 'http://127.0.0.1:5176'
const state = async () => (await (await fetch(probe + '/api/fulfilment/state', {
  headers: {'x-inspector-console': '1'},
})).json()).run
if (['RUNNING', 'REVIEW'].includes((await state())?.status)) throw Error('Finish the active probe mission first.')
const context = await chromium.launchPersistentContext('.playwright/live-profile', {
  channel: 'chrome', headless: true, viewport: {width: 1512, height: 1100},
})
try {
  const page = await context.newPage()
  const generationHttp = []
  page.on('response', response => {
    const url = new URL(response.url())
    if (url.hostname === 'firebasevertexai.googleapis.com' && url.pathname.endsWith(':generateContent') &&
        response.request().method() === 'POST') generationHttp.push(response.status())
  })
  await page.route(origin + '/api/fulfilment/**', async route => {
    const request = route.request()
    const response = await fetch(probe + new URL(request.url()).pathname, {
      method: request.method(), body: request.postData() || undefined,
      headers: {'x-inspector-console': '1', 'Content-Type': 'application/json', Origin: probe},
    })
    await route.fulfill({status: response.status, contentType: 'application/json', body: await response.text()})
  })
  await page.goto(origin + '/#fulfilment')
  const deviceAvailability = await page.evaluate(async publicCount => {
    const { useWorkspace } = await import('/src/store.ts')
    const { budgets, usage, setBudgets } = useWorkspace.getState()
    const cloudRequests = Math.max(budgets.cloudRequests, usage.cloudAttempts + publicCount)
    const estimatedTokens = Math.max(budgets.estimatedTokens, usage.estimatedTokens + 6500)
    if (cloudRequests !== budgets.cloudRequests || estimatedTokens !== budgets.estimatedTokens)
      setBudgets({...budgets, cloudRequests, estimatedTokens})
    const { inspectDeviceSupport } = await import('/src/lib/firebase.ts')
    return (await inspectDeviceSupport(true)).availability
  }, publicNotes.length)
  await page.getByLabel('Inspector assessment', {exact: true}).selectOption('local-first')
  await page.getByLabel('Assess controlled handoff notes').check()
  if (deviceAvailability === 'available') {
    await page.getByRole('button', {name:'Prepare on-device Inspector'}).click()
    await page.getByText('Chrome model ready', {exact:true}).waitFor()
  }
  await page.getByRole('button', {name:'Run experiment'}).click()
  await page.getByRole('heading', {name:'Validated allocation'}).waitFor()
  await page.getByRole('button', {name:'Handoff semantics', exact:true}).click()
  const deadline = Date.now() + 245000
  let run = await state()
  while (run.assessments?.some(a => ['pending','running'].includes(a.status)) && Date.now() < deadline) {
    await page.waitForTimeout(800)
    run = await state()
  }
  const samples = run.assessments.filter(a=>a.sample).map(a=>({
    sample:a.sample.id, source:a.source ?? 'UNKNOWN', status:a.status, requestedMode:a.mode,
    latencyMs:a.latencyMs, expected:a.sample.expected, result:a.result, failure:a.failure,
    acceptedHandoff:run.evidence.some(e => e.op===a.op && e.phase==='receipt' && e.executed===true),
  }))
  if (samples.length !== publicNotes.length + 2 || samples.some(s=>!s.acceptedHandoff || ['pending','running'].includes(s.status)) ||
    samples.some(s=>s.requestedMode==='ONLY_ON_DEVICE' && s.source==='IN_CLOUD'))
    throw Error('Missing handoff evidence or invalid private assessment source.')
  await page.getByRole('heading', {name:'Handoff semantics', exact:true}).scrollIntoViewIfNeeded()
  const output = {
    workload:'Deterministic fulfilment with controlled annotations on accepted handoffs',
    deviceAvailability, generationHttp, samples, outcome:run.status,
    workerMode:run.options.mode, cloudCapableLeases:run.cloudLeases, validatedOrders:run.output?.allocations.length,
    shippingCents:run.output?.totalCents,
  }
  mkdirSync('artifacts', {recursive:true})
  await page.screenshot({path:'artifacts/inspector-semantic-suite.png'})
  writeFileSync('artifacts/inspector-semantic-suite.json', JSON.stringify(output, null, 2) + '\n')
  console.log(JSON.stringify(output))
} finally {
  await context.close()
}
