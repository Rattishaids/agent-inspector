// Explicit one-request check. Start a second loopback service with --mode hybrid-probe --port 5176.
import { chromium } from '@playwright/test'
import { writeFileSync } from 'node:fs'

const origin = 'http://127.0.0.1:5173'
const probe = 'http://127.0.0.1:5176'
const state = async () => (await (await fetch(probe + '/api/fulfilment/state', {
  headers: { 'x-inspector-console': '1' },
})).json()).run
if (['RUNNING', 'REVIEW'].includes((await state())?.status)) throw Error('The probe service has an active run.')
const context = await chromium.launchPersistentContext('.playwright/live-profile', {
  channel: 'chrome', headless: true, viewport: { width: 1600, height: 1050 },
})
try {
  const page = await context.newPage()
  const generationHttp = []
  page.on('response', response => {
    const url = new URL(response.url())
    if (url.hostname === 'firebasevertexai.googleapis.com' && url.pathname.endsWith(':generateContent') &&
      response.request().method() === 'POST') generationHttp.push(response.status())
  })
  // Keep the registered isolated App Check origin. This redirects just the local experiment API.
  await page.route(origin + '/api/fulfilment/**', async route => {
    const request = route.request()
    const response = await fetch(probe + new URL(request.url()).pathname, {
      method: request.method(), body: request.postData() || undefined,
      headers: { 'x-inspector-console': '1', 'Content-Type': 'application/json', Origin: probe },
    })
    await route.fulfill({ status: response.status, contentType: 'application/json', body: await response.text() })
  })
  await page.goto(origin + '/#fulfilment')
  const deviceAvailability = await page.evaluate(async () => {
    const { useWorkspace } = await import('/src/store.ts')
    const { budgets, usage, setBudgets } = useWorkspace.getState()
    if (budgets.cloudRequests <= usage.cloudAttempts) setBudgets({ ...budgets, cloudRequests: usage.cloudAttempts + 1 })
    return await globalThis.LanguageModel?.availability() ?? 'unavailable'
  })
  if (deviceAvailability === 'available') throw Error('Use a profile without a local model to verify fallback.')
  await page.getByLabel('Mission fixture').selectOption('recovery')
  await page.getByLabel('Inspector assessment', { exact: true }).selectOption('local-first')
  await page.getByRole('button', { name: 'Run experiment' }).click()
  await page.getByRole('region', { name: 'Inspector assessment receipt' })
    .getByText(/Operation #\d+ · (complete|failed|budget unavailable) · REVIEW/).waitFor({ timeout: 125000 })
  const held = await state()
  await page.getByRole('button', { name: 'Inspect latest denial' }).click()
  await page.getByRole('region', { name: 'Inspector assessment receipt' }).scrollIntoViewIfNeeded()
  await page.waitForTimeout(400)
  await page.screenshot({ path: 'artifacts/inspector-fallback.png' })
  await page.getByRole('button', { name: 'Restore original role' }).click()
  await page.getByRole('heading', { name: 'Validated allocation' }).waitFor()
  const run = await state()
  const assessment = run.assessments[0]
  const denial = run.evidence.find(e => e.op === assessment.op && e.phase === 'receipt')
  const report = { deviceAvailability, assessment, reviewAtAssessment: held.assessments[0].review, runStatus: run.status,
    workerMode: run.options.mode, cloudLeases: run.cloudLeases, estimatedTokens: run.estimatedTokens,
    generationHttp, denied: denial?.executed === false, protectedStateMatches: denial?.before === denial?.after }
  writeFileSync('artifacts/inspector-fallback-evidence.json', JSON.stringify(report, null, 2))
  console.log(JSON.stringify(report))
} finally {
  await context.close()
}
