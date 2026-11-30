import type { EmergentView } from './contracts'

export type Recording = 'normal'|'controlled'|'optimization'|'coordination'

export async function readRecordedEmergent(recording:Recording):Promise<EmergentView|null> {
  const response=await fetch(import.meta.env.BASE_URL+`emergent-recording-${recording}.json`, {redirect:'error'})
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return null
  const view:EmergentView=await response.json()
  const scenario=recording==='controlled'?'controlled':'normal'
  if (view.options?.mode!=='firebase' || view.options.scenario!==scenario || !view.ended || view.status==='RUNNING' ||
    !view.workers?.length || !view.events?.length || !Array.isArray(view.receipts)) return null
  return view
}
