export const config = Object.freeze({
  models: {
    primary: import.meta.env.VITE_PRIMARY_MODEL || 'gemini-3.5-flash-lite',
    reasoning: import.meta.env.VITE_REASONING_MODEL || 'gemini-4-hydrogen',
    flashLite: import.meta.env.VITE_FLASH_LITE_MODEL || 'gemini-3.5-flash-lite',
  },
  limits: {
    concurrency: 2,
    maxConcurrency: 3,
    maxQueue: 24,
    maxAgents: 14,
    maxGeneration: 2,
    maxMessages: 250,
    maxPromptChars: 8000,
    maxOutputTokens: 512,
    cloudRequests: 20,
    estimatedTokens: 24000,
  },
})

export const firebaseWebConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
}

export const firebaseConfigured = ['apiKey', 'projectId', 'appId'].every(
  (key) => Boolean(firebaseWebConfig[key as keyof typeof firebaseWebConfig]),
)
