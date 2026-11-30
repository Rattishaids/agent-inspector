import { initializeApp } from 'firebase/app'
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check'
import { browserLocalPersistence, browserSessionPersistence, indexedDBLocalPersistence, initializeAuth } from 'firebase/auth'

const projectId = import.meta.env.VITE_JUDGING_FIREBASE_PROJECT_ID
const options = {
  projectId,
  apiKey: import.meta.env.VITE_JUDGING_FIREBASE_API_KEY,
  appId: import.meta.env.VITE_JUDGING_FIREBASE_APP_ID,
  authDomain: projectId + '.firebaseapp.com',
}
const siteKey = import.meta.env.VITE_JUDGING_ENTERPRISE_SITE_KEY
export const judgingOrigin = import.meta.env.VITE_JUDGING_HTTPS_ORIGIN
export const judgingConfigured = Boolean(options.apiKey && projectId && options.appId && siteKey && /^https:\/\/[^/]+$/.test(judgingOrigin || ''))

export function attestedJudgingApp(name: 'agent-inspector-judging' | 'agent-inspector-judging-access') {
  if (!judgingConfigured) throw new Error('Missing public judging configuration')
  const app = initializeApp(options, name)
  const check = initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(siteKey),
    isTokenAutoRefreshEnabled: false,
  })
  return {app,check}
}
function initializeJudgingAuth() {
  // Keep identity refreshes outside the advisory client's App Check cache and request lifecycle.
  const {app} = attestedJudgingApp('agent-inspector-judging-access')
  return initializeAuth(app, {
    persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence],
  })
}
let auth: ReturnType<typeof initializeJudgingAuth> | undefined
export function judgingAuth() {
  return auth ??= initializeJudgingAuth()
}
