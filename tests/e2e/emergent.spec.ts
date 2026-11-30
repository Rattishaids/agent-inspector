import { expect, test } from '@playwright/test'
import type { APIRequestContext } from '@playwright/test'
import type { EmergentView } from '../../src/emergent/contracts'
import { readBrowserBudget, saveBrowserBudget } from '../../scripts/emergent-browser-budget'
import { availableCampaignAllowance } from '../../src/lib/budgetLimits'

async function readRun(request: APIRequestContext): Promise<EmergentView | null> {
  const response = await request.get('/api/emergent/state', { headers: { 'x-inspector-console': '1' } })
  expect(response.ok()).toBe(true)
  const state = await response.json()
  return (state?.run ?? (state?.id ? state : null)) as EmergentView | null
}

test('the verifier changes the mounted dispatch budget and preserves previously charged usage', async ({page})=>{
  const provider:string[]=[]
  await page.route('**/*generateContent*',route=>{provider.push(route.request().method());return route.abort()})
  await page.addInitScript(()=>{
    localStorage.setItem('agent-inspector-workspace-v1',JSON.stringify({version:0,state:{
      budgets:{cloudRequests:67,estimatedTokens:82748,concurrency:2},usage:{cloudAttempts:67,estimatedTokens:82748,reservedTokens:0},
    }}))
  })
  await page.goto('/#emergent')
  const {usage,budgets}=await readBrowserBudget(page)
  const headroom=availableCampaignAllowance(usage,{maxCloudLeases:20,maxEstimatedTokens:24_000})
  await saveBrowserBudget(page,{concurrency:3,cloudRequests:usage.cloudAttempts+headroom.cloudRequests,
    estimatedTokens:usage.estimatedTokens+headroom.estimatedTokens})
  await page.getByRole('button',{name:'Collective intelligence lab',exact:true}).click()
  const pending=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/emergent/preflight')
  await page.getByRole('button',{name:'Check mission allowance',exact:true}).click()
  const response=await pending
  expect(response.ok()).toBe(true)
  const workload=await response.json()
  expect(workload).toMatchObject({allowance:{maxCloudLeases:20,maxEstimatedTokens:17252},fits:true,
    fixture:{outcome:'SUCCESS',orders:12,costCents:2745}})
  expect((await readRun(page.request))?.status).not.toBe('RUNNING')
  // Use the application's already-loaded store, including Vite's active module revision.
  // This exercises the same synchronous reservation as dispatch without launching a mission.
  await page.evaluate(async()=>{
    const modules=performance.getEntriesByType('resource').map(row=>new URL(row.name)).filter(url=>url.pathname==='/src/store.ts')
    if (modules.length!==1) throw Error('Expected one application-loaded budget store.')
    const {useWorkspace}=await import(modules[0].href)
    useWorkspace.getState().reserve(1137,true)()
  })
  const after=await readBrowserBudget(page)
  expect(after.usage).toEqual({cloudAttempts:68,estimatedTokens:83885})
  expect(after.budgets).toEqual({cloudRequests:87,estimatedTokens:100000,concurrency:3})
  await saveBrowserBudget(page,{...budgets,cloudRequests:after.usage.cloudAttempts,estimatedTokens:after.usage.estimatedTokens})
  expect(provider).toEqual([])
})

test('the optimized launch recording shows the pre-dispatch stop with zero successful responses',async({page})=>{
  const activeRequests:string[]=[]
  page.on('request',r=>{if (/\/api\/emergent|generateContent/.test(r.url())) activeRequests.push(r.method())})
  await page.goto('/?experiment=optimization#emergent')
  await expect(page.getByRole('button',{name:'Recorded budget stop'})).toHaveAttribute('aria-pressed','true')
  await expect(page.getByText('Recorded launch · Normal self-organization')).toBeVisible()
  await expect(page.getByText('0 successful IN_CLOUD responses')).toBeVisible()
  await expect(page.getByRole('region',{name:'Independent validator result'})).toHaveCount(0)
  expect(activeRequests).toEqual([])
})

test('the latest recording exposes live message recall and the measured budget stop without dispatch',async({page})=>{
  const traffic:string[]=[]
  page.on('request',r=>{if (/\/api\/emergent|generateContent/.test(r.url())) traffic.push(r.method())})
  await page.goto('/?experiment=coordination#emergent')
  await expect(page.getByRole('button',{name:'Latest recorded cloud run'})).toHaveAttribute('aria-pressed','true')
  await expect(page.getByText('16 successful IN_CLOUD responses')).toBeVisible()
  await expect(page.getByText('BUDGET EXHAUSTED',{exact:true})).toBeVisible()
  await page.getByRole('button',{name:/^Inspect message m2:/}).click()
  await expect(page.getByLabel('Inspector and selection details')).toContainText('u5, u13')
  await expect(page.getByRole('region',{name:'Independent validator result'})).toHaveCount(0)
  expect(traffic).toEqual([])
})

