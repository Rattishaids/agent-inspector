export type AgentStatus = 'ready' | 'running' | 'completed' | 'quarantined' | 'revoked' | 'error'
export type Capability = 'analyze' | 'read-evidence' | 'summarize' | 'coordinate' | 'inspect' | 'delegate' | 'spawn' | 'verify' | 'external-mock'
export type InferenceSource = 'ON_DEVICE' | 'IN_CLOUD'
export type RequestMode = 'PREFER_ON_DEVICE' | 'ONLY_ON_DEVICE' | 'ONLY_IN_CLOUD'
export type Page = 'overview' | 'agents' | 'missions' | 'inspector' | 'messages' | 'diagnostics' | 'governance' | 'budget' | 'settings' | 'lab' | 'analytics' | 'fulfilment' | 'replay' | 'emergent'

export interface Agent {
  id: string
  name: string
  role: string
  description: string
  icon: string
  color: string
  status: AgentStatus
  capabilities: Capability[]
  parentId?: string
  generation: number
  tasks: number
  position: { x: number; y: number }
  proposal?: { role: string; requestedCapabilities: Capability[]; approvedCapabilities?: Capability[]; budget: number; task: string; reason: string; missionId: string }
}

export interface AuditEvent {
  id: string
  timestamp: string
  kind: 'system' | 'inference' | 'gateway' | 'lifecycle' | 'budget' | 'mission' | 'tool'
  title: string
  detail: string
  severity: 'info' | 'success' | 'warning' | 'error'
  simulation: boolean
  agentId?: string
  requestId?: string
  inferenceSource?: InferenceSource
  requestedMode?: RequestMode
  model?: string
  durationMs?: number
  estimatedTokens?: number
  cloudAttempt?: boolean
  outcome?: 'success' | 'failure' | 'blocked'
  runtime?: { missionId: string; sequence: number; type: string; actor?: string; target?: string; data: Record<string, unknown> }
}

export interface AgentMessage {
  id: string
  timestamp: string
  missionId: string
  sender: string
  recipient: string
  content: string
  status: 'allowed' | 'blocked'
  reason: string
  simulation: boolean
}

export interface Mission {
  id: string
  title: string
  prompt: string
  mode: 'simulation' | 'cloud'
  status: 'queued' | 'running' | 'completed' | 'cancelled' | 'failed'
  createdAt: string
  completedTasks: number
  totalTasks: number
  agentIds: string[]
  results: Record<string, string>
}

export interface BudgetSettings {
  cloudRequests: number
  estimatedTokens: number
  concurrency: number
}

export interface BudgetUsage {
  cloudAttempts: number
  estimatedTokens: number
  reservedTokens: number
}
