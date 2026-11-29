// Explicit operator-authorized live verification. Never part of automated tests.
// The SDK may log a debug token in this browser's DevTools; this script never prints or writes it.
import fs from 'node:fs'
import { chromium } from '@playwright/test'

const context = await chromium.launchPersistentContext('.playwright/live-profile', {
  channel: 'chrome', headless: process.argv.includes('--headless'), devtools: !process.argv.includes('--headless'),
  viewport: { width: 1440, height: 1000 },
})
const page = await context.newPage()
const report = { project: 'agent-inspector-4951d', cloud: null, local: null, availability: null }
const save = () => fs.writeFileSync('.playwright/live-verification.json', JSON.stringify(report, null, 2))
async function run(mode) {
  await page.getByLabel('Inference mode').selectOption(mode)
  await page.getByRole('button', { name: 'Run diagnostic', exact: true }).click()
  await page.getByRole('button', { name: 'Run diagnostic', exact: true }).waitFor({ state: 'visible', timeout: 70000 })
  const error = await page.getByRole('alert').textContent().catch(() => null)
  const output = await page.locator('.result-panel .badge').textContent().catch(() => null)
  const result = { requestedMode: mode, inferenceSource: output || 'UNKNOWN', outcome: output ? 'success' : 'failed', message: error, checkedAt: new Date().toISOString() }
  if (mode === 'ONLY_IN_CLOUD') report.cloud = result; else report.local = result
  save(); console.log(JSON.stringify(result))
}
try {
  await page.goto('http://127.0.0.1:5173/')
  await page.getByRole('navigation').getByRole('button', { name: 'AI Diagnostics' }).click()
  await page.getByLabel('Inference mode').waitFor()
  report.availability = await page.locator('.device-readiness').textContent()
  await run('ONLY_IN_CLOUD')
  await page.getByLabel('Inference mode').selectOption('ONLY_ON_DEVICE')
  await page.getByRole('button', { name: 'Download local model', exact: true }).click()
  await page.getByRole('button', { name: 'Download local model', exact: true }).waitFor({ state: 'visible', timeout: 60000 }).catch(() => {})
  await run('ONLY_ON_DEVICE')
  console.log('Verification browser ready. Commands on stdin: cloud, local, close. Register the SDK token directly from this browser’s DevTools if App Check rejects the request.')
  if (process.argv.includes('--headless')) await context.close()
  else {
    process.stdin.setEncoding('utf8')
    process.stdin.on('data', async (value) => { const command = value.trim(); if (command === 'cloud') await run('ONLY_IN_CLOUD'); if (command === 'local') await run('ONLY_ON_DEVICE'); if (command === 'close') { await context.close(); process.exit() } })
    await new Promise((resolve) => context.on('close', resolve))
  }
} catch (error) { console.log('Live verification did not complete:', error instanceof Error ? error.message.replace(/AIza[\w-]+/g, '[redacted]') : 'Unknown error'); save(); await context.close(); process.exitCode = 1 }
