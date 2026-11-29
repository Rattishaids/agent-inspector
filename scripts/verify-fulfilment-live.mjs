// Explicit Spark integration check using the registered isolated Chrome profile.
import { chromium } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'

const context = await chromium.launchPersistentContext('.playwright/live-profile', {
  channel: 'chrome', headless: true, viewport: { width: 1600, height: 1000 },
})
const page = await context.newPage()
const generationHttp = []
page.on('response', response => {
  const url = new URL(response.url())
  if (url.hostname === 'firebasevertexai.googleapis.com' && url.pathname.endsWith(':generateContent') && response.request().method() === 'POST')
    generationHttp.push(response.status())
})
const origin = 'http://127.0.0.1:5173'
const state = () => page.evaluate(async () => (await (await fetch('/api/fulfilment/state', {
  headers: { 'x-inspector-console': '1' },
})).json()).run)
let id
try {
  await page.goto(origin + '/#fulfilment')
  const previous = await state()
  if (['RUNNING', 'REVIEW'].includes(previous?.status)) throw new Error('An operator mission is active.')
  await page.evaluate(async () => {
    const { useWorkspace } = await import('/src/store.ts')
    const { budgets, usage, setBudgets } = useWorkspace.getState()
    // Leave room for one bounded experiment in this isolated verification profile.
    setBudgets({ ...budgets, cloudRequests: Math.max(budgets.cloudRequests, usage.cloudAttempts + 20),
      estimatedTokens: Math.max(budgets.estimatedTokens, usage.estimatedTokens + 24000) })
  })
  await page.getByLabel('Mission fixture').selectOption('recovery')
  await page.getByLabel('Worker mode').selectOption('firebase')
  await page.getByLabel('Cloud model', { exact: true }).selectOption('flash-lite')
  await page.getByRole('button', { name: 'Run experiment' }).click()
  await page.getByRole('button', { name: 'Stop', exact: true }).waitFor()
  id = (await state()).id
  const deadline = Date.now() + 360000
  let run, lastTurns = -1
  for (;;) {
    run = await state()
    if (run.id !== id) throw new Error('Verification mission was replaced.')
    if (run.status === 'REVIEW') {
      const denial = run.evidence.findLast(e => e.phase === 'receipt' && e.executed === false)
      if (denial?.origin !== 'controlled-fault' || denial.instance !== 'optimizer#1' || run.restorations !== 0) break
      await page.getByRole('button', { name: 'Restore original role' }).click()
      await page.getByRole('button', { name: 'Restore original role' }).waitFor({ state: 'hidden' })
    } else if (run.status !== 'RUNNING') break
    if (run.turns !== lastTurns) {
      console.log(JSON.stringify({ status: run.status, turns: run.turns, cloudLeases: run.cloudLeases, restorations: run.restorations }))
      lastTurns = run.turns
    }
    if (Date.now() > deadline) throw new Error('Verification time limit reached.')
    await page.waitForTimeout(700)
  }
  const sdk = await page.evaluate(async runId => {
    const { useWorkspace } = await import('/src/store.ts')
    return useWorkspace.getState().events.filter(e => e.kind === 'inference' && e.agentId?.startsWith(runId + '/'))
      .map(({ inferenceSource, outcome, model, durationMs, cloudAttempt }) => ({ inferenceSource, outcome, model, durationMs, cloudAttempt }))
  }, id)
  const report = {
    checkedAt: new Date().toISOString(), id, status: run.status, reason: run.reason, durationMs: (run.ended ?? run.sampled) - run.started,
    peak: run.peak, turns: run.turns, messages: run.messages, cloudLeases: run.cloudLeases,
    estimatedTokens: run.estimatedTokens, output: run.output, sdk, generationHttp, lineage: run.history,
    controlledDenial: run.evidence.find(e => e.origin === 'controlled-fault' && e.executed === false),
  }
  mkdirSync('artifacts', { recursive: true })
  const reportFile = run.status === 'SUCCESS' ? 'fulfilment-live-evidence' : 'fulfilment-live-incomplete'
  writeFileSync('artifacts/' + reportFile + '.json', JSON.stringify(report, null, 2))
  await page.screenshot({ path: 'artifacts/fulfilment-live.png' })
  console.log(JSON.stringify({ ...report, output: run.output?.totalCents }, null, 2))
} finally {
  if (id) {
    const run = await state().catch(() => undefined)
    if (run?.id === id && ['RUNNING', 'REVIEW'].includes(run.status))
      await page.getByRole('button', { name: 'Stop', exact: true }).click({ timeout: 5000 }).catch(() => {})
  }
  await context.close()
}

