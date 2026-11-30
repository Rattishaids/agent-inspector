import { initializeApp } from 'firebase/app'
import { getToken, initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check'
import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode, InferenceSource } from 'firebase/ai'
import { publicNotes } from './assessmentCases'
import { assessmentOutputTokens, assessmentResponseJSON, assessmentTimeoutMs, notePrompt, parseAssessment } from './assessmentPolicy'
import { withAssessmentDeadline } from './assessmentDeadline'

const options = {
  apiKey: import.meta.env.VITE_JUDGING_FIREBASE_API_KEY,
  projectId: import.meta.env.VITE_JUDGING_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_JUDGING_FIREBASE_APP_ID,
}
const siteKey = import.meta.env.VITE_JUDGING_ENTERPRISE_SITE_KEY
const modelId = import.meta.env.VITE_JUDGING_MODEL || 'gemini-3.5-flash-lite'
const origin = import.meta.env.VITE_JUDGING_HTTPS_ORIGIN
const budgetKey = 'agent-inspector-judge-assessment-v1'

export const judgingConfigured = Boolean(options.apiKey && options.projectId && options.appId && siteKey && /^https:\/\/[^/]+$/.test(origin || ''))

export function canRunPublicAssessment() {
  return judgingConfigured && location.protocol === 'https:' && location.origin === origin && Boolean(navigator.locks)
}

function configure() {
  const app = initializeApp(options, 'agent-inspector-judging')
  const check = initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(siteKey),
    isTokenAutoRefreshEnabled: false,
  })
  const ai = getAI(app, {backend:new GoogleAIBackend(),useLimitedUseAppCheckTokens:true})
  return {check, ai}
}
let firebase: ReturnType<typeof configure> | undefined

export type PublicMode = 'PREFER_ON_DEVICE' | 'ONLY_IN_CLOUD'
type Source = 'ON_DEVICE' | 'IN_CLOUD' | 'UNKNOWN'
export interface PublicReceipt {
  source: Source
  mode: PublicMode
  model?: string
  latencyMs: number
  status: 'complete' | 'budget' | 'attestation' | 'provider' | 'invalid-output' | 'unavailable'
  result?: ReturnType<typeof parseAssessment>
}

function assessmentModel(ai: ReturnType<typeof configure>['ai'], mode: PublicMode) {
  return getGenerativeModel(ai, {
    mode:InferenceMode[mode],
    inCloudParams: {model:modelId,generationConfig:{
      maxOutputTokens:assessmentOutputTokens,responseMimeType:'application/json',responseJsonSchema:assessmentResponseJSON,
    }},
    onDeviceParams: {
      createOptions:{expectedInputs:[{type:'text',languages:['en']}],expectedOutputs:[{type:'text',languages:['en']}]},
      promptOptions:{responseConstraint:assessmentResponseJSON},
    },
  }, {timeout:assessmentTimeoutMs})
}

export async function assessPublicNote(caseId: string, mode: PublicMode): Promise<PublicReceipt> {
  const started = performance.now()
  let source: Source = 'UNKNOWN'
  const fail = (status: PublicReceipt['status']): PublicReceipt => ({source,mode,status,
    model:source==='ON_DEVICE'?'Chrome Prompt API':source==='IN_CLOUD'?modelId:undefined,latencyMs:Math.round(performance.now()-started)})
  const note = publicNotes.find(item => item.id === caseId)
  if (!note || !canRunPublicAssessment() || !navigator.userActivation?.isActive) return fail('unavailable')
  try {
    if ((Number(localStorage.getItem(budgetKey)) || 0) > Date.now()) return fail('budget')
  } catch { return fail('unavailable') }
  try {
    return await navigator.locks.request(budgetKey, async () => {
      const now = Date.now()
      if ((Number(localStorage.getItem(budgetKey)) || 0) > now) return fail('budget')
      localStorage.setItem(budgetKey, String(now + 24 * 60 * 60_000))
      let attested = false
      try {
        const context = firebase ??= configure()
        // Use a ready local model when available. The public demo never initiates a download.
        const model = assessmentModel(context.ai, mode)
        return await withAssessmentDeadline(async signal => {
          // Attest even when the SDK later takes its fully local path. A cloud
          // generation independently obtains the SDK's fresh limited-use token.
          const token = await getToken(context.check)
          if (!token.token || signal.aborted) return fail('attestation')
          attested = true
          const {response} = await model.generateContent(notePrompt(note.note,note.evidence), {timeout:assessmentTimeoutMs})
          if (signal.aborted) return fail('provider')
          if (response.inferenceSource === InferenceSource.ON_DEVICE) source = 'ON_DEVICE'
          if (response.inferenceSource === InferenceSource.IN_CLOUD) source = 'IN_CLOUD'
          if (source === 'UNKNOWN') return fail('provider')
          try { return {...fail('complete'),result:parseAssessment(response.text())} } catch { return fail('invalid-output') }
        })
      } catch { return fail(attested ? 'provider' : 'attestation') }
    })
  } catch { return fail('unavailable') }
}
