import type { EmergentAllowance, WorkerContext } from '../../src/emergent/contracts.ts'
import { fixtureActions } from './fixture.ts'
import { EmergentLab } from './lab.ts'

// Disposable deterministic planning comparison. It has no browser, provider or journal.
export function estimateNormalWorkload(allowance:EmergentAllowance) {
  const lab=new EmergentLab({mode:'fixture',scenario:'normal'})
  let schemaBytes=0
  while (lab.snapshot().status==='RUNNING') {
    const lease=lab.claim()
    if (!lease) break
    schemaBytes+=Buffer.byteLength(JSON.stringify(lease.schema))
    const context=JSON.parse(lease.prompt) as WorkerContext
    lab.receive({key:lease.key,actions:fixtureActions(context)})
  }
  const run=lab.snapshot()
  return {
    allowance,
    fixture:{turns:run.budget.turns,estimatedTokens:run.budget.estimatedTokens,schemaBytes,outcome:run.status,
      orders:run.output?.allocations.length,costCents:run.output?.totalCents},
    fits:run.status==='SUCCESS' && run.budget.turns<=allowance.maxCloudLeases &&
      run.budget.estimatedTokens<=allowance.maxEstimatedTokens,
  }
}
