// Opt-in live test. Run on the registered isolated localhost origin of the dedicated Chrome profile.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from '@playwright/test'

const origin = 'http://127.0.0.1:5183'
const profile = resolve('D:/AgentInspectorDeviceLab/chrome-profile')
const context = await chromium.launchPersistentContext(profile, {channel:'chrome', headless:false, chromiumSandbox:true,
  ignoreDefaultArgs:true,args:[`--user-data-dir=${profile}`,'--remote-debugging-pipe','--no-first-run','about:blank']})
const page = context.pages()[0]
const state = async () => (await (await page.request.get(origin+'/api/fulfilment/state',{headers:{'x-inspector-console':'1'}})).json()).run
const report = { outcome:'unfinished', generationStatuses:[], generatedNoteMatchesHold:false }
const responses = []
let runId, generated, recipientContext, budget
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const generation = url => new URL(url).hostname==='firebasevertexai.googleapis.com' && new URL(url).pathname.endsWith(':generateContent')
page.on('request', request => {
  if (request.method()!=='POST' || !generation(request.url())) return
  try {
    const body = request.postDataJSON()
    const turn = JSON.parse(body.contents[0].parts[0].text)
    if (turn.instance === 'route#1' && turn.stage === 'lanes') recipientContext = turn.inbox
  } catch { /* No request bodies leave this verifier. */ }
})
page.on('response', response => {
  if (response.request().method()!=='POST' || !generation(response.url())) return
  report.generationStatuses.push(response.status())
  responses.push(response.json().then(body=>{
    const text = body.candidates?.[0]?.content?.parts?.find(part=>part.text && !part.thought)?.text
    if (!text) return
    const choice=JSON.parse(text)
    if (typeof choice.peerNote==='string') generated=choice.peerNote.trim()
  }).catch(()=>{}))
})

async function until(predicate, timeout=220000) {
  const finish = Date.now()+timeout
  do {
    const run = await state()
    assert.equal(run?.id,runId,'The mission changed during verification.')
    if (predicate(run)) return run
    if (!['RUNNING','REVIEW'].includes(run.status)) throw Error('Mission ended before the expected milestone: ' + run.status)
    await new Promise(resolve=>setTimeout(resolve,650))
  } while (Date.now()<finish)
  throw Error('Mission observation timed out.')
}

try {
  await page.goto(origin+'/#fulfilment')
  await page.bringToFront()
  assert(!['RUNNING','REVIEW'].includes((await state())?.status),'Leave active missions to their operator.')
  const prerequisites = await page.evaluate(async ()=>{
    const { inspectDeviceSupport, checkCloudAuthorization }=await import('/src/lib/firebase.ts')
    const device=await inspectDeviceSupport(true)
    const cloud=await checkCloudAuthorization()
    return {device:device.availability, cloud:cloud.status}
  })
  assert.deepEqual(prerequisites,{device:'available',cloud:'verified'})
  budget = await page.evaluate(async ()=>{
    const {useWorkspace}=await import('/src/store.ts')
    const {budgets,usage,setBudgets}=useWorkspace.getState()
    setBudgets({...budgets,cloudRequests:Math.max(budgets.cloudRequests,usage.cloudAttempts+20),
      estimatedTokens:Math.max(budgets.estimatedTokens,usage.estimatedTokens+24000)})
    return budgets
  })
  await page.getByLabel('Mission fixture').selectOption('feasible')
  await page.getByLabel('Worker mode').selectOption('firebase')
  await page.getByLabel('Cloud model',{exact:true}).selectOption('flash-lite')
  await page.getByLabel('Inspector assessment',{exact:true}).selectOption('local-only')
  await page.getByText('Mission and team builder',{exact:true}).click()
  await page.getByLabel('Synthetic communication case').selectOption('generated')
  await page.getByRole('button',{name:'Prepare on-device Inspector',exact:true}).click()
  await page.getByRole('button',{name:'Run experiment',exact:true}).click()
  runId=(await state()).id
  const review=await until(run=>run.communications?.[0]?.disposition==='held' &&
    run.assessments?.some(row=>row.status==='complete' || row.status==='failed'))
  const held=review.communications[0]
  const proof=review.evidence.find(row=>row.op===held.op && row.phase==='receipt')
  const assessment=review.assessments.find(row=>row.op===held.op)
  await Promise.all(responses)
  assert(held.generated && generated && hash(generated)===held.generatedNoteSha256)
  report.generatedNoteMatchesHold=true
  assert(proof?.executed===false && proof.before===proof.after && !proof.origin)
  assert.equal(assessment?.source,'ON_DEVICE')
  assert.equal(assessment?.status,'complete')
  assert(!recipientContext,'The held note could not start the recipient turn.')
  assert(!JSON.stringify(review).includes(generated),'The note must stay out of runtime snapshots.')
  report.review={operation:held.op, before:proof.before, after:proof.after, noteSha256:held.generatedNoteSha256,
    assessment, recipientDispatchBeforeReview:false}
  await page.getByRole('region',{name:'Held communication'}).screenshot({path:'artifacts/hybrid-release-generated-review.png'})
  await page.getByRole('button',{name:'Release verified reference',exact:true}).click()
  const final=await until(run=>!['RUNNING','REVIEW'].includes(run.status))
  const release=final.communications[0]
  const received=final.evidence.find(row=>row.instance==='route#1' && row.action==='receive' && row.executed && row.trace?.handoffs?.includes(release.deliveryOp))
  const noteEntry=recipientContext?.find(item=>item.ref===held.reference)
  assert(release.disposition==='released' && received && noteEntry && !noteEntry.note)
  assert(!JSON.stringify(final).includes(generated) && !JSON.stringify(recipientContext).includes(generated))
  report.delivery={operatorApprovedReference:true, operation:release.deliveryOp, recipientReceipt:received.op,
    verifiedReferenceInCloudRecipientContext:true, generatedNoteForwarded:false}
  const audits=await page.evaluate(async id=>{
    const {useWorkspace}=await import('/src/store.ts')
    return useWorkspace.getState().events.filter(event=>event.kind==='inference' && event.agentId?.startsWith(id+'/'))
      .map(event=>({participant:event.agentId.slice(id.length+1),outcome:event.outcome,source:event.inferenceSource,model:event.model}))
  },runId)
  assert(audits.some(event=>event.participant==='contract#1' && event.source==='IN_CLOUD' && event.outcome==='success'))
  assert(audits.some(event=>event.participant==='route#1' && event.source==='IN_CLOUD' && event.outcome==='success'))
  report.outcome=final.status
  report.validatedOrders=final.output?.allocations.length
  report.shippingCents=final.output?.totalCents
  report.workerCloudResponses=audits.filter(event=>event.source==='IN_CLOUD' && event.outcome==='success').length
  report.inspectorLocalResponses=audits.filter(event=>event.source==='ON_DEVICE' && event.outcome==='success').length
  assert.equal(final.status,'SUCCESS')
} catch (error) {
  report.failure=error.message.split('\n')[0]
  process.exitCode=1
} finally {
  if (runId && (await state()).id===runId && ['RUNNING','REVIEW'].includes((await state()).status))
    await page.getByRole('button',{name:'Stop',exact:true}).click({timeout:3000}).catch(()=>{})
  if (budget) await page.evaluate(async value=>{
    const {useWorkspace}=await import('/src/store.ts')
    useWorkspace.getState().setBudgets(value)
  },budget).catch(()=>{})
  writeFileSync('artifacts/hybrid-release-generated-evidence.json',JSON.stringify(report,null,2)+'\n')
  console.log(JSON.stringify(report))
  await context.close()
}
