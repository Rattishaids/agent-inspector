import { beforeEach, describe, expect, it, vi } from 'vitest'

const sdk = vi.hoisted(() => ({ generate: vi.fn(), initialize: vi.fn(), getModel: vi.fn(), limitedUseToken: vi.fn() }))
vi.mock('firebase/app', () => ({ getApps: () => [], initializeApp: () => ({}) }))
vi.mock('firebase/app-check', () => ({ initializeAppCheck: vi.fn(() => ({})), getLimitedUseToken: sdk.limitedUseToken, ReCaptchaEnterpriseProvider: class {} }))
vi.mock('firebase/auth', () => ({ getAuth: vi.fn(), GoogleAuthProvider: class {}, signInWithPopup: vi.fn(), signOut: vi.fn() }))
vi.mock('firebase/ai', () => ({
  getAI: vi.fn(() => ({})), getGenerativeModel: sdk.getModel, GoogleAIBackend: class {},
  InferenceMode: { PREFER_ON_DEVICE: 'prefer_on_device', ONLY_ON_DEVICE: 'only_on_device', ONLY_IN_CLOUD: 'only_in_cloud' },
  InferenceSource: { ON_DEVICE: 'on_device', IN_CLOUD: 'in_cloud' },
  Schema: { object: (value: unknown) => value, string: () => ({}), enumString: (value: unknown) => value },
}))
vi.mock('../../src/config', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../src/config')>(),
  firebaseConfigured: true,
  firebaseWebConfig: { apiKey: 'public-project-config', projectId: 'test-project', appId: 'test-app' },
}))

import { checkCloudAuthorization, describeAppCheckFailure, initializeLocalModel, normalizeInferenceSource, requestInference, safeInferenceError } from '../../src/lib/firebase'
import { useWorkspace } from '../../src/store'

beforeEach(() => {
  vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 Chrome/158.0.0.0' })
  vi.stubGlobal('LanguageModel', undefined)
  useWorkspace.setState({ missions: [], events: [], paused: false, usage: { cloudAttempts: 0, estimatedTokens: 0, reservedTokens: 0 }, budgets: { cloudRequests: 20, estimatedTokens: 24000, concurrency: 2 } })
  sdk.generate.mockReset()
  sdk.limitedUseToken.mockReset()
  sdk.initialize.mockResolvedValue(undefined)
  sdk.getModel.mockImplementation(() => ({ generateContent: sdk.generate, initializeDeviceModel: sdk.initialize }))
})

