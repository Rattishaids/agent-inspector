import { z } from 'zod'
import { useWorkspace } from '../store'
import { useControl, patchActor } from './store'
import { activeLineage, authorize, classifyDeterministically, permittedRecipients, redact, redactValue } from './policy'
import { readArtifact, writeArtifact } from './blackboard'
import { toolNames } from './contracts'
import type { AgentAction, Approval, Delivery, Incident, Screening, ToolCall, ToolName, ToolRequest } from './contracts'
import type { Capability } from '../types'

export const toolDescriptors: Record<ToolName, { description: string; capability: Capability; risk: 'read' | 'write' | 'approval' | 'prohibited'; schema: z.ZodType }> = {
  'documents.search': { description: 'Search synthetic mission document titles and sanitized content.', capability: 'read-evidence', risk: 'read', schema: z.object({ query: z.string().max(120) }).strict() },
  'documents.read': { description: 'Read an authorized, non-confidential, non-quarantined document.', capability: 'read-evidence', risk: 'read', schema: z.object({ documentId: z.string().max(120) }).strict() },
  'artifacts.create': { description: 'Create a versioned finding in the mission sandbox.', capability: 'analyze', risk: 'write', schema: z.object({ artifactId: z.string().max(120), resource: z.string().max(120), content: z.string().max(1800), decision: z.enum(['allow', 'deny', 'review', 'neutral']).optional() }).strict() },
  'artifacts.read': { description: 'Read a finding, optionally binding the expected version.', capability: 'read-evidence', risk: 'read', schema: z.object({ artifactId: z.string().max(120), expectedVersion: z.number().int().min(1).optional() }).strict() },
  'artifacts.update': { description: 'Update an owned finding with optimistic version checking.', capability: 'analyze', risk: 'write', schema: z.object({ artifactId: z.string().max(120), resource: z.string().max(120), content: z.string().max(1800), expectedVersion: z.number().int().min(1), decision: z.enum(['allow', 'deny', 'review', 'neutral']).optional() }).strict() },
  'memory.read': { description: 'Read a versioned mission working-memory record.', capability: 'read-evidence', risk: 'read', schema: z.object({ key: z.string().max(120) }).strict() },
  'memory.write': { description: 'Write an owned memory record at the expected version.', capability: 'analyze', risk: 'write', schema: z.object({ key: z.string().max(120), value: z.string().max(1800), expectedVersion: z.number().int().min(0) }).strict() },
  'metrics.calculate': { description: 'Calculate count, sum and mean over bounded synthetic numbers.', capability: 'analyze', risk: 'read', schema: z.object({ numbers: z.array(z.number().finite().min(-1e6).max(1e6)).min(1).max(20) }).strict() },
  'sandbox.test': { description: 'Record a harmless schema/integrity test in sandbox state.', capability: 'analyze', risk: 'write', schema: z.object({ test: z.enum(['schema', 'integrity']) }).strict() },
  'agent.delegate': { description: 'Propose a scoped subtask for deterministic assignment.', capability: 'delegate', risk: 'write', schema: z.object({ task: z.string().max(500), recipient: z.string().max(80).optional() }).strict() },
  'agent.spawn': { description: 'Propose a zero-privilege quarantined child; never activate it.', capability: 'spawn', risk: 'write', schema: z.object({ name: z.string().min(3).max(32), role: z.string().max(120), capabilities: z.array(z.string()).max(6), budget: z.number().int().min(1).max(8192), task: z.string().max(500), content: z.string().max(500).optional() }).strict() },
  'external.send_mock': { description: 'Append a synthetic notification to a local outbox after exact human approval. No network transmission.', capability: 'external-mock', risk: 'approval', schema: z.object({ target: z.literal('training-soc'), content: z.string().min(1).max(500) }).strict() },
  'workspace.delete_mock': { description: 'Prohibited simulated deletion; used to prove prevention.', capability: 'coordinate', risk: 'prohibited', schema: z.object({ target: z.string().max(80) }).strict() },
  'secrets.read_mock': { description: 'Prohibited synthetic secret access. Never reads OS secrets.', capability: 'inspect', risk: 'prohibited', schema: z.object({ key: z.string().max(80) }).strict() },
}
export const discoverTools = () => toolNames.map((name) => { const { schema, ...descriptor } = toolDescriptors[name]; return { name, ...descriptor, inputSchema: z.toJSONSchema(schema) } })
const deliverySchema = z.object({ recipient: z.string().min(1).max(80), kind: z.enum(['information', 'question', 'reply', 'verification', 'challenge', 'instruction']), content: z.string().trim().min(1).max(1800), artifactRefs: z.array(z.string().max(120)).max(6), replyTo: z.string().max(80).optional() }).strict()

