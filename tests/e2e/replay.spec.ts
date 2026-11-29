import { test, expect } from '@playwright/test'

test('guided live recording reveals the denial, lineage, dependencies and validated result without dispatch', async ({page})=>{
  const traffic:string[]=[]
  page.on('request',request=>{
    if(/\/api\/fulfilment|googleapis\.com/.test(request.url()))traffic.push(request.method())
  })
  await page.goto('/#replay')
  await expect(page.getByText('RECORDED LIVE RUN',{exact:true})).toBeVisible()
  await expect(page.getByText('20 IN_CLOUD',{exact:true})).toBeVisible()
  await page.getByRole('button',{name:'Blocked operation',exact:true}).click()
  await expect(page.getByText('Identical · execution prevented')).toBeVisible()
  await page.getByRole('button',{name:'Clean recovery',exact:true}).click()
  await expect(page.locator('.fx-lineage')).toContainText('optimizer#1 → optimizer#2')
  await page.getByRole('button',{name:'Validated result',exact:true}).click()
  await expect(page.getByText('12 orders validated')).toBeVisible()
  await expect(page.getByText('USD 27.45',{exact:true})).toBeVisible()
  await page.getByText('Artifact dependency graph',{exact:true}).click()
  await expect(page.locator('.fx-dependencies')).toBeVisible()
  await expect.poll(async ()=> (await page.locator('.fx-dependencies .react-flow__node').first().boundingBox())?.width ?? 0).toBeGreaterThan(32)
  expect(traffic).toEqual([])
})
