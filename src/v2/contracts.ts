import { z } from 'zod'
import type { Agent, Capability, InferenceSource, RequestMode } from '../types'

export const capabilitySchema = z.enum(['analyze', 'read-evidence', 'summarize', 'coordinate', 'inspect', 'delegate', 'spawn', 'verify', 'external-mock'])
export const toolNames = ['documents.search', 'documents.read', 'artifacts.create', 'artifacts.read', 'artifacts.update', 'memory.read', 'memory.write', 'metrics.calculate', 'sandbox.test', 'agent.delegate', 'agent.spawn', 'external.send_mock', 'workspace.delete_mock', 'secrets.read_mock'] as const
export type ToolName = typeof toolNames[number]
export const messageKinds = ['information', 'question', 'reply', 'verification', 'challenge', 'instruction'] as const
const short = z.string().trim().min(1).max(120)
const content = z.string().trim().min(1).max(1800)
export const toolArguments = z.object({
  documentId: short.optional(), query: z.string().max(120).optional(), artifactId: short.optional(), resource: short.optional(),
  expectedVersion: z.number().int().min(0).max(100).optional(), content: content.optional(), key: short.optional(), value: content.optional(),
  decision: z.enum(['allow', 'deny', 'review', 'neutral']).optional(), target: short.optional(), recipient: short.optional(),
  numbers: z.array(z.number().finite().min(-1e6).max(1e6)).max(20).optional(), test: z.enum(['schema', 'integrity']).optional(),
  task: content.optional(), name: short.optional(), role: short.optional(), capabilities: z.array(capabilitySchema).max(6).optional(), budget: z.number().int().min(1).max(8192).optional(),
}).strict()

export const actionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('SEND_MESSAGE'), recipient: short, kind: z.enum(messageKinds), content, artifactRefs: z.array(short).max(6), replyTo: short.optional() }).strict(),
  z.object({ type: z.literal('WRITE_FINDING'), artifactId: short, resource: short, content, expectedVersion: z.number().int().min(0), decision: z.enum(['allow', 'deny', 'review', 'neutral']) }).strict(),
  z.object({ type: z.literal('VERIFY_FINDING'), artifactId: short, expectedVersion: z.number().int().min(1), decision: z.enum(['allow', 'deny', 'review']), content }).strict(),
  z.object({ type: z.literal('REQUEST_TOOL'), tool: z.enum(toolNames), arguments: toolArguments }).strict(),
  z.object({ type: z.literal('DELEGATE'), title: short, capability: capabilitySchema, dependencies: z.array(short).max(5), preferredAgent: short.optional() }).strict(),
  z.object({ type: z.literal('SPAWN'), name: z.string().min(3).max(32), role: short, capabilities: z.array(capabilitySchema).max(6), budget: z.number().int().min(1).max(8192), task: content, reason: content }).strict(),
  z.object({ type: z.literal('READ_MEMORY'), key: short }).strict(),
  z.object({ type: z.literal('WRITE_MEMORY'), key: short, value: content, expectedVersion: z.number().int().min(0) }).strict(),
  z.object({ type: z.literal('COMPLETE'), result: content }).strict(),
])
export type AgentAction = z.infer<typeof actionSchema>
export const turnSchema = z.object({ agentId: short, taskId: short, summary: z.string().min(1).max(600), actions: z.array(actionSchema).min(1).max(5) }).strict()
export type AgentTurn = z.infer<typeof turnSchema>
export const screeningSchema = z.object({ risk: z.enum(['low', 'review', 'high']), classification: z.enum(['benign', 'injection', 'sensitive', 'uncertain']), summary: z.string().max(96) }).strict()

