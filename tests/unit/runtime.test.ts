import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { initialAgents, demoEvidence } from '../../src/data/agents'
import { useWorkspace } from '../../src/store'
import { cancelMission, startMission } from '../../src/runtime/engine'

beforeEach(() => {
  vi.useFakeTimers()
  useWorkspace.setState({ agents: structuredClone(initialAgents), missions: [], events: [], messages: [], paused: false, usage: { cloudAttempts: 0, estimatedTokens: 0, reservedTokens: 0 }, budgets: { cloudRequests: 20, estimatedTokens: 24000, concurrency: 2 } })
})
afterEach(() => vi.useRealTimers())

describe('Governed mission runtime', () => {
  it('completes all ten simulation tasks without charging inference budgets', async () => {
    const run = startMission({ title: 'Test simulation', prompt: demoEvidence, mode: 'simulation' })
    await vi.runAllTimersAsync(); await run
    const state = useWorkspace.getState()
    expect(state.missions[0].status).toBe('completed')
    expect(state.missions[0].completedTasks).toBe(10)
    expect(state.messages).toHaveLength(20)
    expect(state.events.filter((e) => e.kind === 'gateway').every((e) => e.simulation && e.outcome === 'success')).toBe(true)
    expect(state.events.some((e) => e.kind === 'inference')).toBe(false)
    expect(state.usage.cloudAttempts).toBe(0)
  })
  it('cancels queued tasks and does not forward unfinished findings', async () => {
    const run = startMission({ title: 'Cancellation test', prompt: demoEvidence, mode: 'simulation' })
    await vi.advanceTimersByTimeAsync(10)
    const id = useWorkspace.getState().missions[0].id
    cancelMission(id)
    await vi.runAllTimersAsync(); await run
    const state = useWorkspace.getState()
    expect(state.missions[0].status).toBe('cancelled')
    expect(state.missions[0].completedTasks).toBe(0)
    expect(state.agents.some((a) => a.status === 'running')).toBe(false)
    expect(state.messages.every((m) => m.sender === 'orchestrator')).toBe(true)
  })
  it('prevents overlapping missions and rejects dispatch while paused', async () => {
    const run = startMission({ title: 'First simulation', prompt: demoEvidence, mode: 'simulation' })
    await expect(startMission({ title: 'Second simulation', prompt: demoEvidence, mode: 'simulation' })).rejects.toThrow('already active')
    cancelMission(useWorkspace.getState().missions[0].id)
    await vi.runAllTimersAsync(); await run
    useWorkspace.getState().setPaused(true)
    await expect(startMission({ title: 'Paused simulation', prompt: demoEvidence, mode: 'simulation' })).rejects.toThrow('paused')
  })
})
