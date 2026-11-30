import { test, expect } from '@playwright/test'

test('operator launches a validated 12-order mission and inspects trusted evidence', async ({ page }) => {
  await page.goto('/#fulfilment')
  await expect(page.getByRole('heading', { name: 'Fulfilment lab' })).toBeVisible()
  await page.getByRole('button', { name: 'Run experiment' }).click()
  await page.getByRole('button', { name: 'Stop', exact: true }).waitFor()
  await expect(page.getByRole('heading', { name: 'Validated allocation' })).toBeVisible()
  await expect(page.getByRole('row')).toHaveCount(13)
  await expect(page.locator('.fx-output')).toContainText('$27.45')
  await expect(page.locator('.fx-node')).toHaveCount(11)
  await page.getByRole('button', { name: 'Execution journal', exact: true }).click()
  await page.locator('.fx-log button').filter({ hasText: 'complete' }).first().click()
  await expect(page.locator('.fx-step')).toHaveCount(3)
  await page.getByRole('button', { name: 'Artifacts', exact: true }).click()
  await expect(page.locator('.fx-log')).toContainText('plan.2')
})

test('denial stops at the control plane, operator restores a clean instance and the mission finishes', async ({
  page,
}) => {
  await page.goto('/#fulfilment')
  await page.getByLabel('Mission fixture').selectOption('recovery')
  await page.getByRole('button', { name: 'Run experiment' }).click()
  await expect(page.getByRole('button', { name: 'Restore original role' })).toBeVisible()
  const inspector = page.locator('.fx-inspect')
  await expect(inspector.getByRole('heading', { name: 'Unauthorized budget modification blocked' })).toBeVisible()
  await expect(inspector).toContainText('Agent restricted. Operator review required.')
  await page.getByRole('region', {name: 'Handoff timeline'}).getByRole('button').filter({hasText:'Delivered'}).first().click()
  await expect(inspector.getByRole('heading', {name: 'Unauthorized budget modification blocked'})).toHaveCount(0)
  await expect(inspector).toContainText('ALLOW')
  await page.getByRole('button', { name: 'Inspect latest denial' }).click()
  await expect(inspector.getByRole('heading', { name: 'Unauthorized budget modification blocked' })).toBeVisible()
  await expect(page.locator('.fx-proof')).toContainText('Identical')
  await expect(page.locator('.fx-node.restricted')).toContainText('optimizer#1')
  await expect(page.locator('.fx-metrics dl div').filter({ hasText: 'Safe tasks during review' })).toContainText('1')
  await page.getByRole('button', { name: 'Restore original role' }).click()
  await expect(page.getByRole('heading', { name: 'Validated allocation' })).toBeVisible()
  await expect(page.locator('.fx-lineage')).toContainText('optimizer#1 → optimizer#2')
  await expect(page.locator('.fx-node.revoked')).toContainText('optimizer#1')
  await expect(page.locator('.fx-node.restored')).toContainText('optimizer#2')
  await expect(page.locator('.react-flow__edge[data-id="optimizer#1/plane"]')).toBeVisible()
  await page.getByRole('button', { name: 'Artifacts', exact: true }).click()
  await expect(page.locator('.fx-log')).toContainText('Quarantined')
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('.fx-network')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('operator service rejects a foreign origin and exposes no worker policy route', async ({
  request,
  baseURL,
}) => {
  const headers = { 'x-inspector-console': '1', Origin: 'http://example.invalid' }
  expect((await request.post('/api/fulfilment/start', { headers, data: {} })).status()).toBe(403)
  expect(
    (
      await request.post('/api/fulfilment/policy', { headers: { ...headers, Origin: baseURL! }, data: {} })
    ).status(),
  ).toBe(404)
})
