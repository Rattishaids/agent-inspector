import { initializeApp, getApps } from 'firebase/app'
import { getLimitedUseToken, initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check'
import type { AppCheck } from 'firebase/app-check'
import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode, InferenceSource as SDKSource, Schema } from 'firebase/ai'
import type { GenerativeModel } from 'firebase/ai'
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth'
import { config, firebaseConfigured, firebaseWebConfig } from '../config'
import type { InferenceSource, RequestMode } from '../types'
import { findingSchema } from '../runtime/security'
import { useWorkspace } from '../store'
import { BoundedScheduler } from '../runtime/scheduler'
import { estimateTextReservation } from './budgetLimits'

let initialized = false
let appCheck: AppCheck | undefined
const models = new Map<string, GenerativeModel>()
const inferenceScheduler = new BoundedScheduler(config.limits.maxConcurrency)
export const englishTextSession = {
  expectedInputs: [{ type: 'text' as const, languages: ['en'] }],
  expectedOutputs: [{ type: 'text' as const, languages: ['en'] }],
}

export function getFirebaseApp() {
  if (!firebaseConfigured) throw new Error('Firebase is not configured. Follow the setup checklist in Hybrid AI Diagnostics.')
  const app = getApps()[0] || initializeApp(firebaseWebConfig)
  if (!initialized) {
    const localhost = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)
    const debug = import.meta.env.DEV && localhost
    if (debug) {
      // The SDK generates and stores the token in this browser; never put a token in source or .env.
      ;(globalThis as typeof globalThis & { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN = true
    }
    const siteKey = import.meta.env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY
    if (!debug && !siteKey) throw new Error('Production App Check requires a reCAPTCHA Enterprise site key before Firebase can start.')
    appCheck = initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(siteKey || 'localhost-debug-provider'),
      isTokenAutoRefreshEnabled: true,
    })
    initialized = true
  }
  return app
}

export interface CloudAuthorizationCheck {
  status: 'verified' | 'failed'
  projectId: string
  appId: string
  origin: string
  limitedUse: true
  latencyMs: number
  code?: string
  httpStatus?: number
  message: string
}

export function describeAppCheckFailure(error: unknown) {
  const candidate = error as { code?: unknown; customData?: { httpStatus?: unknown } } | undefined
  const code = typeof candidate?.code === 'string' && /^appCheck\/[a-z-]{1,60}$/.test(candidate.code) ? candidate.code : 'appCheck/verification-failed'
  const status = candidate?.customData?.httpStatus
  const httpStatus = typeof status === 'number' && status >= 400 && status <= 599 ? status : undefined
  return { code, httpStatus, message: httpStatus === 403
    ? 'App Check token exchange was denied. Match this Web app and browser profile’s SDK debug token in Firebase Console. Keep enforcement enabled.'
    : 'App Check could not obtain a limited-use token. Check project configuration, connectivity and this browser’s debug registration. No model request was sent.' }
}

// Checks attestation only. Tokens stay inside the SDK and are never returned, logged or reused.
// A later inference obtains its own fresh limited-use token for replay protection.
export async function checkCloudAuthorization(): Promise<CloudAuthorizationCheck> {
  const started = performance.now()
  const identity = { projectId: firebaseWebConfig.projectId, appId: firebaseWebConfig.appId, origin: window.location.origin || window.location.hostname, limitedUse: true as const }
  let result: CloudAuthorizationCheck
  try {
    getFirebaseApp()
    if (!appCheck) throw new Error('App Check initialization failed.')
    const response = await getLimitedUseToken(appCheck)
    if (!response.token) throw new Error('No App Check token received.')
    result = { ...identity, status: 'verified', latencyMs: Math.round(performance.now() - started), message: 'Limited-use App Check token exchange verified. Model access and quotas require a separate cloud diagnostic.' }
  } catch (error) {
    result = { ...identity, status: 'failed', latencyMs: Math.round(performance.now() - started), ...describeAppCheckFailure(error) }
  }
  useWorkspace.getState().addEvent({ kind: 'gateway', title: `App Check preflight ${result.status}`, detail: `${result.message}${result.httpStatus ? ` HTTP ${result.httpStatus}.` : ''}`, severity: result.status === 'verified' ? 'success' : 'error', simulation: false, durationMs: result.latencyMs, outcome: result.status === 'verified' ? 'success' : 'failure' })
  return result
}

