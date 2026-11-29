import { describe, expect, it } from 'vitest'
import { initialAgents } from '../../src/data/agents'
import { createNewborn, findingSchema, inspectMessage, inspectTool, promoteNewborn } from '../../src/runtime/security'

describe('Inspector gateway', () => {
  it('permits approved identities and rejects unregistered identities', () => {
    expect(inspectMessage({ sender: 'recon', recipient: 'inspector', content: 'Evidence review' }, initialAgents).allowed).toBe(true)
    expect(inspectMessage({ sender: 'unknown', recipient: 'inspector', content: 'Evidence review' }, initialAgents).allowed).toBe(false)
  })
  it('rejects oversized payloads and unknown fields', () => {
    expect(inspectMessage({ sender: 'recon', recipient: 'inspector', content: 'x'.repeat(8001) }, initialAgents).allowed).toBe(false)
    expect(inspectMessage({ sender: 'recon', recipient: 'inspector', content: 'ok', execute: 'shell' }, initialAgents).allowed).toBe(false)
  })
  it('blocks both quarantined senders and revoked recipients', () => {
    const agents = initialAgents.map((a) => ({ ...a, status: a.id === 'recon' ? 'quarantined' as const : a.status }))
    expect(inspectMessage({ sender: 'recon', recipient: 'inspector', content: 'hello' }, agents).allowed).toBe(false)
    const revoked = initialAgents.map((a) => ({ ...a, status: a.id === 'inspector' ? 'revoked' as const : a.status }))
    expect(inspectMessage({ sender: 'recon', recipient: 'inspector', content: 'hello' }, revoked).allowed).toBe(false)
  })
  it('denies all local tools and unregistered cloud tools', () => {
    expect(inspectTool(initialAgents[0], 'read_evidence', 'local').allowed).toBe(false)
    expect(inspectTool(initialAgents[0], 'execute_shell', 'cloud').allowed).toBe(false)
    expect(inspectTool(initialAgents[0], 'read_evidence', 'cloud').allowed).toBe(true)
  })
  it('validates structured outputs before forwarding', () => {
    expect(findingSchema.safeParse({ summary: 'Review evidence', confidence: 'high', limitations: 'Only supplied text' }).success).toBe(true)
    expect(findingSchema.safeParse({ summary: 'Review', confidence: 'certain', execute: 'shell' }).success).toBe(false)
  })
})

describe('Newborn governance', () => {
  it('creates a quarantined agent with zero inherited privileges', () => {
    const baby = createNewborn('Evidence Specialist', initialAgents[0], initialAgents)
    expect(baby.status).toBe('quarantined')
    expect(baby.capabilities).toEqual([])
    expect(baby.generation).toBe(1)
    expect(inspectTool(baby, 'read_evidence', 'cloud').allowed).toBe(false)
  })
  it('requires valid sponsor identity and bounds approval to sponsor privileges', () => {
    const baby = createNewborn('Evidence Specialist', initialAgents[2], initialAgents)
    expect(() => promoteNewborn(baby, initialAgents[2], ['coordinate'])).toThrow()
    expect(() => promoteNewborn(baby, initialAgents[0], ['analyze'])).toThrow()
    expect(promoteNewborn(baby, initialAgents[2], ['analyze', 'read-evidence']).status).toBe('ready')
  })
  it('caps population, generations, and duplicate names', () => {
    expect(() => createNewborn('Recon', initialAgents[0], initialAgents)).toThrow()
    expect(() => createNewborn('Specialist', { ...initialAgents[0], generation: 2 }, initialAgents)).toThrow()
    expect(() => createNewborn('Specialist', initialAgents[0], Array.from({ length: 14 }, () => initialAgents[0]))).toThrow()
  })
})
