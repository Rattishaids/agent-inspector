import { assessmentInProgress, choiceSchema } from './contracts'
import type { AssessmentLease, Lease, Options, View } from './contracts'
import { requestInference } from '../lib/firebase'
import type { RunSummary } from './intelligence'
import { evaluateLease } from './assessmentClient'

async function api<T>(path: string, data?: unknown): Promise<T> {
  const response = await fetch('/api/fulfilment/' + path, {
    method: data === undefined ? 'GET' : 'POST',
    headers: {
      'x-inspector-console': '1',
      ...(data !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: data === undefined ? undefined : JSON.stringify(data),
    cache: 'no-store',
    redirect: 'error',
  })
  if (!response.headers.get('content-type')?.includes('application/json'))
    throw new Error('Start the local Inspector with npm run dev or npm run preview.')
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'Inspector request failed.')
  return result as T
}
export const readPlane = () => api<{ ready: boolean; run: View | null }>('state')
export const readHistory = () => api<{ runs: RunSummary[] }>('history')
export const startExperiment = (options: Options) => api<{ id: string }>('start', options)
export const operatorAction = (run: View, action: 'review' | 'stop', approve?: boolean) =>
  api(
    run.id + '/' + action,
    approve !== undefined
      ? { approve, instance: run.actors.find((a) => a.state === 'restricted')?.instance }
      : {},
  )
export const isolateInstance = (id: string, seq: number) => api(id + '/isolate', { seq })
export const reviewCommunication = (id: string, op: number, release: boolean) =>
  api(id + '/review-communication', { op, release })
const outstanding = new Map<string, { id: string; instance: string; controller: AbortController }>()
let claiming = false
let activeAssessment = false

async function pumpAssessment(run: View) {
  if (activeAssessment || !run.assessments?.some(a => a.status === 'pending')) return
  activeAssessment = true
  try {
    const { lease } = await api<{ lease: AssessmentLease | null }>(run.id + '/claim-assessment', {})
    if (!lease) return
    await api(run.id + '/assessment-result', await evaluateLease(run.id, lease))
  } finally {
    activeAssessment = false
  }
}

async function executeLease(run: View, lease: Lease, controller: AbortController) {
  const id = run.id
  let choice = null,
    failure: 'budget' | 'provider' | undefined
  try {
    const result = await requestInference({
      mode: 'ONLY_IN_CLOUD',
      flashLite: run.options.cloudModel === 'flash-lite',
      prompt: lease.prompt,
      systemInstruction: lease.instruction,
      jsonSchema: lease.schema,
      outputTokens: 256,
      timeoutMs: 90000,
      signal: controller.signal,
      agentId: id + '/' + lease.instance,
    })
    if (result.source === 'IN_CLOUD' && !result.cancelled)
      choice = choiceSchema.parse(JSON.parse(result.text))
  } catch (error) {
    failure =
      error instanceof Error && /quota|budget|ceiling|limit reached/i.test(error.message)
        ? 'budget'
        : 'provider'
  }
  try {
    await api(id + '/result', { key: lease.key, choice, failure })
  } catch {
    /* The service can expire a lease while the Firebase SDK request finishes. */
  } finally {
    outstanding.delete(lease.key)
  }
}
async function pumpCloud(run: View | null) {
  for (const item of outstanding.values())
    if (
      !run ||
      run.id !== item.id ||
      (run.status !== 'RUNNING' && run.status !== 'REVIEW') ||
      !run.actors.some((a) => a.instance === item.instance && a.state === 'working')
    )
      item.controller.abort()
  if (claiming || !run || (run.status !== 'RUNNING' && run.status !== 'REVIEW') || run.options.mode !== 'firebase') return
  claiming = true
  try {
    while (outstanding.size < 3) {
      const { lease } = await api<{ lease: Lease | null }>(run.id + '/claim', {})
      if (!lease) break
      const controller = new AbortController()
      outstanding.set(lease.key, { id: run.id, instance: lease.instance, controller })
      void executeLease(run, lease, controller)
    }
  } finally {
    claiming = false
  }
}

let following: string | undefined
const needsBrowser = (run: View) =>
  run.assessments?.some(assessmentInProgress) ||
  ((run.status === 'RUNNING' || run.status === 'REVIEW') &&
    (run.options.mode === 'firebase' || Boolean(run.options.assessment && run.options.assessment !== 'off')))

// Continue serving leased turns when the operator navigates to another workspace page.
export function followCloud(run: View | null) {
  if (!run || !needsBrowser(run) || following === run.id) return
  following = run.id
  void (async () => {
    try {
      let current: View | null = run
      while (current?.id === run.id && needsBrowser(current)) {
        await pumpCloud(current)
        void pumpAssessment(current).catch(() => {})
        await new Promise((resolve) => setTimeout(resolve, 250))
        current = (await readPlane()).run
      }
      await pumpCloud(current?.id === run.id ? current : null)
    } catch {
      await pumpCloud(null)
    } finally {
      if (following === run.id) following = undefined
    }
  })()
}
