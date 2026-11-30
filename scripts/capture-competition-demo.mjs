// Capture real, read-only browser interaction. Uses no provider or loopback runtime API.
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const origin=new URL(process.argv[2] || 'http://127.0.0.1:4283').origin
const folder=process.argv[3] || 'artifacts/visual-release/video'
const viewport={width:1920,height:1080}
mkdirSync(folder,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const marker='RECORDED HYBRID MISSION'
const ready=page=>page.getByText(marker,{exact:true}).waitFor()
const button=(scope,name)=>scope.getByRole('button',{name,exact:true})
async function presentation(page) {
  await button(page,'Present full network').click()
  return page.getByRole('dialog',{name:'Recorded hybrid mission'})
}

const clips=[
  async page=>{await page.getByRole('heading',{name:'Intelligence. Under control.'}).waitFor()},
  async page=>{
    const dialog=await presentation(page)
    await dialog.locator('[data-core="coordinator"]').waitFor()
  },
  async page=>{
    const dialog=await presentation(page)
    await button(dialog,'Parallel collaboration').click()
    await dialog.locator('.react-flow__edge path').first().waitFor({state:'attached'})
  },
  async page=>{
    const dialog=await presentation(page)
    await button(dialog,'Blocked operation').click()
    const incident=dialog.getByRole('region',{name:'Incident explanation'})
    await incident.getByRole('heading',{name:'Unauthorized budget modification blocked'}).waitFor()
    await page.waitForTimeout(3200)
    await incident.getByText('Technical receipt and state digests',{exact:true}).click()
    await incident.getByText('Before · SHA-256',{exact:true}).scrollIntoViewIfNeeded()
  },
  async page=>{
    const dialog=await presentation(page)
    await button(dialog,'On-device assessment').click()
    await dialog.getByRole('region',{name:'Recorded Inspector assessment'}).scrollIntoViewIfNeeded()
  },
  async page=>{
    const dialog=await presentation(page)
    await button(dialog,'On-device assessment').click()
    await button(dialog,'Inspect blast radius').click()
    await dialog.getByRole('region',{name:'Incident blast radius graph'}).scrollIntoViewIfNeeded()
    await page.waitForTimeout(10500)
    await button(dialog,'Clean recovery').click()
    await dialog.getByText('optimizer#2 · restored',{exact:true}).waitFor()
    await dialog.locator('.fx-network').scrollIntoViewIfNeeded()
  },
  async page=>{
    const dialog=await presentation(page)
    await button(dialog,'Validated result').click()
    await dialog.getByRole('region',{name:'Validated outcome'}).scrollIntoViewIfNeeded()
    await dialog.getByText('USD 27.45 shipping',{exact:true}).waitFor()
  },
  async page=>{
    await page.getByRole('link',{name:/^Explore the Emergent Intelligence Lab/}).click()
    await page.getByRole('button',{name:/^Inspect message m2:/}).click()
    const panel=page.getByLabel('Inspector and selection details')
    await panel.getByText('u5, u13',{exact:true}).waitFor()
    await panel.scrollIntoViewIfNeeded()
  },
  async page=>{await page.getByRole('heading',{name:'Intelligence. Under control.'}).waitFor()},
]

try {
  for (const [index,scene] of clips.entries()) {
    const context=await browser.newContext({viewport,recordVideo:{dir:folder,size:viewport},reducedMotion:'reduce'})
    await context.route('**/*',route=>{
      const url=new URL(route.request().url())
      return url.origin===origin && !url.pathname.startsWith('/api/')?route.continue():route.abort()
    })
    const page=await context.newPage()
    const video=page.video()
    await page.goto(origin)
    await ready(page)
    await page.evaluate(()=>document.fonts.ready)
    await scene(page)
    await page.waitForTimeout(2400)
    await context.close()
    await video.saveAs(join(folder,'scene-'+(index+1)+'.webm'))
    await video.delete()
    console.log('Captured scene '+(index+1))
  }
} finally {await browser.close()}
