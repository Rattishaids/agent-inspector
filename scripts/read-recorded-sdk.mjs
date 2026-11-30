// Explicitly read a known localhost run from the dedicated Chrome profile's audit database.
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from '@playwright/test'

const [snapshot, output, origin = 'http://127.0.0.1:5183'] = process.argv.slice(2)
const run = JSON.parse(readFileSync(snapshot, 'utf8'))
const url = new URL(origin)
if (url.origin !== origin || url.protocol !== 'http:' || url.hostname !== '127.0.0.1') throw Error('Use the run’s exact loopback origin.')
if (run.status !== 'SUCCESS' || run.options.mode !== 'firebase') throw Error('A successful live snapshot is required.')
const profile = resolve('D:/AgentInspectorDeviceLab/chrome-profile')
const browser = await chromium.launchPersistentContext(profile, {
  channel: 'chrome', headless: false, chromiumSandbox: true, ignoreDefaultArgs: true,
  args: [`--user-data-dir=${profile}`, '--remote-debugging-pipe', '--no-first-run', 'about:blank'],
})
try {
  const page = browser.pages()[0]
  await page.goto(origin + '/#fulfilment')
  const rows = await page.evaluate(async id => {
    const { readAudit } = await import('/src/lib/audit.ts')
    return (await readAudit()).filter(event => event.kind === 'inference' && event.agentId?.startsWith(id + '/'))
      .map(({ timestamp, agentId, inferenceSource, requestedMode, model, durationMs, outcome }) =>
        ({ timestamp, participant: agentId.slice(id.length + 1), inferenceSource, requestedMode, model, durationMs, outcome }))
  }, run.id)
  if (rows.length !== run.cloudLeases + run.assessments.length) throw Error(`SDK audit is incomplete (${rows.length} receipts).`)
  writeFileSync(output, JSON.stringify({ runId: run.id, rows }, null, 2) + '\n')
  console.log(`Read ${rows.length} SDK receipts from the recorded browser origin.`)
} finally { await browser.close() }
