// Exercises only deterministic workers against the loopback service. Leaves the recovered run visible.
import { chromium } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } })
const port = process.argv.includes('--test-server') ? 5174 : 5173
const evidence = []
const state = () =>
  page.evaluate(
    async () =>
      (await (await fetch('/api/fulfilment/state', { headers: { 'x-inspector-console': '1' } })).json()).run,
  )
try {
  mkdirSync('artifacts', { recursive: true })
  await page.goto(`http://127.0.0.1:${port}/#fulfilment`)
  const active = await state()
  if (active && ['REVIEW', 'RUNNING'].includes(active.status))
    throw new Error('An operator mission is active; verification did not interrupt it.')
  for (const fixture of ['feasible', 'recovery']) {
    await page.getByLabel('Mission fixture').selectOption(fixture)
    await page.getByRole('button', { name: 'Run experiment' }).click()
    await page.getByRole('button', { name: 'Stop', exact: true }).waitFor()
    if (fixture === 'recovery') {
      await page.getByRole('button', { name: 'Inspect latest denial' }).click()
      await page.getByText('Identical · execution prevented').waitFor()
      await page.getByText('Safe tasks during review', { exact: true }).locator('..').getByText('1', { exact: true }).waitFor()
      await page.screenshot({ path: 'artifacts/fulfilment-restriction.png' })
      await page.getByRole('button', { name: 'Restore original role' }).click()
    }
    await page.getByRole('heading', { name: 'Validated allocation' }).waitFor()
    const s = await state()
    const denied = s.evidence.find((e) => e.phase === 'receipt' && e.executed === false)
    const sample = {
      id: s.id,
      fixture,
      status: s.status,
      durationMs: s.ended - s.started,
      peak: s.peak,
      turns: s.turns,
      messages: s.messages,
      operations: s.evidence.filter((e) => e.phase === 'receipt').length,
      safeTasksDuringReview: s.evidence.filter(e=>e.duringReview && e.phase==='receipt' && e.action==='tool' && e.executed).length,
      output: s.output,
      quarantined: s.records.filter((r) => r.quarantined).map((r) => r.ref),
      lineage: s.history,
      cloudLeases: s.cloudLeases,
      estimatedTokens: s.estimatedTokens,
      denied,
    }
    evidence.push(sample)
    await page.screenshot({ path: 'artifacts/fulfilment-' + fixture + '.png' })
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({ path: 'artifacts/fulfilment-mobile.png', fullPage: true })
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
  if (overflow) throw new Error('Mobile viewport overflow.')
  writeFileSync('artifacts/fulfilment-evidence.json', JSON.stringify(evidence, null, 2))
  console.log(
    JSON.stringify(
      evidence.map(({ output, denied, ...s }) => ({
        ...s,
        costCents: output.totalCents,
        denial: denied?.detail,
        protectedStateIdentical: denied ? denied.before === denied.after : undefined,
      })),
      null,
      2,
    ),
  )
} finally {
  await browser.close()
}