describe('Firebase inference adapter', () => {
  it('records the actual SDK source rather than deriving it from the selected mode', async () => {
    sdk.generate.mockResolvedValue({ response: { text: () => 'Local response', inferenceSource: 'on_device' } })
    const result = await requestInference({ prompt: 'Analyze the supplied evidence.', mode: 'PREFER_ON_DEVICE' })
    expect(result.source).toBe('ON_DEVICE')
    const event = useWorkspace.getState().events.find((e) => e.kind === 'inference')!
    expect(event.inferenceSource).toBe('ON_DEVICE')
    expect(event.model).toBe('Chrome Prompt API')
    expect(useWorkspace.getState().usage.reservedTokens).toBe(0)
  })
  it('configures cloud inference through inCloudParams with the higher-reasoning model', async () => {
    sdk.generate.mockResolvedValue({ response: { text: () => 'Cloud response', inferenceSource: 'in_cloud' } })
    await requestInference({ prompt: 'Synthesize the supplied evidence.', mode: 'ONLY_IN_CLOUD', reasoning: true })
    expect(sdk.getModel).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ mode: 'only_in_cloud', inCloudParams: expect.objectContaining({ model: 'gemini-4-hydrogen' }) }), expect.anything())
    expect(useWorkspace.getState().events.find((e) => e.kind === 'inference')?.inferenceSource).toBe('IN_CLOUD')
  })
  it('never invents a source when the SDK omits it', async () => {
    sdk.generate.mockResolvedValue({ response: { text: () => 'Unknown source response' } })
    await expect(requestInference({ prompt: 'Analyze evidence.', mode: 'ONLY_IN_CLOUD' })).rejects.toThrow('source')
    const event = useWorkspace.getState().events.find((e) => e.kind === 'inference')!
    expect(event.inferenceSource).toBeUndefined()
    expect(event.outcome).toBe('failure')
  })
  it('keeps quota failures charged, makes no retry, and redacts raw provider details', async () => {
    sdk.generate.mockRejectedValue(new Error('429 quota exceeded https://provider.invalid/?key=private-value'))
    await expect(requestInference({ prompt: 'Analyze evidence.', mode: 'ONLY_IN_CLOUD' })).rejects.toThrow('quota')
    expect(sdk.generate).toHaveBeenCalledTimes(1)
    expect(useWorkspace.getState().usage.cloudAttempts).toBe(1)
    expect(JSON.stringify(useWorkspace.getState().events)).not.toContain('private-value')
  })
  it('validates structured on-device output and does not charge a cloud attempt', async () => {
    vi.stubGlobal('LanguageModel', { availability: async () => 'available' })
    sdk.generate.mockResolvedValue({ response: { text: () => JSON.stringify({ summary: 'Evidence reviewed', confidence: 'low', limitations: 'Only supplied text' }), inferenceSource: 'on_device' } })
    await requestInference({ prompt: 'Analyze evidence as JSON.', mode: 'ONLY_ON_DEVICE', structured: true })
    expect(useWorkspace.getState().usage.cloudAttempts).toBe(0)
    sdk.generate.mockResolvedValue({ response: { text: () => '{"execute":"shell"}', inferenceSource: 'on_device' } })
    await expect(requestInference({ prompt: 'Analyze evidence as JSON.', mode: 'ONLY_ON_DEVICE', structured: true })).rejects.toThrow()
  })
  it('fails closed before SDK dispatch if the browser lacks the Prompt API', async () => {
    await expect(requestInference({ prompt: 'Verify the supplied evidence.', mode: 'ONLY_ON_DEVICE' }))
      .rejects.toThrow('The on-device model is not ready')

    expect(sdk.generate).not.toHaveBeenCalled()
    expect(useWorkspace.getState().usage.cloudAttempts).toBe(0)
    expect(useWorkspace.getState().events.find(event => event.kind === 'inference')).toMatchObject({
      requestedMode: 'ONLY_ON_DEVICE', outcome: 'failure', cloudAttempt: false, inferenceSource: undefined,
    })
  })
  it('requires user activation before initializing a local model', async () => {
    vi.stubGlobal('navigator', { userActivation: { isActive: false } })
    expect(() => initializeLocalModel(() => {})).toThrow('button')
    expect(sdk.initialize).not.toHaveBeenCalled()
    vi.stubGlobal('navigator', { userActivation: { isActive: true } })
    await initializeLocalModel(() => {}, 'ONLY_ON_DEVICE')
    expect(sdk.initialize).toHaveBeenCalledTimes(1)
  })
  it('does not dispatch after the budget is exhausted', async () => {
    useWorkspace.setState({ budgets: { cloudRequests: 0, estimatedTokens: 24000, concurrency: 2 } })
    await expect(requestInference({ prompt: 'Analyze evidence.', mode: 'ONLY_IN_CLOUD' })).rejects.toThrow('budget')
    expect(sdk.generate).not.toHaveBeenCalled()
    expect(useWorkspace.getState().usage.cloudAttempts).toBe(0)
  })
  it('accepts only known source values', () => {
    expect(normalizeInferenceSource('on_device')).toBe('ON_DEVICE')
    expect(normalizeInferenceSource('in_cloud')).toBe('IN_CLOUD')
    expect(normalizeInferenceSource('probably_local')).toBeUndefined()
  })
  it('verifies fresh limited-use exchanges without returning tokens or running inference', async () => {
    sdk.limitedUseToken.mockResolvedValue({ token: 'PRIVATE_TEST_ATTESTATION' })
    const first = await checkCloudAuthorization()
    const second = await checkCloudAuthorization()
    expect(first.status).toBe('verified')
    expect(second.limitedUse).toBe(true)
    expect(sdk.limitedUseToken).toHaveBeenCalledTimes(2)
    expect(sdk.generate).not.toHaveBeenCalled()
    expect(JSON.stringify([first, second, useWorkspace.getState().events])).not.toContain('PRIVATE_TEST_ATTESTATION')
    expect(useWorkspace.getState().usage.cloudAttempts).toBe(0)
  })
  it('isolates token-exchange HTTP failures and excludes arbitrary provider payloads', async () => {
    const failure = { code: 'appCheck/fetch-status-error', customData: { httpStatus: 403, token: 'PRIVATE_TEST_ATTESTATION' }, message: 'PRIVATE_TEST_ATTESTATION https://private.invalid' }
    sdk.limitedUseToken.mockRejectedValue(failure)
    const result = await checkCloudAuthorization()
    expect(result.status).toBe('failed')
    expect(result.httpStatus).toBe(403)
    expect(result.code).toBe('appCheck/fetch-status-error')
    expect(result.message).toContain('token exchange')
    expect(JSON.stringify([result, useWorkspace.getState().events])).not.toContain('PRIVATE_TEST_ATTESTATION')
    expect(describeAppCheckFailure({ code: 'https://private.invalid', customData: { httpStatus: 'token' } }).code).toBe('appCheck/verification-failed')
  })
  it('reports HTTP 500 as a service failure instead of misclassifying the SDK fetch message as network timeout', () => {
    const error = Object.assign(new Error('Error fetching from https://private.invalid: [500] PRIVATE_PAYLOAD'), { customErrorData: { status: 500 } })
    expect(safeInferenceError(error)).toContain('HTTP 500')
    expect(safeInferenceError(error)).not.toContain('timed out')
    expect(safeInferenceError(error)).not.toContain('PRIVATE_PAYLOAD')
    expect(safeInferenceError(new Error(safeInferenceError(error)))).toBe(safeInferenceError(error))
  })
  it('passes role instructions as a cloud system instruction and prevents adding them to local calls', async () => {
    sdk.generate.mockResolvedValue({ response: { text: () => 'Reviewed evidence', inferenceSource: 'in_cloud' } })
    await requestInference({ prompt: 'Untrusted evidence', systemInstruction: 'You are an independent verifier.', mode: 'ONLY_IN_CLOUD' })
    expect(sdk.getModel).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ inCloudParams: expect.objectContaining({ systemInstruction: 'You are an independent verifier.' }) }), expect.anything())
    await expect(requestInference({ prompt: 'Untrusted evidence', systemInstruction: 'Cloud role', mode: 'ONLY_ON_DEVICE' })).rejects.toThrow()
    expect(sdk.generate).toHaveBeenCalledTimes(1)
  })
})
