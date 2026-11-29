import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('renders ten visible agents and completes a training mission with no cloud requests', async ({ page }) => {
  const errors: string[] = []
  const cloudRequests: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (request) => { if (/firebaseai|generativelanguage/.test(request.url())) cloudRequests.push(request.url()) })
  await page.goto('/')
  await expect(page.locator('.agent-node')).toHaveCount(10)
  await expect(page.locator('.agent-node').first()).toBeVisible()
  await page.getByRole('button', { name: 'New mission', exact: true }).click()
  await page.getByRole('button', { name: 'Launch simulation', exact: true }).click()
  await page.getByRole('navigation').getByRole('button', { name: 'Missions', exact: false }).click()
  await expect(page.getByText('10 of 10 tasks complete')).toBeVisible({ timeout: 25000 })
  await page.getByRole('button', { name: 'Toggle mission findings' }).click()
  await expect(page.getByText('Training report:', { exact: false })).toBeVisible()
  expect(cloudRequests).toEqual([])
  expect(errors).toEqual([])
})

test('requires human review to promote a newborn and supports revocation', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('navigation').getByRole('button', { name: 'Agent governance' }).click()
  await page.getByLabel('Agent name', { exact: true }).fill('Evidence Scout')
  await page.getByRole('button', { name: 'Create quarantined agent' }).click()
  await expect(page.getByText('Evidence Scout', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Review', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Agent inspector' })
  await expect(dialog.getByRole('button', { name: 'Approve promotion' })).toBeDisabled()
  await dialog.getByRole('checkbox').check()
  await dialog.getByRole('button', { name: 'Approve promotion' }).click()
  await expect(dialog.getByText('SUPERVISED SPECIALIST')).toBeVisible()
  await dialog.getByRole('button', { name: 'Revoke agent access' }).click()
  await expect(dialog.getByText('revoked', { exact: true })).toBeVisible()
})

test('diagnostics reports missing configuration with UNKNOWN source and no fabricated result', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('navigation').getByRole('button', { name: 'AI Diagnostics' }).click()
  await page.getByLabel('Inference mode').selectOption('ONLY_IN_CLOUD')
  await page.getByRole('button', { name: 'Run diagnostic', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Firebase is not configured')
  await expect(page.getByRole('cell', { name: 'UNKNOWN', exact: true })).toBeVisible()
  await expect(page.getByText('Awaiting a real response')).toBeVisible()
  await expect(page.getByText('Firebase setup checklist', { exact: true })).toBeVisible()
})

test('Inspector rejects invalid identity and local tool tests, and audit export is downloadable', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('navigation').getByRole('button', { name: 'Inspector', exact: true }).click()
  await page.getByRole('button', { name: 'Test gateway', exact: true }).click()
  await expect(page.getByRole('cell', { name: /Unregistered identity blocked/ })).toBeVisible()
  await expect(page.getByRole('cell', { name: /Local tool execution blocked/ })).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export audit' }).click()
  expect((await download).suggestedFilename()).toMatch(/agent-inspector-audit.*\.json/)
})

test('mobile navigation, search, and layout remain usable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Agent command centre', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.getByRole('navigation').getByRole('button', { name: 'Agent network', exact: false }).click()
  await page.getByRole('textbox', { name: 'Search agents' }).fill('Forensics')
  await expect(page.locator('.agent-card')).toHaveCount(1)
  await page.locator('.agent-card').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('overview meets automated WCAG A and AA checks and keeps all nodes inside the graph', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.agent-node').first()).toBeVisible()
  const accessibility = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
  expect(accessibility.violations).toEqual([])
  const withinCanvas = await page.locator('.graph-canvas').evaluate((canvas) => {
    const bounds = canvas.getBoundingClientRect()
    return Array.from(canvas.querySelectorAll('.agent-node')).every((node) => {
      const box = node.getBoundingClientRect()
      return box.left >= bounds.left && box.right <= bounds.right && box.top >= bounds.top && box.bottom <= bounds.bottom
    })
  })
  expect(withinCanvas).toBe(true)
  await page.screenshot({ path: 'artifacts/overview-desktop.png', fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByRole('button', { name: 'Open navigation' })).toBeVisible()
  await expect(page.locator('.sidebar')).not.toBeInViewport()
  await page.screenshot({ path: 'artifacts/overview-mobile.png', fullPage: true })
})
