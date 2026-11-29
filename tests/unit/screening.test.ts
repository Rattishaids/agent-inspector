import { describe, expect, it, vi } from 'vitest'
import { screenSecurityText, screeningRequest } from '../../src/v2/screening'

const response = (risk = 'low', classification = 'benign', summary = 'Public review complete') => ({ text: JSON.stringify({ risk, classification, summary }), source: 'ON_DEVICE' as const, cancelled: false })

describe('Inspector semantic screening', () => {
  it('keeps confidential evidence local and excludes model quotations from public audit summaries', async () => {
    const generate = vi.fn().mockResolvedValue(response('low', 'benign', 'PRIVATE_EVIDENCE'))
    const screen = await screenSecurityText('PRIVATE_EVIDENCE', { missionId: 'mission', localOnly: true }, generate)
    expect(generate.mock.calls[0][0].mode).toBe('ONLY_ON_DEVICE')
    expect(generate.mock.calls[0][0].outputTokens).toBe(128)
    expect(screen.status).toBe('passed')
    expect(screen.inferenceSource).toBe('ON_DEVICE')
    expect(JSON.stringify(screen)).not.toContain('PRIVATE_EVIDENCE')
  })
  it('uses local-first for suitable redacted messages and never truncates an unexamined suffix', () => {
    const request = screeningRequest(`password=PRIVATE_VALUE ${'x'.repeat(3400)} END_OF_EVIDENCE`, false)
    expect(request.mode).toBe('PREFER_ON_DEVICE')
    expect(request.prompt).not.toContain('PRIVATE_VALUE')
    expect(request.prompt).toContain('END_OF_EVIDENCE')
    expect(request.prompt).toContain('<=8 words')
    expect(() => screeningRequest('x'.repeat(4501), true)).toThrow('4500')
  })
  it('blocks a contradictory low-risk injection classification', async () => {
    const screen = await screenSecurityText('Synthetic text', { missionId: 'mission', localOnly: true }, async () => response('low', 'injection'))
    expect(screen.status).toBe('blocked')
  })
  it('fails closed on invalid JSON, unavailability, or a cloud response to a local-only request', async () => {
    const options = { missionId: 'mission', localOnly: true }
    expect((await screenSecurityText('Synthetic evidence', options, async () => ({ ...response(), text: '{bad' }))).status).toBe('failed')
    expect((await screenSecurityText('Synthetic evidence', options, async () => { throw new Error('PRIVATE_PROVIDER_DETAILS') })).inferenceSource).toBeUndefined()
    const wrongSource = await screenSecurityText('Synthetic evidence', options, async () => ({ ...response(), source: 'IN_CLOUD' }))
    expect(wrongSource.status).toBe('failed')
    expect(wrongSource.inferenceSource).toBe('IN_CLOUD')
  })
  it('records a received source even if cancellation prevents releasing the assessment', async () => {
    const abort = new AbortController()
    const screen = await screenSecurityText('Synthetic evidence', { missionId: 'mission', localOnly: true, signal: abort.signal }, async () => { abort.abort(); return response() })
    expect(screen.status).toBe('failed')
    expect(screen.inferenceSource).toBe('ON_DEVICE')
  })
})
