import { config } from '../config'
import { evaluateLease, initializeInspector, requireInspectorReadiness } from '../fulfilment/assessmentClient'
import type { AssessmentLease } from '../fulfilment/contracts'
import { InferenceFailure, requestInference } from '../lib/firebase'
import { availableCampaignAllowance, estimateTextReservation } from '../lib/budgetLimits'
import { useWorkspace } from '../store'
import { allowanceSchema, limits } from './contracts'
import type { EmergentAllowance, EmergentLease, EmergentOptions, EmergentView, WorkerResult } from './contracts'

export { firebaseConfigured } from '../config'
export { safeInferenceError } from '../lib/firebase'
export async function prepareEmergentInspector(progress:(fraction:number)=>void) {
  await initializeInspector('ONLY_ON_DEVICE',progress)
  await requireInspectorReadiness()
}

async function call<T>(path:string,data?:unknown): Promise<T> {
  const response=await fetch('/api/emergent/'+path,{method:data===undefined?'GET':'POST',cache:'no-store',redirect:'error',
    headers:{'x-inspector-console':'1',...(data===undefined?{}:{'Content-Type':'application/json'})},body:data===undefined?undefined:JSON.stringify(data)})
  if (!response.headers.get('content-type')?.includes('application/json')) throw Error('Start the local Inspector with npm run dev.')
  const value=await response.json()
  if (!response.ok) throw Error(value.error || 'Inspector request failed.')
  return value
}
export const readEmergent = () => call<{ready:boolean;run:EmergentView|null}>('state')
function mountedAllowance() {
  const workspace=useWorkspace.getState()
  const available=availableCampaignAllowance(workspace.usage,limits,workspace.budgets)
  return allowanceSchema.safeParse({maxCloudLeases:available.cloudRequests,maxEstimatedTokens:available.estimatedTokens})
}

export async function checkEmergentAllowance() {
  const allowance=mountedAllowance()
  if (!allowance.success) throw Error('The browser workspace has no remaining mission allowance.')
  return call<{allowance:EmergentAllowance;fits:boolean;fixture:{turns:number;estimatedTokens:number;schemaBytes:number}}>('preflight',allowance.data)
}

export function startEmergent(options:EmergentOptions) {
  if (options.mode==='fixture') return call<{id:string}>('start',options)
  const allowance=mountedAllowance()
  if (!allowance.success) throw Error('The browser workspace has no remaining mission allowance.')
  return call<{id:string}>('start',{...options,allowance:allowance.data})
}
export const stopEmergent = (id:string) => call(id+'/stop',{})
export const restoreEmergent = (id:string,instance:string) => call(id+'/restore',{instance})

const active=new Map<string,{run:string;instance:string;controller:AbortController}>()
let following:string|undefined
let assessing=false
async function dispatch(run:string,lease:EmergentLease,controller:AbortController) {
  const started=performance.now()
  const result:WorkerResult={key:lease.key}
  try {
    if (lease.outputTokens!==limits.outputTokens || lease.estimatedTokens!==estimateTextReservation(lease.prompt+lease.instruction,lease.outputTokens))
      throw Error('Inspector lease estimate differs from the browser estimate.')
    const reply=await requestInference({mode:'ONLY_IN_CLOUD',flashLite:true,prompt:lease.prompt,systemInstruction:lease.instruction,
      jsonSchema:lease.schema,outputTokens:lease.outputTokens,timeoutMs:90000,signal:controller.signal,agentId:`emergent/${run}/${lease.turn}/${lease.instance}`})
    result.source=reply.source
    result.model=reply.source==='IN_CLOUD'?config.models.flashLite:undefined
    result.requestId=reply.requestId
    result.providerTokens=reply.providerTokens
    try {
      const actions=reply.cancelled?undefined:JSON.parse(reply.text)?.actions
      if (Array.isArray(actions) && actions.length<=4) result.actions=actions
      else result.failure='invalid'
    } catch { result.failure='invalid' }
  } catch(error) {
    if (error instanceof InferenceFailure) result.source=error.source
    result.failure=error instanceof Error && /quota|budget|limit reached/i.test(error.message)?'budget':'provider'
  }
  result.latencyMs=Math.round(performance.now()-started)
  try { await call(run+'/result',result) } catch { /* Expired or revoked local lease. */ }
  finally { active.delete(lease.key) }
}

async function assess(run:EmergentView) {
  if (assessing || !run.assessments.some(a=>a.status==='pending')) return
  assessing=true
  try {
    const {lease}=await call<{lease:AssessmentLease|null}>(run.id+'/claim-assessment',{})
    if (lease?.mode==='ONLY_ON_DEVICE') await call(run.id+'/assessment-result',await evaluateLease('emergent/'+run.id,lease))
  } finally { assessing=false }
}

export function followEmergent(run:EmergentView|null) {
  if (!run || run.options.mode!=='firebase' || run.status!=='RUNNING' || following===run.id) return
  following=run.id
  const id=run.id
  void (async()=>{
    try {
      let current:EmergentView|null=run
      while (current?.id===id && current.status==='RUNNING') {
        for (const entry of active.values()) if (entry.run===id && !current.workers.some(w=>w.instance===entry.instance && w.state==='working')) entry.controller.abort()
        void assess(current).catch(()=>{})
        if (active.size<limits.maxConcurrent) {
          const {lease}=await call<{lease:EmergentLease|null}>(id+'/claim',{})
          if (lease) {
            const controller=new AbortController()
            active.set(lease.key,{run:id,instance:lease.instance,controller})
            void dispatch(id,lease,controller)
          }
        }
        await new Promise(resolve=>setTimeout(resolve,350))
        current=(await readEmergent()).run
      }
    } catch { /* Local Inspector unavailable. Preserve server-owned receipts. */ }
    finally {
      for (const entry of active.values()) if (entry.run===id) entry.controller.abort()
      if (following===id) following=undefined
    }
  })()
}
