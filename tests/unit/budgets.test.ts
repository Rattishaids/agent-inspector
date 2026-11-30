import { beforeEach, describe, expect, it } from 'vitest'
import { useWorkspace } from '../../src/store'
import { availableCampaignAllowance } from '../../src/lib/budgetLimits'

beforeEach(() => useWorkspace.setState({ missions: [], events: [], usage: { cloudAttempts: 0, estimatedTokens: 0, reservedTokens: 0 }, budgets: { cloudRequests: 2, estimatedTokens: 1000, concurrency: 2 } }))

describe('Budget reservations', () => {
  it('intersects a new mission allowance with the original persistent lifetime ceilings', () => {
    const allowance={maxCloudLeases:20,maxEstimatedTokens:24_000}
    expect(availableCampaignAllowance({cloudAttempts:0,estimatedTokens:0},allowance)).toEqual({cloudRequests:20,estimatedTokens:24_000})
    expect(availableCampaignAllowance({cloudAttempts:86,estimatedTokens:84_000},allowance)).toEqual({cloudRequests:14,estimatedTokens:16_000})
    expect(availableCampaignAllowance({cloudAttempts:100,estimatedTokens:100_000},allowance)).toEqual({cloudRequests:0,estimatedTokens:0})
  })
  it('reserves atomically before dispatch and cannot overspend', () => {
    const settle = useWorkspace.getState().reserve(600, true)
    expect(() => useWorkspace.getState().reserve(500, true)).toThrow('token budget')
    expect(useWorkspace.getState().usage).toEqual({ cloudAttempts: 1, estimatedTokens: 600, reservedTokens: 600 })
    settle(); settle()
    expect(useWorkspace.getState().usage).toEqual({ cloudAttempts: 1, estimatedTokens: 600, reservedTokens: 0 })
  })
  it('retains dispatched attempt charges after settlement', () => {
    useWorkspace.getState().reserve(100, true)()
    useWorkspace.getState().reserve(100, true)()
    expect(() => useWorkspace.getState().reserve(100, true)).toThrow('attempt budget')
    expect(useWorkspace.getState().usage.cloudAttempts).toBe(2)
  })
  it('charges local-only token estimates without cloud attempts', () => {
    useWorkspace.getState().reserve(100, false)()
    expect(useWorkspace.getState().usage.cloudAttempts).toBe(0)
    expect(useWorkspace.getState().usage.estimatedTokens).toBe(100)
  })
  it('rejects invalid estimates, excessive concurrency, and limits below usage', () => {
    expect(() => useWorkspace.getState().reserve(Number.NaN, true)).toThrow()
    useWorkspace.getState().reserve(400, true)()
    expect(() => useWorkspace.getState().setBudgets({ cloudRequests: 0, estimatedTokens: 1000, concurrency: 2 })).toThrow()
    expect(() => useWorkspace.getState().setBudgets({ cloudRequests: 2, estimatedTokens: 1000, concurrency: 8 })).toThrow()
  })
})
