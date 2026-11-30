// Serves the built candidate only to this Chrome session at the approved origin.
// Firebase App Check and inference use the actual provider endpoints when --live is present.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { chromium } from '@playwright/test'

const origin = 'https://agent-inspector-4951d.web.app'
const root = 'dist-judging'
const deployed = process.argv.includes('--deployed')
const competition = deployed || process.argv.includes('--competition')
const outputDir = competition ? 'artifacts/competition' : 'artifacts'
const output = name => join(outputDir, name)
const headers = Object.fromEntries(JSON.parse(readFileSync('firebase.judging.json','utf8')).hosting.headers[0].headers.map(h=>[h.key,h.value]))
const permitted = new Set(['index.html',...readdirSync(root).filter(path=>path.endsWith('.json')),...readdirSync(join(root,'assets')).map(file=>'assets/'+file)])
const formats = {html:'text/html',js:'application/javascript',css:'text/css',json:'application/json',woff2:'font/woff2'}
const deviceProfile = process.argv.includes('--device-profile')
const cloudOnly = process.argv.includes('--cloud-only')
const profilePath = resolve('D:/AgentInspectorDeviceLab/chrome-profile')
const report = {signedOutBrowser:true, isolatedCandidate:!deployed, ...deployed && {url:origin}, reviewedViewports:[],
  initialRuntimeOrModelRequests:0, attestationHttp:[], generationHttp:[], cspDirectives:[], pageErrors:[]}
