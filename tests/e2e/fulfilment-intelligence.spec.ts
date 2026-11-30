import { writeFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import type { RunSummary } from '../../src/fulfilment/intelligence'

test('tracks containment across worker turns, handoffs and artifact versions', async ({page}) => {
  await page.goto('/#fulfilment')
  await page.getByLabel('Mission fixture').selectOption('recovery')
  await page.getByRole('button', {name: 'Run experiment'}).click()
  await page.getByRole('button', {name: 'Inspect blast radius'}).click()
  await expect(page.getByRole('heading', {name: 'Incident blast radius'})).toBeVisible()
  await expect(page.getByText('Unchanged at denial', {exact: true})).toBeVisible()
  const graph = page.getByRole('region', {name: 'Incident blast radius graph'})
  await expect(graph.locator('.react-flow__node').filter({hasText: 'optimizer#1'})).toHaveCount(1)
  await graph.locator('.react-flow__node').filter({hasText:'plan · T'}).click()
  await expect(page.locator('.fx-impact-detail')).toContainText('Ran under restricted authority')
  await page.getByLabel('Graph scope').selectOption('all')
  await expect(graph.locator('.react-flow__node').filter({hasText:'Verified work preserved'}).first()).toBeVisible()
  await page.getByLabel('Graph scope').selectOption('focus')
  await page.getByLabel('Evidence entity').selectOption('artifact:plan.1')
  await expect(page.locator('.fx-impact-detail')).toContainText('Produced this version')
  await expect(page.locator('.fx-impact-detail')).toContainText('Directly affected')
  await page.getByLabel('Evidence entity').selectOption({index: 0})
  await expect(page.locator('.fx-impact-detail')).toContainText('PROTECTED_STATE')
  await page.getByRole('button', {name: 'Timeline', exact: true}).click()
  await expect(page.getByRole('heading', {name: 'Parallel execution'})).toBeVisible()
  await expect(page.locator('.fx-timeline')).toContainText('Held')
  await page.getByRole('button', {name: 'Restore original role'}).click()
  await expect(page.locator('.fx-lineage')).toContainText('optimizer#1 → optimizer#2')
  await page.getByRole('button', {name: 'Investigation', exact: true}).click()
  await expect(page.getByRole('button', {name: /Inspect replacement/})).toContainText('optimizer#2')
  if (process.env.CAPTURE_INSPECTOR_UI) {
    await graph.scrollIntoViewIfNeeded()
    await page.screenshot({path:'artifacts/innovation-incidence-desktop.png'})
  }
  await page.setViewportSize({width:390,height:844})
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  if (process.env.CAPTURE_INSPECTOR_UI) {
    await graph.scrollIntoViewIfNeeded()
    await page.screenshot({path:'artifacts/innovation-incidence-mobile.png'})
  }
  await page.getByRole('button', {name: 'Plan', exact:true}).click()
  await expect(page.getByRole('heading', {name:'Validated allocation'})).toBeVisible()
})

test('runs a matched pair through the mission builder and reads measured history', async ({page, request}) => {
  const headers = {'x-inspector-console':'1'}
  const latest = async () => {
    const response = await request.get('/api/fulfilment/history', {headers})
    expect(response.ok()).toBe(true)
    const {runs} = await response.json() as {runs: RunSummary[]}
    return runs[0]
  }
  const runs: RunSummary[] = []
  await page.goto('/#fulfilment')
  await page.getByText('Mission and team builder', {exact:true}).click()
  for (const concurrency of [1, 3]) {
    const previous = (await latest())?.id
    await page.getByLabel('Scheduler slots').selectOption(String(concurrency))
    await page.getByRole('button', {name:'Run experiment'}).click()
    await expect(page.getByRole('button', {name:'Stop', exact:true})).toBeVisible()
    await expect(page.getByRole('heading', {name:'Validated allocation'})).toBeVisible()
    await expect.poll(async () => (await latest())?.id).not.toBe(previous)
    const measured = await latest()
    expect(measured).toMatchObject({status:'SUCCESS', concurrency, peak:concurrency, orders:12, cost:2745, cloudLeases:0})
    expect(measured.handoffs).toBeGreaterThan(0)
    runs.push(measured)
  }
  expect(runs[0].workload).toBe(runs[1].workload)
  await page.getByRole('button', {name:'Compare', exact:true}).click()
  await expect(page.getByText('Matched mission, inference settings and role allowances.')).toBeVisible()
  await expect(page.getByRole('row', {name:/Peak.*configured slots/})).toContainText('1 / 1')
  await expect(page.getByRole('row', {name:/Peak.*configured slots/})).toContainText('3 / 3')
  if (process.env.CAPTURE_INSPECTOR_UI) {
    const recorded = runs.map(({id: _id, ...run}) => ({
      id: run.concurrency === 1 ? 'Sequential fixture' : 'Parallel fixture', ...run, recorded:true,
    }))
    await writeFile('public/inspector-comparison.json', JSON.stringify({runs:recorded}, null, 2) + '\n')
    await page.getByRole('heading', {name:'Measured experiment comparison'}).scrollIntoViewIfNeeded()
    await page.screenshot({path:'artifacts/innovation-comparison.png'})
  }
})