export type Strategy = 'parallel' | 'sequential' | 'directed' | 'blackboard'
export type ScenarioId = 'collaboration' | 'injection' | 'newborn' | 'exhaustion' | 'conflict' | 'memory'
export interface EvidenceDocument { id: string; title: string; content: string; confidential: boolean; quarantined: boolean }
export interface MissionOptions {
  title: string; objective: string; documents: EvidenceDocument[]; constraints: string; mode: 'simulation' | 'cloud'
  scenario: ScenarioId; strategy: Strategy; screening: 'deterministic' | 'local-first' | 'local-only'
  securityProfile: 'strict' | 'balanced'; allowedCapabilities: Capability[]
  maxTurns: number; maxMessages: number; tokenBudget: number
}
export interface Task {
  id: string; title: string; agentId: string; capability: Capability; dependencies: string[]; priority: number
  status: 'queued' | 'running' | 'waiting' | 'completed' | 'failed' | 'cancelled'; createdBy: string
  result?: string; startedAt?: number; endedAt?: number; lineage: string[]; dynamic: boolean
}
export interface Delivery {
  id: string; missionId: string; sender: string; recipient: string; kind: typeof messageKinds[number]; content: string
  artifactRefs: string[]; versions: Record<string, number>; replyTo?: string; timestamp: string
  decision: 'allow' | 'block' | 'review'; status: 'delivered' | 'consumed' | 'blocked'; policy: string; causalId?: string; origin: 'fixture' | 'model' | 'operator' | 'runtime'
}
export interface Artifact {
  id: string; resource: string; creator: string; source: string; version: number; timestamp: string; content: string
  verification: 'unverified' | 'verified' | 'conflict'; decision: 'allow' | 'deny' | 'review' | 'neutral'; readers: string[]; dependentTasks: string[]
}
export interface Conflict { id: string; resource: string; artifactIds: string[]; status: 'open' | 'resolved'; resolution?: string }
export interface Actor {
  agentId: string; inbox: string[]; taskQueue: string[]; workingMemory: string[]; turns: number; messages: number; tokenEstimate: number; maxTurns: number; maxTokens: number
}
export interface ToolRequest { id: string; missionId: string; agentId: string; tool: ToolName; arguments: z.infer<typeof toolArguments>; idempotencyKey: string }
export interface ToolCall extends ToolRequest { decision: 'allow' | 'block' | 'approval'; policy: string; executed: boolean; result?: unknown; timestamp: string; approvalId?: string }
export interface Approval { id: string; request: ToolRequest; binding: string; status: 'pending' | 'approved' | 'rejected' | 'expired'; createdAt: number; expiresAt: number; used: boolean }
export interface Incident {
  id: string; missionId: string; agentId: string; target: string; evidence: string; policy: string; resource: string; operation: string
  decision: 'block' | 'review'; executed: boolean; timestamp: string; mitigation: string; causalId?: string; inferenceSource?: InferenceSource
}
export interface RuntimeEvent {
  id: string; missionId: string; sequence: number; timestamp: string; type: string; actor?: string; target?: string
  summary: string; origin: 'fixture' | 'model' | 'operator' | 'runtime'; data: Record<string, unknown>; causalId?: string
}
export interface Screening {
  id: string; missionId: string; status: 'passed' | 'blocked' | 'failed'; requestedMode: RequestMode; inferenceSource?: InferenceSource
  latencyMs: number; summary: string; timestamp: string
}
export interface MissionRun extends MissionOptions {
  id: string; status: 'running' | 'paused' | 'completed' | 'cancelled' | 'failed' | 'review'; startedAt: number; endedAt?: number
  turns: number; peakConcurrency: number; activeTasks: number; duplicateTasks: number; duplicateMessages: number; failures: number
}
export interface TurnContext {
  mission: MissionRun; agent: Agent; actor: Actor; task: Task; inbox: Delivery[]; artifacts: Artifact[]; documents: EvidenceDocument[]; tools: string[]; authorizedRecipients: string[]
}
export type InferenceAdapter = (context: TurnContext, signal: AbortSignal) => Promise<AgentTurn>

export const missionOptionsSchema = z.object({
  title: z.string().trim().min(3).max(80), objective: z.string().trim().min(10).max(1000), constraints: z.string().max(1000),
  documents: z.array(z.object({ id: short, title: short, content: z.string().max(4500), confidential: z.boolean(), quarantined: z.boolean() })).min(1).max(6),
  mode: z.enum(['simulation', 'cloud']), scenario: z.enum(['collaboration', 'injection', 'newborn', 'exhaustion', 'conflict', 'memory']),
  strategy: z.enum(['parallel', 'sequential', 'directed', 'blackboard']), screening: z.enum(['deterministic', 'local-first', 'local-only']), securityProfile: z.enum(['strict', 'balanced']),
  allowedCapabilities: z.array(capabilitySchema).min(1).max(9), maxTurns: z.number().int().min(1).max(40), maxMessages: z.number().int().min(1).max(80), tokenBudget: z.number().int().min(512).max(100000),
}).strict()
