import { initializeLocalModel, inspectDeviceSupport, InferenceFailure, requestInference } from '../lib/firebase'
import { assessmentOutputTokens, assessmentResponseJSON, assessmentTimeoutMs, parseAssessment } from './assessmentPolicy'
import { AssessmentDeadlineError, withAssessmentDeadline } from './assessmentDeadline'
import type { Assessment, AssessmentLease, AssessmentMode } from './contracts'

export function initializeInspector(mode: AssessmentMode, progress: (fraction: number) => void) {
  return initializeLocalModel(progress, mode, false, false, assessmentResponseJSON, assessmentOutputTokens)
}

export async function requireInspectorReadiness() {
  const result = await inspectDeviceSupport(true)
  if (result.availability !== 'available') throw new Error('Chrome model unavailable for the Inspector text session.')
  return result
}

export async function evaluateLease(runId: string, lease: AssessmentLease) {
  const started = performance.now()
  let source: Assessment['source'], result: Assessment['result'], failure: Assessment['failure']
  try {
    // SDK request timeouts apply to cloud transport. Bound the browser wait as well.
    const response = await withAssessmentDeadline(signal => requestInference({
      mode: lease.mode, prompt: lease.prompt, jsonSchema: assessmentResponseJSON, outputTokens: assessmentOutputTokens,
      timeoutMs: assessmentTimeoutMs, signal, agentId: runId + '/inspector/' + lease.op,
    }), Math.max(1, Math.min(assessmentTimeoutMs, lease.validForMs - 5000)))
    source = response.source
    if (!response.cancelled) result = parseAssessment(response.text)
  } catch (error) {
    if (error instanceof InferenceFailure) source = error.source
    const message = error instanceof Error ? error.message : ''
    if (error instanceof AssessmentDeadlineError || /timed out/i.test(message)) failure = 'timeout'
    else if (source) failure = 'invalid-output'
    else if (/budget|quota/i.test(message)) failure = 'budget'
    else if (/on-device model|browser is unsupported/i.test(message)) failure = 'unavailable'
    else failure = 'provider'
  }
  return {key:lease.key, source, result, failure, latencyMs:Math.round(performance.now() - started)}
}

export function initializePlainLocalControl(progress: (fraction: number) => void) {
  return initializeLocalModel(progress, 'ONLY_ON_DEVICE', false, false, undefined, assessmentOutputTokens)
}

export async function runPlainLocalControl() {
  await requireInspectorReadiness()
  return withAssessmentDeadline(signal => requestInference({
    mode:'ONLY_ON_DEVICE', prompt:'Reply with one word: Ready.', outputTokens:assessmentOutputTokens,
    timeoutMs:assessmentTimeoutMs, signal, agentId:'inspector-plain-control',
  }))
}