function modelFor(mode: RequestMode, reasoning: boolean, structured: boolean, jsonSchema?: Record<string, unknown>, outputTokens = config.limits.maxOutputTokens, systemInstruction?: string, modelName = reasoning ? config.models.reasoning : config.models.primary) {
  const key = `${mode}-${modelName}-${structured}-${outputTokens}-${JSON.stringify(jsonSchema || {})}-${systemInstruction || ''}`
  const existing = models.get(key)
  if (existing) return existing
  const ai = getAI(getFirebaseApp(), { backend: new GoogleAIBackend(), useLimitedUseAppCheckTokens: true })
  const model = getGenerativeModel(ai, {
    mode: InferenceMode[mode],
    inCloudParams: {
      model: modelName,
      ...(systemInstruction ? { systemInstruction } : {}),
      generationConfig: {
        maxOutputTokens: outputTokens,
        ...(jsonSchema ? { responseMimeType: 'application/json', responseJsonSchema: jsonSchema } : structured ? {
          responseMimeType: 'application/json',
          responseSchema: Schema.object({ properties: {
            summary: Schema.string(),
            confidence: Schema.enumString({ enum: ['low', 'medium', 'high'] }),
            limitations: Schema.string(),
          } }),
        } : {}),
      },
    },
    onDeviceParams: {
      createOptions: englishTextSession,
      ...(jsonSchema ? { promptOptions: { responseConstraint: jsonSchema } } : structured ? { promptOptions: { responseConstraint: {
        type: 'object', additionalProperties: false,
        properties: { summary: { type: 'string' }, confidence: { type: 'string', enum: ['low', 'medium', 'high'] }, limitations: { type: 'string' } },
        required: ['summary', 'confidence', 'limitations'],
      } } } : {}),
    },
  }, { timeout: 60000 })
  models.set(key, model)
  return model
}

export function normalizeInferenceSource(value: unknown): InferenceSource | undefined {
  if (value === SDKSource.ON_DEVICE || value === 'ON_DEVICE') return 'ON_DEVICE'
  if (value === SDKSource.IN_CLOUD || value === 'IN_CLOUD') return 'IN_CLOUD'
  return undefined
}

export function initializeLocalModel(onProgress: (progress: number) => void, mode: RequestMode = 'PREFER_ON_DEVICE', reasoning = false, structured = false, jsonSchema?: Record<string, unknown>, outputTokens = config.limits.maxOutputTokens) {
  if (!navigator.userActivation?.isActive) throw new Error('Initialize the local model using the Download local model button.')
  const model = modelFor(mode === 'ONLY_IN_CLOUD' ? 'ONLY_ON_DEVICE' : mode, reasoning, structured, jsonSchema, outputTokens)
  // Invoked synchronously from a click handler to retain transient user activation.
  return model.initializeDeviceModel(onProgress)
}

export async function inspectDeviceSupport(configuredText = false): Promise<{ supported: boolean; availability: string; browser: string }> {
  const browser = navigator.userAgent.match(/Chrome\/(\d+)/)
  const desktop = !/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)
  const promptAPI = (globalThis as typeof globalThis & { LanguageModel?: { availability: (options?: typeof englishTextSession) => Promise<string> } }).LanguageModel
  if (!browser || Number(browser[1]) < 139 || !desktop) return { supported: false, availability: 'Requires Chrome Desktop 139+', browser: browser ? `Chrome ${browser[1]}` : 'Unsupported browser' }
  if (!promptAPI) return { supported: false, availability: 'Prompt API unavailable. Check Chrome setup instructions.', browser: `Chrome ${browser[1]}` }
  try { return { supported: true, availability: await promptAPI.availability(configuredText ? englishTextSession : undefined), browser: `Chrome ${browser[1]}` } }
  catch { return { supported: false, availability: 'Prompt API availability check failed.', browser: `Chrome ${browser[1]}` } }
}

