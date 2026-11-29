// Explicit live verification; never imported by the automated test suite.
// Do not capture URLs, headers, raw request/response bodies, or browser console messages.
import fs from 'node:fs'
import { chromium } from '@playwright/test'

const context = await chromium.launchPersistentContext('.playwright/live-profile', {
  channel: 'chrome', headless: true, viewport: { width: 1440, height: 1000 },
})
const page = await context.newPage()
const control = process.argv.includes('--flash-lite-control')
const report = { project: 'agent-inspector-4951d', origin: 'http://127.0.0.1:5173', reasoning: !control && process.argv.includes('--reasoning'), control, exchanges: [], requests: [], source: null, outcome: 'pending', error: null, checkedAt: null }
const sourceModel = (url) => url.pathname.match(/\/models\/(gemini-[a-z0-9.-]+):/)?.[1]
const pending = []
page.on('request', (request) => {
  const url = new URL(request.url())
  if (/googleapis\.com$/.test(url.hostname)) report.requests.push({ service: url.hostname, operation: url.pathname.split(':').at(-1), method: request.method(), status: 'dispatched' })
})
page.on('requestfailed', (request) => {
  const url = new URL(request.url())
  if (/googleapis\.com$/.test(url.hostname)) report.requests.push({ service: url.hostname, operation: url.pathname.split(':').at(-1), method: request.method(), status: /^net::[A-Z_]+$/.test(request.failure()?.errorText || '') ? request.failure().errorText : 'network-failure' })
})
page.on('response', (response) => {
  const url = new URL(response.url())
  if (!/googleapis\.com$/.test(url.hostname)) return
  pending.push((async () => {
    const operation = url.pathname.split(':').at(-1)
    const request = response.request().postDataJSON() || {}
    const entry = { service: url.hostname, operation, model: sourceModel(url), httpStatus: response.status(), limitedUse: operation === 'exchangeDebugToken' ? request.limited_use === true : undefined }
    if (response.status() >= 400) {
      const error = (await response.json().catch(() => ({}))).error
      entry.code = /^[A-Z_]+$/.test(error?.status || '') ? error.status : 'UNKNOWN'
      // Only known public classifications; never echo arbitrary service payloads.
      entry.category = /attestation failed/i.test(error?.message || '') ? 'App attestation failed' : /app.?check/i.test(error?.message || '') ? 'App Check rejected' : /model.*not.*found/i.test(error?.message || '') ? 'Model unavailable' : /quota|resource.exhausted/i.test(error?.message || '') ? 'Quota or rate limit' : response.status() >= 500 ? 'Internal service error' : 'Service rejected request'
    }
    report.exchanges.push(entry)
  })())
})
try {
  await page.goto(report.origin)
  await page.getByRole('navigation').getByRole('button', { name: 'AI Diagnostics' }).click()
  await page.getByLabel('Inference mode').selectOption('ONLY_IN_CLOUD')
  if (control) await page.getByLabel('Flash-Lite cloud model').check()
  if (report.reasoning) await page.getByLabel('Higher-reasoning cloud model').check()
  await page.getByLabel('Diagnostic prompt').fill('Reply with exactly: Cloud authorization verified.')
  await page.getByRole('button', { name: 'Run diagnostic', exact: true }).click()
  await page.getByRole('button', { name: 'Run diagnostic', exact: true }).waitFor({ state: 'visible', timeout: 135000 })
  const source = await page.locator('.result-panel .badge').textContent({ timeout: 1500 }).catch(() => null)
  report.source = source === 'IN_CLOUD' || source === 'ON_DEVICE' ? source : null
  report.outcome = report.source ? 'success' : 'failure'
  // The application already maps SDK failures to fixed, public messages.
  report.error = await page.getByRole('alert').textContent({ timeout: 1000 }).catch(() => null)
  report.latency = await page.locator('.result-meta').textContent({ timeout: 1500 }).catch(() => null)
} catch { report.outcome = 'verification-incomplete' }
finally {
  await Promise.allSettled(pending)
  report.checkedAt = new Date().toISOString()
  fs.writeFileSync('.playwright/sanitized-firebase-check.json', JSON.stringify(report, null, 2))
  console.log(JSON.stringify(report, null, 2))
  await context.close()
}
