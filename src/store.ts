import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { config } from './config'
import { initialAgents } from './data/agents'
import { persistEvent } from './lib/audit'
import { workspaceCeilings } from './lib/budgetLimits'
import type { Agent, AgentMessage, AuditEvent, BudgetSettings, BudgetUsage, Mission, Page } from './types'

interface Workspace {
  page: Page
  agents: Agent[]
  selectedAgent: string | null
  events: AuditEvent[]
  messages: AgentMessage[]
  missions: Mission[]
  budgets: BudgetSettings
  usage: BudgetUsage
  paused: boolean
  setPage: (page: Page) => void
  selectAgent: (id: string | null) => void
  updateAgent: (id: string, patch: Partial<Agent>) => void
  addAgent: (agent: Agent) => void
  addEvent: (event: Omit<AuditEvent, 'id' | 'timestamp'>) => void
  hydrateEvents: (events: AuditEvent[]) => void
  addMessage: (message: AgentMessage) => void
  addMission: (mission: Mission) => void
  updateMission: (id: string, patch: Partial<Mission>) => void
  reserve: (estimatedTokens: number, cloudPossible: boolean) => () => void
  setBudgets: (budget: BudgetSettings) => void
  setPaused: (paused: boolean) => void
}

export const useWorkspace = create<Workspace>()(persist((set, get) => ({
  page: typeof window !== 'undefined' && window.location.hash === '#replay' ? 'replay'
    : typeof window !== 'undefined' && window.location.hash === '#fulfilment' ? 'fulfilment'
    : typeof window !== 'undefined' && window.location.hash === '#emergent' ? 'emergent' : 'overview',
  agents: initialAgents,
  selectedAgent: null,
  events: [],
  messages: [],
  missions: [],
  budgets: { cloudRequests: config.limits.cloudRequests, estimatedTokens: config.limits.estimatedTokens, concurrency: config.limits.concurrency },
  usage: { cloudAttempts: 0, estimatedTokens: 0, reservedTokens: 0 },
  paused: false,
  setPage: (page) => set({ page }),
  selectAgent: (selectedAgent) => set({ selectedAgent }),
  updateAgent: (id, patch) => set((s) => ({ agents: s.agents.map((a) => a.id === id ? { ...a, ...patch } : a) })),
  addAgent: (agent) => set((s) => ({ agents: [...s.agents, agent] })),
  addEvent: (input) => {
    const event: AuditEvent = { ...input, id: crypto.randomUUID(), timestamp: new Date().toISOString() }
    set((s) => ({ events: [...s.events, event].slice(-2000) }))
    void persistEvent(event)
  },
  hydrateEvents: (events) => set((s) => ({ events: [...new Map([...events, ...s.events].map((e) => [e.id, e])).values()].sort((a, b) => a.timestamp.localeCompare(b.timestamp)).slice(-2000) })),
  addMessage: (message) => set((s) => ({ messages: [...s.messages, message].slice(-config.limits.maxMessages) })),
  addMission: (mission) => set((s) => ({ missions: [mission, ...s.missions].slice(0, 40) })),
  updateMission: (id, patch) => set((s) => ({ missions: s.missions.map((m) => m.id === id ? { ...m, ...patch } : m) })),
  reserve: (estimatedTokens, cloudPossible) => {
    const { budgets, usage } = get()
    if (!Number.isFinite(estimatedTokens) || estimatedTokens < 0) throw new Error('Invalid token estimate.')
    if (cloudPossible && usage.cloudAttempts + 1 > budgets.cloudRequests) throw new Error('Cloud attempt budget exhausted. Review limits in Budget controls.')
    if (usage.estimatedTokens + estimatedTokens > budgets.estimatedTokens) throw new Error('Estimated token budget exhausted. Review limits in Budget controls.')
    set({ usage: {
      cloudAttempts: usage.cloudAttempts + Number(cloudPossible),
      estimatedTokens: usage.estimatedTokens + estimatedTokens,
      reservedTokens: usage.reservedTokens + estimatedTokens,
    } })
    let settled = false
    return () => {
      if (settled) return
      settled = true
      set((s) => ({ usage: { ...s.usage, reservedTokens: Math.max(0, s.usage.reservedTokens - estimatedTokens) } }))
    }
  },
  setBudgets: (budgets) => {
    if (!Number.isInteger(budgets.cloudRequests) || budgets.cloudRequests < get().usage.cloudAttempts || budgets.cloudRequests > workspaceCeilings.cloudRequests) throw new Error('Cloud attempt limit must cover usage and cannot exceed 100.')
    if (!Number.isInteger(budgets.estimatedTokens) || budgets.estimatedTokens < get().usage.estimatedTokens || budgets.estimatedTokens > workspaceCeilings.estimatedTokens) throw new Error('Estimated token limit must cover usage and cannot exceed 100,000.')
    if (!Number.isInteger(budgets.concurrency) || budgets.concurrency < 1 || budgets.concurrency > config.limits.maxConcurrency) throw new Error('Concurrency must be between 1 and 3.')
    if (get().missions.some((m) => m.status === 'running' || m.status === 'queued')) throw new Error('Wait for the active mission to finish before changing budgets.')
    set({ budgets })
    get().addEvent({ kind: 'budget', title: 'Budget limits updated', detail: `${budgets.cloudRequests} cloud-capable attempts · ${budgets.estimatedTokens} estimated tokens · concurrency ${budgets.concurrency}`, severity: 'info', simulation: false })
  },
  setPaused: (paused) => set({ paused }),
}), {
  name: 'agent-inspector-workspace-v1',
  partialize: (s) => ({
    agents: s.agents.map((a) => ({ ...a, status: a.status === 'running' ? 'ready' : a.status })),
    budgets: s.budgets,
    usage: { ...s.usage, reservedTokens: 0 },
  }),
}))
