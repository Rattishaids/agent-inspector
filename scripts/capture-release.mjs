import { mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'

const browser=await chromium.launch({channel:'chrome',headless:true})
const origin='http://127.0.0.1:4173'
const context=await browser.newContext({viewport:{width:1600,height:1050},reducedMotion:'reduce'})
const page=await context.newPage()
const unexpected=[]
const paint = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
page.on('request',request=>{
  const url=new URL(request.url())
  if (url.origin!==origin || url.pathname.startsWith('/api/')) unexpected.push(url.hostname)
})
mkdirSync('artifacts',{recursive:true})
try {
  await page.goto(origin)
  await page.getByText('RECORDED HYBRID MISSION',{exact:true}).waitFor()
  await page.getByRole('button',{name:'Blocked operation',exact:true}).click()
  await page.getByText('Identical · execution prevented').waitFor()
  await paint()
  await page.screenshot({path:'artifacts/release-replay-denial.png'})
  await page.getByRole('button',{name:'Validated result',exact:true}).click()
  await page.getByText('12 orders validated',{exact:true}).waitFor()
  await paint()
  await page.screenshot({path:'artifacts/release-replay-result.png',fullPage:true})
  await page.getByText('Artifact dependency graph',{exact:true}).click()
  const dependencies = page.getByRole('region',{name:'Artifact dependency graph'})
  await dependencies.scrollIntoViewIfNeeded()
  await dependencies.locator('.react-flow__node').first().waitFor()
  await page.waitForFunction(() => document.querySelector('[aria-label="Artifact dependency graph"] .react-flow__node')?.getBoundingClientRect().width > 32)
  await paint()
  await dependencies.screenshot({path:'artifacts/release-replay-dependencies.png'})
  await page.setViewportSize({width:390,height:844})
  await dependencies.waitFor()
  if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('Replay overflows the mobile viewport.')
  await page.screenshot({path:'artifacts/release-replay-mobile.png',fullPage:true})
  if(unexpected.length)throw Error('Playback attempted a runtime API or external request.')
  console.log('Static replay verified in Chrome on desktop and mobile. No runtime API or external requests.')
} finally { await browser.close() }