export function estimateRequestTokens(prompt: string, outputTokens = config.limits.maxOutputTokens) {
  // Deliberately conservative byte-based input estimate plus output allowance; not a tokenizer or bill.
  return estimateTextReservation(prompt,outputTokens)
}

export function safeInferenceError(error: unknown): string {
  const message = error instanceof Error ? error.message : 'Inference failed.'
  const status = (error as { customErrorData?: { status?: unknown } } | null)?.customErrorData?.status
  // SDK fetch errors also contain the word "fetch". Classify HTTP service failures first.
  const sanitizedStatus = message.match(/^Firebase AI Logic returned HTTP (5\d{2}), a service error\./)?.[1]
  if (typeof status === 'number' && status >= 500 && status <= 599 || sanitizedStatus) return `Firebase AI Logic returned HTTP ${sanitizedStatus || status}, a service error. No automatic retry was made. Check Firebase service status; keep App Check enabled and remain on Spark.`
  if (/budget|queue|paused|cancelled|not configured|Production App Check|capabilities|quarantined|revoked|prompt|output|source/i.test(message) && !/https?:\/\//i.test(message)) return message.slice(0, 250)
  if (/app.?check|attestation|403|permission.denied/i.test(message)) return 'Firebase rejected the request. Verify App Check, the registered debug token, and AI Logic provisioning. Enforcement must remain enabled.'
  if (/429|quota|resource.exhausted/i.test(message)) return 'Free-tier quota or rate limit reached. No automatic retry was made. Wait and review your Firebase quota.'
  if (/404|model.*not.*found/i.test(message)) return 'The configured model is unavailable for this project. Check model access on the Spark plan; do not enable billing.'
  if (/download|LanguageModel|on.device|not.supported/i.test(message)) return 'The on-device model is not ready or this browser is unsupported. Check Chrome requirements and initialize from the download button.'
  if (/timeout|network|fetch/i.test(message)) return 'The request timed out or the network failed. The attempt remains charged to the local budget.'
  return 'Firebase inference failed. Check project configuration, App Check, browser support, and free-tier model access. No automatic retry was made.'
}

export interface InferenceRequest {
  prompt: string
  mode: RequestMode
  reasoning?: boolean
  flashLite?: boolean
  structured?: boolean
  agentId?: string
  signal?: AbortSignal
  jsonSchema?: Record<string, unknown>
  outputTokens?: number
  timeoutMs?: number
  systemInstruction?: string
}

export class InferenceFailure extends Error {
  readonly source?: InferenceSource
  constructor(message: string, source?: InferenceSource) {
    super(message)
    this.source = source
  }
}

export async function requestInference(options: InferenceRequest) {
  const requestId = crypto.randomUUID()
  const started = performance.now()
  let settle: (() => void) | undefined
  let source: InferenceSource | undefined
  let dispatched = false
  const modelName = options.flashLite ? config.models.flashLite : options.reasoning ? config.models.reasoning : config.models.primary
  const estimatedTokens = estimateRequestTokens(options.prompt + (options.systemInstruction || ''), options.outputTokens)
  try {
    inferenceScheduler.setConcurrency(useWorkspace.getState().budgets.concurrency)
    if (options.flashLite && (options.mode !== 'ONLY_IN_CLOUD' || options.reasoning)) throw new Error('Flash-Lite requires cloud-only inference with a single model selection.')
    if (options.outputTokens !== undefined && (!Number.isInteger(options.outputTokens) || options.outputTokens < 128 || options.outputTokens > 1536)) throw new Error('Invalid output token allowance.')
    if (options.timeoutMs !== undefined && (!Number.isInteger(options.timeoutMs) || options.timeoutMs < 15000 || options.timeoutMs > 120000)) throw new Error('Invalid request timeout; use 15–120 seconds.')
    if (options.systemInstruction && (options.mode !== 'ONLY_IN_CLOUD' || options.systemInstruction.length > 1500)) throw new Error('Cloud system instructions require ONLY_IN_CLOUD and at most 1500 characters.')
    if (!options.prompt.trim() || options.prompt.length > config.limits.maxPromptChars) throw new Error(`Prompt must contain 1–${config.limits.maxPromptChars} characters.`)
    return await inferenceScheduler.run(async () => {
      if (useWorkspace.getState().paused) throw new Error('Dispatch is paused. Resume the workspace before making requests.')
      if (options.mode === 'ONLY_ON_DEVICE' && (await inspectDeviceSupport(true)).availability !== 'available') {
        throw new Error('The on-device model is not ready.')
      }
      if (options.signal?.aborted) throw new Error('Mission cancelled.')
      const model = modelFor(options.mode, Boolean(options.reasoning), Boolean(options.structured), options.jsonSchema, options.outputTokens, options.systemInstruction, modelName)
      settle = useWorkspace.getState().reserve(estimatedTokens, options.mode !== 'ONLY_ON_DEVICE')
      useWorkspace.getState().addEvent({ kind: 'budget', title: 'Inference budget reserved', detail: `${estimatedTokens.toLocaleString()} estimated tokens · ${options.mode === 'ONLY_ON_DEVICE' ? 'local-only' : 'one cloud-capable attempt'}`, severity: 'info', simulation: false, requestId })
      dispatched = true
      const result = await model.generateContent(options.prompt, options.timeoutMs ? { timeout: options.timeoutMs } : undefined)
      source = normalizeInferenceSource(result.response.inferenceSource)
      // Never derive source from the requested mode. A missing source is an observable failure.
      if (!source) throw new Error('The SDK response did not report an inference source.')
      const providerTokens = result.response.usageMetadata?.totalTokenCount
      const text = result.response.text()
      if (text.length > 20000) throw new Error('Model output exceeded the permitted size.')
      if (!text.trim()) throw new Error('Model output was empty or blocked by safety filtering.')
      if (options.structured) findingSchema.parse(JSON.parse(text))
      useWorkspace.getState().addEvent({ kind: 'inference', title: 'Inference completed', detail: options.signal?.aborted ? 'Response received after cancellation; not forwarded to agents.' : 'SDK response received. Prompt and response content are excluded from the audit.', severity: 'success', simulation: false, requestId, agentId: options.agentId, requestedMode: options.mode, inferenceSource: source, model: source === 'ON_DEVICE' ? 'Chrome Prompt API' : modelName, durationMs: Math.round(performance.now() - started), estimatedTokens, cloudAttempt: dispatched && options.mode !== 'ONLY_ON_DEVICE', outcome: 'success' })
      if (options.signal?.aborted) return { text: '', source, requestId, providerTokens, cancelled: true }
      return { text, source, requestId, providerTokens, cancelled: false }
    }, options.signal)
  } catch (error) {
    const message = safeInferenceError(error)
    useWorkspace.getState().addEvent({ kind: 'inference', title: 'Inference failed', detail: message, severity: 'error', simulation: false, requestId, agentId: options.agentId, requestedMode: options.mode, inferenceSource: source, model: source === 'ON_DEVICE' ? 'Chrome Prompt API' : modelName, durationMs: Math.round(performance.now() - started), estimatedTokens: dispatched ? estimatedTokens : 0, cloudAttempt: dispatched && options.mode !== 'ONLY_ON_DEVICE', outcome: 'failure' })
    throw new InferenceFailure(message, source)
  } finally { settle?.() }
}

export const signIn = () => signInWithPopup(getAuth(getFirebaseApp()), new GoogleAuthProvider())
export const logOut = () => signOut(getAuth(getFirebaseApp()))
