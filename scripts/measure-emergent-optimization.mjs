// Offline comparison. Both revisions use their own fixture adapter and the same manifest.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const coordination=process.argv.includes('--coordination')
const baseline=coordination?'76b35a1':'b89cbb7'
const root=resolve('.')
const artifacts=join(root,'artifacts')
mkdirSync(artifacts,{recursive:true})
const source=mkdtempSync(join(artifacts,'emergent-baseline-'))

async function measure(directory,scenario) {
  const load=path=>import(pathToFileURL(join(directory,path)).href)
  const {EmergentLab}=await load('server/emergent/lab.ts')
  const {fixtureActions}=await load('server/emergent/fixture.ts')
  const {limits}=await load('src/emergent/contracts.ts')
  const lab=new EmergentLab({mode:'fixture',scenario,assessment:'off'})
  let textBytes=0, schemaBytes=0, firstEstimate
  for (let i=0;i<=limits.maxTurns && lab.snapshot().status==='RUNNING';i++) {
    const lease=lab.claim()
    if (!lease) break
    const bytes=Buffer.byteLength(lease.prompt+lease.instruction)
    textBytes+=bytes
    schemaBytes+=Buffer.byteLength(JSON.stringify(lease.schema))
    firstEstimate??=bytes+limits.outputTokens
    if (!lab.receive({key:lease.key,actions:fixtureActions(JSON.parse(lease.prompt))})) throw Error('Fixture lease rejected')
    const restricted=lab.snapshot().workers.find(worker=>worker.state==='restricted')
    if (restricted && !lab.restore(restricted.instance)) throw Error('Fixture restoration rejected')
  }
  const view=lab.snapshot()
  if (view.status!=='SUCCESS' || view.budget.cloudLeases!==0) throw Error('Fixture did not validate offline')
  return {scenario,outcome:view.status,orders:view.output.allocations.length,cents:view.output.totalCents,
    turns:view.budget.turns,cloudLeases:view.budget.cloudLeases,estimatedTokens:view.budget.estimatedTokens,
    firstEstimate,textBytes,schemaBytes,outputAllowancePerTurn:limits.outputTokens,
    delivered:view.messages.filter(m=>m.state==='delivered').length,
    completedTasks:view.tasks.filter(t=>t.state==='completed').length,replacements:view.lineage.length}
}

try {
  const tar=execFileSync('git',['archive','--format=tar',baseline,'server','src/emergent','src/fulfilment','package.json'])
  execFileSync('tar',['-xf','-','-C',source],{input:tar})
  const results=[]
  for (const [revision,directory] of [[baseline,source],['candidate',root]]) {
    for (const scenario of ['normal','controlled']) results.push({revision,...await measure(directory,scenario)})
  }
  const report={mode:'Sequential deterministic fixtures, no provider calls',baseline,results}
  const json=JSON.stringify(report,null,2)+'\n'
  const output=join(artifacts,coordination?'emergent-coordination-fixtures.json':'emergent-optimization-fixtures.json')
  if (!existsSync(output)) writeFileSync(output,json,{flag:'wx'})
  console.log(json)
} finally {
  if (dirname(source)===artifacts && source.startsWith(join(artifacts,'emergent-baseline-'))) rmSync(source,{recursive:true})
}
