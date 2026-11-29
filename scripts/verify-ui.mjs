// Browser verification of explicitly labeled fixtures; never invokes live inference.
import fs from 'node:fs'
import { chromium } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, reducedMotion: 'no-preference' })
const page = await context.newPage(), errors = []
page.on('pageerror', (e) => errors.push(e.message))
try {
  await page.goto('http://127.0.0.1:5173/')
  await page.locator('.neural-node').first().waitFor()
  await page.waitForTimeout(500)
  await page.screenshot({ path: 'artifacts/neural-desktop-idle.png', fullPage: true })
  await page.getByRole('button', { name: 'Start demo', exact: true }).click()
  const motion = await page.waitForFunction(() => document.querySelectorAll('animateMotion').length > 0, {}, { timeout: 5000 }).then(() => true).catch(() => false)
  await page.screenshot({ path: 'artifacts/neural-live.png', fullPage: true })
  await page.getByRole('navigation').getByRole('button', { name: 'Missions', exact: true }).click()
  await page.getByText('10 of 10 tasks complete').waitFor()
  await page.getByRole('navigation').getByRole('button', { name: 'Overview', exact: true }).click()
  await page.getByRole('button', { name: /Inspect question/ }).first().click()
  const inspection = await page.locator('.context-inspector').textContent()
  await page.screenshot({ path: 'artifacts/neural-desktop-complete.png', fullPage: true })
  const a = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
  await page.getByRole('button', { name: 'Expand network', exact: true }).click()
  const full = await page.locator('.graph-expanded').isVisible()
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(500)
  await page.screenshot({ path: 'artifacts/neural-mobile.png', fullPage: true })
  const result = { motionOnActualTraffic: motion, fullscreen: full, inspectionVerified: inspection.includes('Please independently verify'), mobileOverflow: await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), violations: a.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target) })), errors }
  fs.writeFileSync('artifacts/neural-verification.json', JSON.stringify(result, null, 2))
  console.log(JSON.stringify(result))
} finally { await browser.close() }