const browser = deviceProfile ? await chromium.launchPersistentContext(profilePath, {
  channel:'chrome',headless:false,chromiumSandbox:true,ignoreDefaultArgs:true,
  args:[`--user-data-dir=${profilePath}`,'--remote-debugging-pipe','--no-first-run','about:blank'],
  viewport:{width:1920,height:1080},reducedMotion:'reduce',
}) : await chromium.launch({channel:'chrome', headless:true, chromiumSandbox:true})
const suffix = deviceProfile ? '-device' : cloudOnly ? '-cloud-only' : ''
const evidenceSuffix = process.argv.includes('--live') ? suffix : '-offline'
mkdirSync(outputDir,{recursive:true})
async function verify() {
  const page = deviceProfile ? await browser.newPage() : await browser.newPage({viewport:{width:1920,height:1080},reducedMotion:'reduce'})
  page.on('pageerror', error => report.pageErrors.push(error.name))
  page.on('request', request => {
    if (!report.liveStarted && /firebasevertexai\.googleapis\.com|\/api\/(fulfilment|emergent)/.test(request.url())) report.initialRuntimeOrModelRequests++
  })
  page.on('response', response => {
    const url = new URL(response.url())
    if (response.request().method()!=='POST') return
    if (/firebaseappcheck\.googleapis\.com$/.test(url.hostname) && url.pathname.endsWith(':exchangeRecaptchaEnterpriseToken')) report.attestationHttp.push(response.status())
    if (url.hostname==='firebasevertexai.googleapis.com' && url.pathname.endsWith(':generateContent')) report.generationHttp.push(response.status())
  })
  await page.addInitScript(()=>{
    globalThis.observedCspDirectives = []
    addEventListener('securitypolicyviolation',event=>globalThis.observedCspDirectives.push(event.violatedDirective))
  })
  if (!deployed) await page.route(origin+'/**', async route=>{
    const path = new URL(route.request().url()).pathname.slice(1) || 'index.html'
    if (!permitted.has(path)) return route.fulfill({status:404,body:''})
    return route.fulfill({status:200,headers,contentType:formats[path.split('.').at(-1)],body:readFileSync(join(root,path))})
  })
  const home=await page.goto(origin)
  assert.equal(home?.status(),200)
  assert.match(home.headers()['content-security-policy'] ?? '',/firebaseappcheck\.googleapis\.com/)
  if (deployed) assert.equal((await page.request.get(origin+'/api/fulfilment/state')).status(),404)
  await page.getByRole('button',{name:'Continue as Guest'}).waitFor()
  assert.equal(await page.getByText('RECORDED HYBRID MISSION',{exact:true}).count(),0)
  if (!process.argv.includes('--guest')) {
    assert.equal(report.initialRuntimeOrModelRequests,0)
    report.success=true
    report.scope='Signed-out judging entry only. Use --guest to verify the workspace with actual Firebase Anonymous Authentication.'
    return
  }
  await page.getByRole('button',{name:'Continue as Guest'}).click()
  await page.getByText('Guest session',{exact:true}).waitFor()
  await page.getByText('RECORDED HYBRID MISSION',{exact:true}).waitFor()
  await page.getByRole('link',{name:/^Watch Agent Inspector in action/}).waitFor()
  await page.getByRole('link',{name:/^Try live AI security assessment/}).waitFor()
  const labLink=page.getByRole('link',{name:/^Explore the Emergent Intelligence Lab/})
  assert.equal(await labLink.getAttribute('href'),'?experiment=coordination#emergent')
  for (const [label,width,height] of [['desktop',1920,1080],['laptop',1366,800],['mobile',390,844]]) {
    await page.setViewportSize({width,height})
    await page.evaluate(()=>window.scrollTo(0,0))
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
    await page.screenshot({path:output(`hybrid-release-${label}.png`)})
    report.reviewedViewports.push({width,height})
  }
  await page.setViewportSize({width:1920,height:1080})
  await page.getByRole('button',{name:'Present full network'}).click()
  const presentation = page.getByRole('dialog',{name:'Recorded hybrid mission'})
  await presentation.getByRole('button',{name:'On-device assessment',exact:true}).click()
  const waitForFit = count => page.waitForFunction(expected=>{
    const canvas=document.querySelector('dialog[open] .fx-canvas')
    if (!canvas) return false
    const viewport=canvas.getBoundingClientRect()
    const nodes=[...canvas.querySelectorAll('.fx-node')]
    return nodes.length===expected && nodes.every(node=>{
      const box=node.getBoundingClientRect()
      return box.width>10 && box.left>=viewport.left-1 && box.right<=viewport.right+1 && box.top>=viewport.top-1 && box.bottom<=viewport.bottom+1
    })
  },count)
  await waitForFit(11)
  report.presentationNetworkFit = true
  await page.screenshot({path:output('hybrid-release-network-1080p.png')})
  await page.setViewportSize({width:2560,height:1440})
  await waitForFit(11)
  await page.screenshot({path:output('hybrid-release-network-1440p.png')})
  await page.setViewportSize({width:1920,height:1080})
  await presentation.getByRole('button',{name:'Incident blast radius',exact:true}).click()
  await presentation.getByRole('region',{name:'Incident blast radius graph'}).locator('.react-flow__node').first().waitFor()
  await page.screenshot({path:output('hybrid-release-blast-radius-1080p.png')})
  await presentation.getByRole('button',{name:'Clean recovery',exact:true}).click()
  await waitForFit(2)
  await page.screenshot({path:output('hybrid-release-recovery-1080p.png')})
  await presentation.getByRole('button',{name:'Validated result',exact:true}).click()
  await presentation.getByText('USD 27.45 shipping',{exact:true}).waitFor()
  await waitForFit(12)
  await page.screenshot({path:output('hybrid-release-result-1080p.png')})
  await presentation.getByRole('button',{name:'Exit presentation'}).click()
  await labLink.click()
  await page.getByText('16 successful IN_CLOUD responses',{exact:true}).waitFor()
  await page.getByRole('button',{name:/^Inspect message m2:/}).click()
  await page.getByLabel('Inspector and selection details').getByText('u5, u13',{exact:true}).waitFor()
  await page.getByLabel('Inspector and selection details').scrollIntoViewIfNeeded()
  await page.screenshot({path:output('emergent-message-recall.png')})
  await page.goto(origin)
  await page.getByText('RECORDED HYBRID MISSION',{exact:true}).waitFor()
  assert.equal(report.initialRuntimeOrModelRequests,0)

  if (process.argv.includes('--live')) {
    await page.getByRole('link',{name:/Try live AI security assessment/}).click()
    await page.getByLabel('Synthetic handoff').selectOption('challenge')
    await page.getByLabel('Assessment inference').selectOption(cloudOnly ? 'ONLY_IN_CLOUD' : 'PREFER_ON_DEVICE')
    const region=page.getByRole('region',{name:'Live synthetic assessment'})
    const button=region.getByRole('button',{name:'Assess synthetic handoff'})
    assert(await button.isEnabled(),'Candidate domain or production configuration did not match.')
    report.liveStarted=true
    await button.click()
    const result=region.locator('.fx-sandbox-result')
    await result.waitFor({timeout:125000})
    report.liveReceipt=await result.innerText()
    assert(report.liveReceipt.includes('Assessment completed'))
    assert(report.attestationHttp.includes(200))
    report.actualSource=report.liveReceipt.match(/→ (ON_DEVICE|IN_CLOUD)/)?.[1]
    assert(report.actualSource)
    if (report.actualSource==='IN_CLOUD') assert.deepEqual(report.generationHttp,[200])
    if (cloudOnly) assert.equal(report.actualSource,'IN_CLOUD')
    if (deviceProfile) assert.equal(report.actualSource,'ON_DEVICE')
    await result.scrollIntoViewIfNeeded()
    await page.screenshot({path:output(`hybrid-release-attested-assessment${suffix}.png`)})
    const count=report.attestationHttp.length+report.generationHttp.length
    await button.click()
    await region.getByText('This browser has used its daily assessment attempt.',{exact:true}).waitFor()
    assert.equal(report.attestationHttp.length+report.generationHttp.length,count)
    report.browserReservationVerified=true
  }
  assert.deepEqual(report.pageErrors,[])
  report.cspDirectives=await page.evaluate(()=>[...new Set(globalThis.observedCspDirectives)])
  report.success=true
}
try {
  await verify()
} finally {
  writeFileSync(output(`hybrid-release-browser-verification${deployed?'-deployed':''}${evidenceSuffix}.json`),JSON.stringify(report,null,2)+'\n')
  console.log(JSON.stringify(report))
  await browser.close()
}