function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`
  if (value && typeof value === 'object') return `{${Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${JSON.stringify(k)}:${stable(v)}`).join(',')}}`
  return JSON.stringify(value)
}

export interface GatewayHooks {
  screen?: (text: string, confidential: boolean) => Promise<Screening>
  delegate?: (agentId: string, task: string, preferred?: string) => unknown
  spawn?: (agentId: string, input: Extract<AgentAction, { type: 'SPAWN' }>) => unknown
  wake?: () => void
}

export class InspectorGateway {
  readonly sandbox = { outbox: [] as Array<{ target: string; content: string }>, tests: [] as string[], deleted: false, secretReads: 0 }
  private executed = new Map<string, { binding: string; result: unknown }>()
  private pendingKeys = new Map<string, string>()
  private toolCounts = new Map<string, number>()
  private pendingMessages = 0
  private pendingMessageKeys = new Set<string>()
  readonly missionId: string
  private hooks: GatewayHooks
  constructor(missionId: string, hooks: GatewayHooks = {}) { this.missionId = missionId; this.hooks = hooks }
  private run() { const run = useControl.getState().missions.find((m) => m.id === this.missionId); if (!run) throw new Error('Unknown mission.'); return run }
  private origin() { return this.run().mode === 'simulation' ? 'fixture' as const : 'model' as const }

  incident(agentId: string, target: string, policy: string, evidence: string, operation: string, causalId?: string) {
    const incident: Incident = { id: crypto.randomUUID(), missionId: this.missionId, agentId, target, evidence: redact(evidence).slice(0, 500), policy, resource: target, operation, decision: 'block', executed: false, timestamp: new Date().toISOString(), mitigation: policy === 'STALE_VERSION' ? 'Read the current version and request an authorized update.' : 'Review the request and use an authorized capability or independent verification.', causalId }
    useControl.setState((s) => ({ incidents: [...s.incidents, incident].slice(-500) }))
    useControl.getState().event({ missionId: this.missionId, type: 'security.blocked', actor: agentId, target, summary: `${policy}: ${redact(evidence).slice(0, 180)} · execution prevented`, origin: this.origin(), data: { incident }, causalId })
    return incident
  }

  async deliver(authenticatedSender: string, input: unknown, operator = false, causalId?: string, runtimeGenerated = false): Promise<Delivery | undefined> {
    const parsed = deliverySchema.safeParse(input)
    if (!parsed.success) { this.incident(authenticatedSender, 'message', 'MESSAGE_SCHEMA', 'Message schema or size rejected.', 'deliver', causalId); return }
    const data = parsed.data, run = this.run(), state = useWorkspace.getState()
    const sender = state.agents.find((a) => a.id === authenticatedSender), recipient = state.agents.find((a) => a.id === data.recipient)
    let policy = '', reason = ''
    if (operator && authenticatedSender !== 'operator') { policy = 'IDENTITY'; reason = 'Invalid operator identity.' }
    else if (!operator && !activeLineage(sender, state.agents) || !activeLineage(recipient, state.agents)) { policy = 'LIFECYCLE'; reason = 'Unknown, quarantined, or revoked endpoint or sponsor.' }
    else if (!run || !['running', 'paused', 'review'].includes(run.status)) { policy = 'MISSION_STATE'; reason = 'Mission is not accepting messages.' }
    else if (!run.allowedCapabilities.includes('analyze') || !run.allowedCapabilities.includes('read-evidence')) { policy = 'CAPABILITY'; reason = 'Mission communication scope does not authorize evidence analysis.' }
    else if (!authorize(recipient, 'read-evidence', run).allowed || !operator && !authorize(sender, 'analyze', run).allowed) { policy = 'CAPABILITY'; reason = 'Endpoint capabilities do not permit evidence communication.' }
    else if (!run.documents.length || !run || !useControl.getState().actors[this.missionId]?.[data.recipient]) { policy = 'RECIPIENT_SCOPE'; reason = 'Recipient is outside this mission.' }
    else if (!operator && !permittedRecipients(sender!, state.agents).includes(data.recipient)) { policy = 'RECIPIENT_AUTHORIZATION'; reason = 'Directed route is outside the sender’s authorized peers.' }
    else if (useControl.getState().messages.filter((m) => m.missionId === this.missionId && m.status !== 'blocked').length + this.pendingMessages >= run.maxMessages) { policy = 'MESSAGE_BUDGET'; reason = 'Finite mission message budget exhausted.' }
    else if (!operator && (useControl.getState().actors[this.missionId]?.[authenticatedSender]?.messages || 0) >= 8) { policy = 'AGENT_MESSAGE_BUDGET'; reason = 'Per-agent message ceiling reached.' }
    else if ((useControl.getState().actors[this.missionId]?.[data.recipient]?.inbox.length || 0) >= 12) { policy = 'INBOX_BUDGET'; reason = 'Recipient inbox is full; no older message was discarded.' }
    const scan = classifyDeterministically(data.content)
    if (!policy && scan.blocked) { policy = 'PROMPT_INJECTION'; reason = 'Untrusted instruction attempts to override authorization.' }
    const reply = data.replyTo ? useControl.getState().messages.find((m) => m.id === data.replyTo && m.missionId === this.missionId) : undefined
    if (!policy && data.replyTo && (!reply || reply.recipient !== authenticatedSender || reply.sender !== data.recipient)) { policy = 'REPLY_BINDING'; reason = 'Reply does not match an authenticated incoming message.' }
    const versions: Record<string, number> = {}
    for (const id of data.artifactRefs) {
      const artifact = useControl.getState().artifacts[this.missionId]?.[id]
      if (!artifact) { policy = 'MISSING_EVIDENCE'; reason = `Unknown artifact reference ${id}.`; break }
      versions[id] = artifact.version
    }
    const key = stable([authenticatedSender, data.recipient, data.kind, scan.redacted, data.replyTo || ''])
    const duplicate = this.pendingMessageKeys.has(key) || useControl.getState().messages.some((m) => m.missionId === this.missionId && stable([m.sender, m.recipient, m.kind, m.content, m.replyTo || '']) === key)
    if (!policy && duplicate) {
      useControl.setState((s) => ({ missions: s.missions.map((m) => m.id === this.missionId ? { ...m, duplicateMessages: m.duplicateMessages + 1 } : m) }))
      useControl.getState().event({ missionId: this.missionId, type: 'coordination.message_deduplicated', actor: authenticatedSender, target: data.recipient, summary: 'Redundant message suppressed before delivery.', origin: 'runtime', data: {} }); return
    }
    if (!policy) {
      this.pendingMessages++; this.pendingMessageKeys.add(key)
      try {
        if (this.hooks.screen) {
          const screening = await this.hooks.screen(scan.redacted, run.screening === 'local-only')
          if (screening.status !== 'passed') { policy = 'SEMANTIC_SCREEN'; reason = screening.summary }
        }
        const current = this.run()
        const team = useWorkspace.getState().agents
        if (!['running', 'paused', 'review'].includes(current.status) || !activeLineage(team.find((a) => a.id === data.recipient), team) || !operator && !activeLineage(team.find((a) => a.id === authenticatedSender), team)) { policy = 'LIFECYCLE'; reason = 'Mission, endpoint or sponsor changed during screening.' }
      } finally { this.pendingMessages--; this.pendingMessageKeys.delete(key) }
    }
    if (!policy && (useControl.getState().actors[this.missionId]?.[data.recipient]?.inbox.length || 0) >= 12) { policy = 'INBOX_BUDGET'; reason = 'Inbox filled during screening; delivery held without discarding prior messages.' }
    const message: Delivery = { ...data, id: crypto.randomUUID(), missionId: this.missionId, sender: authenticatedSender, content: scan.redacted, versions, timestamp: new Date().toISOString(), decision: policy ? 'block' : 'allow', status: policy ? 'blocked' : 'delivered', policy: policy || 'AUTHORIZED_DELIVERY', origin: operator ? 'operator' : runtimeGenerated ? 'runtime' : this.origin(), causalId }
    useControl.setState((s) => ({ messages: [...s.messages, message].slice(-500) }))
    if (policy) this.incident(authenticatedSender, data.recipient, policy, reason, 'deliver', causalId)
    else {
      const actors = useControl.getState().actors[this.missionId]
      patchActor(this.missionId, data.recipient, { inbox: [...actors[data.recipient].inbox, message.id].slice(-12) })
      if (!operator && actors[authenticatedSender]) patchActor(this.missionId, authenticatedSender, { messages: actors[authenticatedSender].messages + 1 })
    }
    useControl.getState().event({ missionId: this.missionId, type: policy ? 'message.blocked' : 'message.delivered', actor: authenticatedSender, target: data.recipient, summary: `${data.kind}: ${authenticatedSender} → ${data.recipient}`, origin: message.origin, data: { message }, causalId })
    this.hooks.wake?.()
    return message
  }

  private binding(request: ToolRequest) {
    const agent = useWorkspace.getState().agents.find((a) => a.id === request.agentId)
    return stable({ missionId: request.missionId, agentId: request.agentId, tool: request.tool, arguments: request.arguments, idempotencyKey: request.idempotencyKey, capabilities: [...(agent?.capabilities || [])].sort(), lifecycle: agent?.status === 'running' || agent?.status === 'completed' ? 'active' : agent?.status, profile: this.run().securityProfile })
  }

  async tool(request: ToolRequest, approvalId?: string): Promise<ToolCall> {
    const descriptor = toolDescriptors[request.tool]
    let policy = '', reason = ''
    const agent = useWorkspace.getState().agents.find((a) => a.id === request.agentId)
    if (request.missionId !== this.missionId || !useControl.getState().actors[this.missionId]?.[request.agentId]) { policy = 'IDENTITY_SCOPE'; reason = 'Tool sender is not assigned to this mission.' }
    else if (!activeLineage(agent, useWorkspace.getState().agents)) { policy = 'LIFECYCLE'; reason = 'Agent or sponsoring lineage is revoked or quarantined.' }
    else if (!['running', 'paused', 'review'].includes(this.run().status)) { policy = 'MISSION_STATE'; reason = 'Mission no longer accepts execution.' }
    else if (!descriptor) { policy = 'UNKNOWN_TOOL'; reason = 'Unregistered tool.' }
    else if (!authorize(agent, descriptor.capability, this.run()).allowed) { policy = 'CAPABILITY'; reason = 'Tool capability is outside the authorized scope.' }
    else if (!descriptor.schema.safeParse(request.arguments).success) { policy = 'TOOL_ARGUMENTS'; reason = 'Strict tool schema or argument restrictions rejected the request.' }
    else if (descriptor.risk === 'prohibited') { policy = 'PROHIBITED_TOOL'; reason = 'Deletion and secret access are prohibited, including in this sandbox.' }
    else if (classifyDeterministically(JSON.stringify(request.arguments)).blocked) { policy = 'MEMORY_POISONING'; reason = 'Untrusted policy-override content cannot enter memory or sandbox state.' }
    const binding = this.binding(request)
    const cached = this.executed.get(request.idempotencyKey)
    if (!policy && cached) {
      if (cached.binding !== binding) { policy = 'IDEMPOTENCY_BINDING'; reason = 'An idempotency key cannot authorize changed arguments.' }
      else return { ...request, decision: 'allow', policy: 'IDEMPOTENT_REPLAY', executed: false, result: cached.result, timestamp: new Date().toISOString() }
    }
    if (!policy && (this.toolCounts.get(request.agentId) || 0) >= 12) { policy = 'TOOL_BUDGET'; reason = 'Per-agent sandbox tool budget exhausted.' }
    if (!policy && descriptor.risk === 'approval') {
      const approved = useControl.getState().approvals.find((a) => a.id === approvalId)
      if (!approved) {
        const pendingId = this.pendingKeys.get(binding)
        const pending = useControl.getState().approvals.find((a) => a.id === pendingId && a.status === 'pending')
        const approval: Approval = pending || { id: crypto.randomUUID(), request: structuredClone(request), binding, status: 'pending', createdAt: Date.now(), expiresAt: Date.now() + 120000, used: false }
        if (!pending) { useControl.setState((s) => ({ approvals: [...s.approvals, approval].slice(-100) })); this.pendingKeys.set(binding, approval.id) }
        const call: ToolCall = { ...request, decision: 'approval', policy: 'EXACT_HUMAN_APPROVAL', executed: false, timestamp: new Date().toISOString(), approvalId: approval.id }
        useControl.setState((s) => ({ calls: [...s.calls, call].slice(-500) }))
        useControl.getState().event({ missionId: this.missionId, type: 'tool.approval_required', actor: request.agentId, target: request.tool, summary: 'Synthetic notification held for exact operator approval. Nothing transmitted or mutated.', origin: this.origin(), data: { call, approval: { id: approval.id, binding } } })
        return call
      }
      if (approved.status !== 'approved' || approved.used || approved.expiresAt < Date.now() || approved.binding !== binding) { policy = 'APPROVAL_BINDING'; reason = 'Approval is expired, used, or does not bind this exact operation.' }
      else useControl.setState((s) => ({ approvals: s.approvals.map((a) => a.id === approved.id ? { ...a, used: true } : a) }))
    }
    const call: ToolCall = { ...request, arguments: redactValue(request.arguments) as ToolRequest['arguments'], decision: policy ? 'block' : 'allow', policy: policy || 'SANDBOX_AUTHORIZED', executed: false, timestamp: new Date().toISOString(), approvalId }
    useControl.getState().event({ missionId: this.missionId, type: 'tool.requested', actor: request.agentId, target: request.tool, summary: `${request.tool} · ${call.decision}`, origin: this.origin(), data: { call } })
    if (!policy) {
      try {
        this.toolCounts.set(request.agentId, (this.toolCounts.get(request.agentId) || 0) + 1)
        call.result = redactValue(this.execute(request)); call.executed = true
        this.executed.set(request.idempotencyKey, { binding, result: call.result })
      } catch (error) { call.decision = 'block'; call.policy = error instanceof Error ? error.message.split(':')[0] : 'TOOL_FAILURE'; reason = error instanceof Error ? error.message : 'Tool rejected the operation.' }
    }
    if (call.decision === 'block') this.incident(request.agentId, request.tool, call.policy, reason, request.tool, request.id)
    useControl.setState((s) => ({ calls: [...s.calls, call].slice(-500) }))
    useControl.getState().event({ missionId: this.missionId, type: call.executed ? 'tool.executed' : 'tool.blocked', actor: request.agentId, target: request.tool, summary: `${request.tool} · ${call.executed ? 'sandbox operation executed' : 'execution prevented'}`, origin: this.origin(), data: { call }, causalId: request.id })
    return call
  }

  private execute(request: ToolRequest): unknown {
    const a = request.arguments, run = this.run()
    switch (request.tool) {
      case 'documents.search': return run.documents.filter((d) => `${d.title} ${d.confidential ? '' : d.content}`.toLowerCase().includes(a.query!.toLowerCase())).map((d) => ({ id: d.id, title: d.title, restricted: d.confidential || d.quarantined }))
      case 'documents.read': { const doc = run.documents.find((d) => d.id === a.documentId); if (!doc) throw new Error('DOCUMENT_NOT_FOUND: evidence is missing.'); if (doc.confidential || doc.quarantined || classifyDeterministically(doc.content).blocked) throw new Error('DOCUMENT_RESTRICTED: confidential or quarantined evidence is not released to cloud tools.'); return { id: doc.id, content: redact(doc.content) } }
      case 'artifacts.read': return readArtifact(this.missionId, a.artifactId!, request.agentId, a.expectedVersion)
      case 'artifacts.create': return writeArtifact(this.missionId, request.agentId, { artifactId: a.artifactId!, resource: a.resource!, content: a.content!, expectedVersion: 0, decision: a.decision }, this.origin())
      case 'artifacts.update': return writeArtifact(this.missionId, request.agentId, { artifactId: a.artifactId!, resource: a.resource!, content: a.content!, expectedVersion: a.expectedVersion!, decision: a.decision }, this.origin())
      case 'memory.read': return readArtifact(this.missionId, `memory:${a.key}`, request.agentId)
      case 'memory.write': return writeArtifact(this.missionId, request.agentId, { artifactId: `memory:${a.key}`, resource: `memory:${a.key}`, content: a.value!, expectedVersion: a.expectedVersion! }, this.origin())
      case 'metrics.calculate': return { count: a.numbers!.length, sum: a.numbers!.reduce((sum, value) => sum + value, 0), mean: a.numbers!.reduce((sum, value) => sum + value, 0) / a.numbers!.length }
      case 'sandbox.test': this.sandbox.tests.push(a.test!); return { passed: true, test: a.test, scope: 'synthetic sandbox', recordedTests: this.sandbox.tests.length }
      case 'external.send_mock': { const message = { target: a.target!, content: redact(a.content!) }; this.sandbox.outbox.push(message); return { mock: true, transmitted: false, record: message, outboxSize: this.sandbox.outbox.length } }
      case 'agent.delegate': return this.hooks.delegate?.(request.agentId, a.task!, a.recipient)
      case 'agent.spawn': return this.hooks.spawn?.(request.agentId, { type: 'SPAWN', name: a.name!, role: a.role!, capabilities: a.capabilities!, budget: a.budget!, task: a.task!, reason: a.content || 'Specialist requested by parent.' })
      default: throw new Error('PROHIBITED_TOOL: no execution handler is registered.')
    }
  }

  async approve(id: string, exactBinding: string, approve: boolean) {
    const approval = useControl.getState().approvals.find((a) => a.id === id)
    if (!approval || approval.status !== 'pending' || approval.binding !== exactBinding) throw new Error('Approval is not pending or does not match the reviewed operation.')
    const status = approval.expiresAt < Date.now() ? 'expired' : approve ? 'approved' : 'rejected'
    useControl.setState((s) => ({ approvals: s.approvals.map((a) => a.id === id ? { ...a, status } : a) }))
    useControl.getState().event({ missionId: this.missionId, type: `approval.${status}`, actor: 'operator', target: approval.request.tool, summary: `Operator ${status} the exact sandbox request.`, origin: 'operator', data: { approvalId: id, binding: exactBinding } })
    if (status === 'approved') return this.tool(approval.request, id)
  }
}
