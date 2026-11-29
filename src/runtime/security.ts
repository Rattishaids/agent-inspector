import { z } from 'zod'
import { config } from '../config'
import type { Agent, Capability } from '../types'

export const messageSchema = z.object({
  sender: z.string().min(1).max(80),
  recipient: z.string().min(1).max(80),
  content: z.string().min(1).max(config.limits.maxPromptChars),
}).strict()

export const findingSchema = z.object({
  summary: z.string().min(1).max(5000),
  confidence: z.enum(['low', 'medium', 'high']),
  limitations: z.string().max(1500),
}).strict()

export function inspectMessage(input: unknown, agents: Agent[]): { allowed: boolean; reason: string } {
  const parsed = messageSchema.safeParse(input)
  if (!parsed.success) return { allowed: false, reason: 'Message failed schema or size validation.' }
  const sender = agents.find((a) => a.id === parsed.data.sender)
  const recipient = agents.find((a) => a.id === parsed.data.recipient)
  if (!sender || !recipient) return { allowed: false, reason: 'Unknown sender or recipient.' }
  if (['quarantined', 'revoked'].includes(sender.status) || ['quarantined', 'revoked'].includes(recipient.status)) return { allowed: false, reason: 'Quarantined or revoked agents cannot communicate.' }
  if (!sender.capabilities.some((c) => ['analyze', 'coordinate', 'summarize', 'inspect'].includes(c))) return { allowed: false, reason: 'Sender has no approved communication capability.' }
  if (!recipient.capabilities.length) return { allowed: false, reason: 'Recipient has no approved capabilities.' }
  return { allowed: true, reason: 'Identity, lifecycle, capability and schema checks passed.' }
}

export function inspectTool(agent: Agent, toolName: string, source: 'cloud' | 'local') {
  if (source !== 'cloud') return { allowed: false, reason: 'Local inference cannot execute tools.' }
  if (['quarantined', 'revoked'].includes(agent.status)) return { allowed: false, reason: 'Agent lifecycle does not permit tool access.' }
  if (toolName !== 'read_evidence' || !agent.capabilities.includes('read-evidence')) return { allowed: false, reason: 'Tool is not in the approved capability registry.' }
  return { allowed: true, reason: 'Approved read-only, in-memory evidence access.' }
}

const nameSchema = z.string().trim().min(3).max(32).regex(/^[a-zA-Z][a-zA-Z0-9 -]+$/, 'Use letters, numbers, spaces and hyphens.')

export function createNewborn(name: string, parent: Agent, agents: Agent[]): Agent {
  const parsedName = nameSchema.parse(name)
  if (agents.length >= config.limits.maxAgents) throw new Error('Agent population limit reached (14).')
  if (parent.generation >= config.limits.maxGeneration) throw new Error('Maximum generation depth reached.')
  if (['quarantined', 'revoked'].includes(parent.status)) throw new Error('Parent is not authorized to sponsor agents.')
  if (agents.some((a) => a.name.toLowerCase() === parsedName.toLowerCase())) throw new Error('Choose a unique agent name.')
  return {
    id: `newborn-${crypto.randomUUID()}`, name: parsedName, role: 'AWAITING HUMAN REVIEW',
    description: `Sponsored by ${parent.name}. Starts in quarantine with no capabilities.`,
    status: 'quarantined', capabilities: [], parentId: parent.id, generation: parent.generation + 1,
    icon: 'sparkles', color: 'violet', tasks: 0,
    position: { x: 330, y: 415 + (agents.length - 10) * 130 },
  }
}

export function promoteNewborn(agent: Agent, parent: Agent, capabilities: Capability[]): Agent {
  if (agent.status !== 'quarantined') throw new Error('Only quarantined agents can be promoted.')
  if (agent.parentId !== parent.id || ['revoked', 'quarantined'].includes(parent.status)) throw new Error('A valid active sponsor is required.')
  if (!capabilities.length || capabilities.some((c) => !parent.capabilities.includes(c))) throw new Error('Privileges must be a non-empty subset of the sponsor’s capabilities.')
  return { ...agent, capabilities: [...new Set(capabilities)], status: 'ready', role: 'SUPERVISED SPECIALIST' }
}