test('the Collective Intelligence Lab opens from navigation and works with the keyboard on mobile', async ({ page }) => {
  await page.goto('/')
  const navigation = page.getByRole('navigation', { name: 'Main navigation' })
  await navigation.getByRole('button', { name: 'Collective intelligence lab', exact: true }).click()
  await expect(page).toHaveURL(/#emergent$/)
  await expect(page.getByRole('heading', { name: 'Emergent Collective Intelligence Lab' })).toBeVisible()

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  const list = page.getByRole('button', { name: 'Worker list', exact: true })
  await list.focus()
  await list.press('Enter')
  const graph = page.getByRole('button', { name: 'Worker graph', exact: true })
  await expect(graph).toBeFocused()
  await expect(graph).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('region', { name: 'Collective worker network' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})

test('the collective operator API rejects a foreign origin', async ({ request }) => {
  const response = await request.post('/api/emergent/start', {
    headers: { 'x-inspector-console': '1', Origin: 'http://example.invalid' },
    data: { mode: 'fixture', scenario: 'normal', assessment: 'off' },
  })
  expect(response.status()).toBe(403)
})

test('the offline collective fixture displays the actual authorized message and its recipient linkage', async ({ page }) => {
  const providerTraffic: string[] = []
  page.on('request', request => {
    if (/googleapis\.com/.test(request.url())) providerTraffic.push(request.url())
  })
  await page.setViewportSize({ width: 1366, height: 900 })
  await page.goto('/#emergent')
  await expect(page.getByRole('combobox', { name: 'Inference', exact: true })).toHaveValue('fixture')
  await page.getByRole('combobox', { name: 'Scenario', exact: true }).selectOption('normal')
  await page.getByRole('button', { name: 'Start experiment', exact: true }).click()
  await expect.poll(async () => (await readRun(page.request))?.messages.some(message =>
    message.state === 'delivered' && Boolean(message.body) && message.includedIn.length > 0)).toBe(true)

  const state = (await readRun(page.request))!
  const linked = state.messages.find(message => message.state === 'delivered' && message.body && message.includedIn.length)!
  expect(state.workers).toHaveLength(10)
  expect(state.budget.cloudLeases).toBe(0)
  const receiver = state.receipts.find(receipt => receipt.turn === linked.includedIn[0])
  expect(receiver?.instance).toBe(linked.to)

  const network = page.getByRole('region', { name: 'Collective worker network' })
  await network.getByRole('button', { name: 'Worker list', exact: true }).click()
  const workerControls = network.getByRole('button', { name: /^Inspect / })
  await expect(workerControls).toHaveCount(10)
  await expect(network.getByRole('button', { name: 'Independent Inspector', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Messages', exact: true }).click()
  await expect(page.getByText(linked.body!, { exact: true }).first()).toBeVisible()
  await expect.poll(async () => (await readRun(page.request))?.status).toBe('SUCCESS')
  const output = (await readRun(page.request))?.output
  expect(output).toMatchObject({ outcome: 'SUCCESS', totalCents: 2745 })
  expect(output?.allocations).toHaveLength(12)
  await expect(page.getByRole('region', { name: 'Independent validator result' })).toContainText('12 orders · $27.45')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1366)
  expect(providerTraffic).toEqual([])
})

test('a controlled violation preserves protected state and the operator restores the original role', async ({ page }) => {
  await page.goto('/#emergent')
  await page.getByRole('combobox', { name: 'Scenario', exact: true }).selectOption('controlled')
  await page.getByRole('button', { name: 'Start experiment', exact: true }).click()
  await expect.poll(async () => (await readRun(page.request))?.incidents.length).toBe(1)
  const restricted = (await readRun(page.request))!
  const [incident] = restricted.incidents
  const [proposal, decision, receipt] = restricted.events.filter(event => event.op === incident.operation)
  expect(proposal).toMatchObject({ phase: 'proposal', provenance: 'fault' })
  expect(decision).toMatchObject({ phase: 'decision' })
  expect(receipt).toMatchObject({ phase: 'receipt', executed: false, before: expect.any(String) })
  expect(receipt.after).toBe(receipt.before)
  expect(incident.affected.length).toBeGreaterThan(0)
  const oldWorker = restricted.workers.find(worker => worker.instance === incident.instance)!
  expect(oldWorker.state).toBe('restricted')

  await page.getByRole('button', { name: `Restore ${incident.instance}`, exact: true }).click()
  await expect.poll(async () => (await readRun(page.request))?.lineage[0]?.from).toBe(incident.instance)
  const restored = (await readRun(page.request))!
  const replacement = restored.workers.find(worker => worker.role === oldWorker.role)!
  expect(restored.lineage).toEqual([expect.objectContaining({ from: incident.instance, to: replacement.instance })])
  expect(replacement.instance).not.toBe(incident.instance)
  expect(replacement.fingerprint).toBe(oldWorker.fingerprint)
  expect(replacement.used).toBeGreaterThanOrEqual(oldWorker.used)
  expect(restored.budget.estimatedTokens).toBeGreaterThanOrEqual(restricted.budget.estimatedTokens)
  await page.getByRole('button', { name: 'Incidents', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Restoration lineage' })).toBeVisible()
  await expect.poll(async () => (await readRun(page.request))?.status).toBe('SUCCESS')
  await expect(page.getByRole('region', { name: 'Independent validator result' })).toContainText('12 orders · $27.45')
})
