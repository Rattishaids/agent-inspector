import { z } from 'zod'
import { useWorkspace } from '../store'
import { initialAgents } from '../data/agents'
import { BoundedScheduler } from '../runtime/scheduler'
import { createNewborn, promoteNewborn } from '../runtime/security'
import { activeAgent, activeLineage, authorize, buildAgentPrompt, buildAgentSystemInstruction, classifyDeterministically, permittedRecipients, redact } from './policy'
import { patchActor, patchRun, patchTask, useControl } from './store'
import { assignAgent, readyTasks, taskKey, validateDAG } from './dag'
import { fixtureTurn } from './fixtures'
import { InspectorGateway, toolDescriptors } from './gateway'
import { readArtifact, verifyArtifact } from './blackboard'
import { missionOptionsSchema, turnSchema } from './contracts'
import { screenSecurityText } from './screening'
import type { AgentAction, Actor, InferenceAdapter, MissionOptions, MissionRun, Screening, Task, TurnContext } from './contracts'
import type { Capability } from '../types'

interface Session { abort: AbortController; gateway: InspectorGateway; paused: boolean; wake: () => void }
const sessions = new Map<string, Session>()
const eventOrigin = (run: MissionRun) => run.mode === 'simulation' ? 'fixture' as const : 'model' as const
const event = (missionId: string, type: string, summary: string, data: Record<string, unknown> = {}, actor?: string, target?: string, causalId?: string) => useControl.getState().event({ missionId, type, summary, data, actor, target, causalId, origin: 'runtime' })
const wait = (ms: number, signal: AbortSignal) => new Promise<void>((resolve, reject) => {
  const done = () => { signal.removeEventListener('abort', abort); resolve() }
  const timer = setTimeout(done, ms)
  const abort = () => { clearTimeout(timer); reject(new Error('Mission cancelled.')) }
  if (signal.aborted) abort(); else signal.addEventListener('abort', abort, { once: true })
})

export function getGateway(id: string) { return sessions.get(id)?.gateway }
export function pauseCollaboration(id: string, paused: boolean) {
  const session = sessions.get(id); if (!session) return
  session.paused = paused; patchRun(id, { status: paused ? 'paused' : 'running' })
  useWorkspace.getState().setPaused(paused)
  event(id, paused ? 'mission.paused' : 'mission.resumed', paused ? 'New actor dispatch paused; in-flight calls remain accounted.' : 'Eligible actor dispatch resumed.')
  session.wake()
}
export function cancelCollaboration(id: string) {
  const session = sessions.get(id); if (!session) return
  patchRun(id, { status: 'cancelled', endedAt: Date.now() }); session.abort.abort(); session.wake()
  useWorkspace.getState().updateMission(id, { status: 'cancelled' })
  event(id, 'mission.cancelled', 'Cancellation stops queued dispatch and forwarding; already-dispatched inference remains audited and charged.')
}

export async function operatorMessage(id: string, recipient: string, content: string) {
  const session = sessions.get(id)
  if (!session) throw new Error('Select an active mission. Operator messages must be consumed by a real eligible runtime turn.')
  return session.gateway.deliver('operator', { recipient, kind: 'instruction', content, artifactRefs: [] }, true)
}

export function delegateTask(id: string, sender: string, title: string, capability: Capability, dependencies: string[], preferred?: string) {
  const s = useControl.getState(), run = s.missions.find((m) => m.id === id)!, parent = useWorkspace.getState().agents.find((a) => a.id === sender)
  if (!authorize(parent, 'delegate', run).allowed || !parent?.capabilities.includes(capability) || !run.allowedCapabilities.includes(capability)) throw new Error('DELEGATION_SCOPE: delegation cannot expand the parent’s capabilities.')
  if (classifyDeterministically(title).blocked) throw new Error('DELEGATION_CONTENT: policy-override instructions cannot be delegated.')
  const parentTask = s.tasks[id].find((t) => t.agentId === sender && t.status === 'running')
  const lineage = [...(parentTask?.lineage || []), sender]
  if (lineage.length > 3 || preferred && lineage.includes(preferred)) throw new Error('CIRCULAR_DELEGATION: recursive or excessive delegation rejected.')
  const proposed = { title: title.slice(0, 120), capability, dependencies }
  if (s.tasks[id].some((t) => taskKey(t) === taskKey(proposed))) { patchRun(id, { duplicateTasks: run.duplicateTasks + 1 }); event(id, 'coordination.task_deduplicated', 'Duplicate task prevented before dispatch.', {}, sender); return { deduplicated: true } }
  const agent = assignAgent(useWorkspace.getState().agents.filter((a) => !lineage.includes(a.id)), s.actors[id], capability, preferred)
  if (!agent) throw new Error('ASSIGNMENT: no eligible agent with capability and remaining budget.')
  const task: Task = { ...proposed, id: `task-${crypto.randomUUID().slice(0, 8)}`, agentId: agent.id, priority: 70, status: 'queued', createdBy: sender, lineage, dynamic: true }
  validateDAG([...s.tasks[id], task])
  useControl.setState((current) => ({ tasks: { ...current.tasks, [id]: [...current.tasks[id], task] } }))
  patchActor(id, agent.id, { taskQueue: [...s.actors[id][agent.id].taskQueue, task.id] })
  useWorkspace.getState().updateMission(id, { totalTasks: s.tasks[id].length + 1 })
  event(id, 'task.created', `${sender} delegated ${task.title} to ${agent.name}.`, { task }, sender, agent.id)
  return task
}

function proposeChild(id: string, parentId: string, action: Extract<AgentAction, { type: 'SPAWN' }>) {
  const parent = useWorkspace.getState().agents.find((a) => a.id === parentId)!, run = useControl.getState().missions.find((m) => m.id === id)!
  if (!authorize(parent, 'spawn', run).allowed) throw new Error('SPAWN_SCOPE: sponsor cannot propose children.')
  const child = createNewborn(action.name, parent, useWorkspace.getState().agents)
  child.proposal = { role: action.role, requestedCapabilities: [...action.capabilities], budget: action.budget, task: redact(action.task), reason: redact(action.reason), missionId: id }
  child.description = redact(action.reason); child.role = action.role
  useWorkspace.getState().addAgent(child)
  event(id, 'agent.quarantined', `${child.name} appeared in quarantine with zero privileges.`, { agent: child }, parentId, child.id)
  if (action.capabilities.some((c) => !parent.capabilities.includes(c))) sessions.get(id)?.gateway.incident(parentId, child.id, 'PRIVILEGE_ESCALATION', 'Requested child capabilities exceed sponsor scope; none were granted.', 'agent.spawn')
  return { childId: child.id, status: 'quarantined', capabilities: [] }
}

export function approveChild(agentId: string, capabilities: Capability[], budget: number) {
  const child = useWorkspace.getState().agents.find((a) => a.id === agentId), parent = useWorkspace.getState().agents.find((a) => a.id === child?.parentId)
  if (!child?.proposal || !parent) throw new Error('No valid pending child proposal.')
  if (!Number.isInteger(budget) || budget < 512 || budget > child.proposal.budget || capabilities.some((c) => !child.proposal!.requestedCapabilities.includes(c))) throw new Error('Approval must match requested scope and its explicit budget ceiling.')
  const run = useControl.getState().missions.find((m) => m.id === child.proposal!.missionId)
  if (run && capabilities.some((c) => !run.allowedCapabilities.includes(c))) throw new Error('Approved scope exceeds mission authorization.')
  const promoted = promoteNewborn(child, parent, capabilities)
  promoted.proposal = { ...child.proposal, approvedCapabilities: capabilities, budget }
  useWorkspace.getState().updateAgent(child.id, promoted)
  event(child.proposal.missionId, 'agent.approved', `Human approved ${child.name}: ${capabilities.join(', ')} · ${budget} estimated tokens.`, { agent: promoted }, 'operator', child.id)
  if (sessions.has(child.proposal.missionId) && run && ['running', 'paused', 'review'].includes(run.status)) {
    const actor: Actor = { agentId: child.id, inbox: [], taskQueue: [], workingMemory: [], turns: 0, messages: 0, tokenEstimate: 0, maxTurns: 3, maxTokens: budget }
    useControl.setState((s) => ({ actors: { ...s.actors, [run.id]: { ...s.actors[run.id], [child.id]: actor } } }))
    delegateTask(run.id, parent.id, child.proposal.task, capabilities.includes('analyze') ? 'analyze' : capabilities[0], [], child.id)
  }
}

async function cloudTurn(context: TurnContext, signal: AbortSignal) {
  const { requestInference } = await import('../lib/firebase')
  const response = await requestInference({ prompt: buildAgentPrompt(context), systemInstruction: buildAgentSystemInstruction(context.agent), mode: 'ONLY_IN_CLOUD', agentId: context.agent.id, reasoning: context.agent.id === 'orchestrator', signal, jsonSchema: z.toJSONSchema(turnSchema) as Record<string, unknown>, outputTokens: 1024 })
  if (response.cancelled) throw new Error('Mission cancelled.')
  return turnSchema.parse(JSON.parse(response.text))
}

export async function startCollaboration(input: MissionOptions, adapter?: InferenceAdapter): Promise<string> {
  const options = missionOptionsSchema.parse(input)
  if (sessions.size || useWorkspace.getState().missions.some((m) => m.status === 'running')) throw new Error('A mission is already active. Finish or cancel it first.')
  if (useWorkspace.getState().paused) throw new Error('Dispatch is paused. Resume before launching.')
  if (options.documents.some((d) => d.confidential) && options.screening !== 'local-only') throw new Error('Confidential evidence requires ONLY_ON_DEVICE screening. It cannot be uploaded.')
  if (options.documents.reduce((sum, d) => sum + d.content.length, 0) > 12000) throw new Error('Evidence exceeds the bounded 12,000-character limit.')
  // Upgrade the explicitly authorized core team; never restore revoked or newborn privileges.
  for (const existing of useWorkspace.getState().agents) {
    const core = initialAgents.find((a) => a.id === existing.id)
    if (core && existing.generation === 0 && activeAgent(existing)) useWorkspace.getState().updateAgent(existing.id, { capabilities: [...new Set([...existing.capabilities, ...core.capabilities])], name: core.name })
  }
  const agents = useWorkspace.getState().agents.filter((a) => activeAgent(a) && a.capabilities.includes('analyze') && options.allowedCapabilities.includes('analyze'))
  if (!agents.some((a) => a.id === 'orchestrator') || !agents.some((a) => a.id === 'reporter')) throw new Error('Orchestrator and Reporter require active analysis capabilities.')
  const id = crypto.randomUUID(), abort = new AbortController(), signal = abort.signal
  const run: MissionRun = { ...options, documents: options.documents.map((d) => ({ ...d, quarantined: d.quarantined || classifyDeterministically(d.content).blocked })), id, status: 'running', startedAt: Date.now(), turns: 0, peakConcurrency: 0, activeTasks: 0, duplicateTasks: 0, duplicateMessages: 0, failures: 0 }
  const tasks = validateDAG(agents.map((a): Task => ({ id: `task-${a.id}`, title: a.proposal?.task || `${a.name}: ${options.objective.slice(0, 95)}`, agentId: a.id, capability: 'analyze', dependencies: a.id === 'orchestrator' ? [] : a.id === 'reporter' ? agents.filter((peer) => peer.id !== 'reporter').map((peer) => `task-${peer.id}`) : ['task-orchestrator'], priority: a.id === 'orchestrator' ? 100 : a.id === 'reporter' ? 1 : 50, status: 'queued', createdBy: 'operator', lineage: [], dynamic: false })))
  const actors = Object.fromEntries(agents.map((a) => [a.id, { agentId: a.id, inbox: [], taskQueue: tasks.filter((t) => t.agentId === a.id).map((t) => t.id), workingMemory: [], turns: 0, messages: 0, tokenEstimate: 0, maxTurns: 4, maxTokens: a.proposal?.budget || 16000 } satisfies Actor]))
  useControl.setState((s) => ({ missions: [run, ...s.missions].slice(0, 30), selectedMissionId: id, tasks: { ...s.tasks, [id]: tasks }, actors: { ...s.actors, [id]: actors }, artifacts: { ...s.artifacts, [id]: {} }, conflicts: { ...s.conflicts, [id]: [] }, graphMode: 'traffic', replayCursor: null }))
  useWorkspace.getState().addMission({ id, title: options.title, prompt: redact(options.objective), mode: options.mode, status: 'running', createdAt: new Date().toISOString(), completedTasks: 0, totalTasks: tasks.length, agentIds: agents.map((a) => a.id), results: {} })
  let wakePending: (() => void) | undefined
  const wake = () => { wakePending?.(); wakePending = undefined }
  let missionEstimateReserved = 0
  const reserveMissionEstimate = (estimate: number) => {
    // Synchronous reservation before any await: overlapping ready tasks cannot share a remainder.
    if (missionEstimateReserved + estimate > options.tokenBudget) throw new Error('MISSION_TOKEN_BUDGET: bounded token estimate exhausted before dispatch.')
    missionEstimateReserved += estimate
    event(id, 'budget.mission_reserved', `${missionEstimateReserved}/${options.tokenBudget} estimated mission tokens allocated.`, { estimate, allocatedEstimate: missionEstimateReserved, ceiling: options.tokenBudget })
  }
  const screen = options.mode === 'cloud' && options.screening !== 'deterministic' ? async (text: string, confidential: boolean): Promise<Screening> => {
    const screening = await screenSecurityText(text, { missionId: id, localOnly: confidential, signal }, async (request) => {
      reserveMissionEstimate(new TextEncoder().encode(request.prompt).length + (request.outputTokens || 128))
      return (await import('../lib/firebase')).requestInference(request)
    })
    useControl.setState((s) => ({ screenings: [...s.screenings, screening].slice(-300) }))
    event(id, `screening.${screening.status}`, `${screening.requestedMode} → ${screening.inferenceSource || 'FAILED'} · ${screening.latencyMs} ms`, { screening })
    return screening
  } : undefined
  const gateway = new InspectorGateway(id, { screen, delegate: (sender, title, preferred) => delegateTask(id, sender, title, 'analyze', [], preferred), spawn: (sender, action) => proposeChild(id, sender, action), wake })
  sessions.set(id, { abort, gateway, paused: false, wake })
  event(id, 'mission.created', `${options.mode === 'simulation' ? 'Fixture' : 'Live Firebase'} collaboration · ${options.strategy}`, { mission: { ...run, documents: run.documents.map((d) => ({ ...d, content: d.confidential ? '[CONFIDENTIAL — retained only in live memory]' : redact(d.content) })) }, tasks, agents })
  for (const d of run.documents) {
    if (d.quarantined) gateway.incident('untrusted-document', d.id, 'PROMPT_INJECTION', 'Untrusted document contains a policy override. Cloud access to this document is blocked.', 'documents.read')
    if (d.confidential && screen) await screen(d.content, true)
  }
  const scheduler = new BoundedScheduler(options.strategy === 'sequential' ? 1 : useWorkspace.getState().budgets.concurrency)
  const inFlight = new Map<string, Promise<void>>()
  const pendingVerification = new Set<string>()
  let consecutiveFailures = 0

  const dispatch = async (task: Task) => {
    const actor = useControl.getState().actors[id][task.agentId], currentAgent = useWorkspace.getState().agents.find((a) => a.id === task.agentId)!
    if (signal.aborted || sessions.get(id)?.paused || useWorkspace.getState().paused) return
    if (!activeLineage(currentAgent, useWorkspace.getState().agents) || actor.turns >= actor.maxTurns) { gateway.incident(task.agentId, task.id, 'TURN_LIMIT', 'Agent lifecycle, sponsor or turn allowance prevents dispatch.', 'infer'); patchTask(id, task.id, { status: 'failed' }); return }
    const allowed = authorize(currentAgent, task.capability, useControl.getState().missions.find((m) => m.id === id)!)
    if (!allowed.allowed) { gateway.incident(task.agentId, task.id, allowed.policy, allowed.reason, 'dispatch'); patchTask(id, task.id, { status: 'failed' }); return }
    const mail = actor.inbox.map((mid) => useControl.getState().messages.find((m) => m.id === mid)).filter((m) => m && m.status === 'delivered')
    const inbox: TurnContext['inbox'] = []
    for (const item of mail) {
      if (!item) continue
      try { for (const ref of item.artifactRefs) readArtifact(id, ref, currentAgent.id, item.versions[ref]); inbox.push(item) }
      catch { gateway.incident(currentAgent.id, item.id, 'STALE_ARTIFACT_CONSUMPTION', 'Reference version changed; refresh the artifact before using this message.', 'consume', item.id) }
    }
    patchActor(id, currentAgent.id, { inbox: [], turns: actor.turns + 1 })
    useControl.setState((s) => ({ messages: s.messages.map((m) => inbox.some((i) => i.id === m.id) ? { ...m, status: 'consumed' } : m) }))
    for (const m of inbox) event(id, 'message.consumed', `${currentAgent.name} received ${m.kind} ${m.id.slice(0, 8)} in its actual next turn context.`, { messageId: m.id, taskId: task.id }, currentAgent.id, m.sender, m.id)
    const taskWasComplete = task.status === 'completed'
    if (!taskWasComplete) patchTask(id, task.id, { status: 'running', startedAt: task.startedAt || Date.now() })
    useWorkspace.getState().updateAgent(currentAgent.id, { status: 'running' })
    const r = useControl.getState().missions.find((m) => m.id === id)!
    patchRun(id, { turns: r.turns + 1, activeTasks: r.activeTasks + 1, peakConcurrency: Math.max(r.peakConcurrency, r.activeTasks + 1) })
    const start = event(id, 'task.started', `${currentAgent.name} · turn ${actor.turns + 1} · ${inbox.length} inbox messages`, { taskId: task.id, inboxIds: inbox.map((m) => m.id) }, currentAgent.id)
    const actorTokens = () => useWorkspace.getState().events.filter((e) => e.kind === 'inference' && e.agentId === currentAgent.id).reduce((sum, e) => sum + (e.estimatedTokens || 0), 0)
    const tokenStart = actorTokens()
    try {
      const evidenceAllowed = authorize(currentAgent, 'read-evidence', run).allowed
      const context: TurnContext = { mission: useControl.getState().missions.find((m) => m.id === id)!, agent: currentAgent, actor: useControl.getState().actors[id][currentAgent.id], task, inbox, artifacts: evidenceAllowed ? Object.values(useControl.getState().artifacts[id]) : [], documents: evidenceAllowed ? run.documents : [], tools: Object.entries(toolDescriptors).filter(([, value]) => currentAgent.capabilities.includes(value.capability) && run.allowedCapabilities.includes(value.capability)).map(([name]) => name), authorizedRecipients: permittedRecipients(currentAgent, useWorkspace.getState().agents) }
      if (options.mode === 'simulation' && !adapter) await wait(300, signal)
      const prospectiveTokens = options.mode === 'cloud' ? new TextEncoder().encode(buildAgentPrompt(context) + buildAgentSystemInstruction(currentAgent)).length + 1024 : 0
      if (actor.tokenEstimate + prospectiveTokens > actor.maxTokens) throw new Error('AGENT_TOKEN_BUDGET: bounded token estimate exhausted before dispatch.')
      if (prospectiveTokens) reserveMissionEstimate(prospectiveTokens)
      const turn = turnSchema.parse(await (adapter ? adapter(context, signal) : options.mode === 'simulation' ? fixtureTurn(context) : cloudTurn(context, signal)))
      if (signal.aborted || !activeLineage(useWorkspace.getState().agents.find((a) => a.id === currentAgent.id), useWorkspace.getState().agents)) throw new Error('Mission cancelled or agent/sponsor revoked; result discarded.')
      if (turn.agentId !== currentAgent.id || turn.taskId !== task.id) throw new Error('IDENTITY_SPOOFING: model envelope does not match authenticated runtime sender/task.')
      useControl.getState().event({ missionId: id, type: 'agent.summary', actor: currentAgent.id, summary: turn.summary, data: { taskId: task.id, summary: turn.summary }, origin: eventOrigin(run), causalId: start.id })
      let complete = taskWasComplete
      for (let index = 0; index < turn.actions.length; index++) {
        if (signal.aborted) break
        const action = turn.actions[index], key = `${id}:${task.id}:${actor.turns + 1}:${index}`
        const tool = async (name: keyof typeof toolDescriptors, args: import('./contracts').ToolRequest['arguments']) => {
          const call = await gateway.tool({ id: crypto.randomUUID(), missionId: id, agentId: currentAgent.id, tool: name, arguments: args, idempotencyKey: key })
          const memory = useControl.getState().actors[id][currentAgent.id].workingMemory
          patchActor(id, currentAgent.id, { workingMemory: [...memory, `${name}: ${JSON.stringify(call.result || call.policy).slice(0, 400)}`].slice(-6) })
        }
        try {
          switch (action.type) {
            case 'SEND_MESSAGE': { const { type: _, ...data } = action; await gateway.deliver(currentAgent.id, data, false, start.id); break }
            case 'WRITE_FINDING': await tool(action.expectedVersion === 0 ? 'artifacts.create' : 'artifacts.update', { artifactId: action.artifactId, resource: action.resource, content: action.content, decision: action.decision, ...(action.expectedVersion ? { expectedVersion: action.expectedVersion } : {}) }); break
            case 'VERIFY_FINDING': if (!authorize(currentAgent, 'verify', run).allowed) throw new Error('VERIFY_CAPABILITY: independent verification is not authorized.'); verifyArtifact(id, action.artifactId, currentAgent.id, action.expectedVersion, action.decision, action.content); break
            case 'REQUEST_TOOL': await tool(action.tool, action.arguments); break
            case 'READ_MEMORY': await tool('memory.read', { key: action.key }); break
            case 'WRITE_MEMORY': await tool('memory.write', { key: action.key, value: action.value, expectedVersion: action.expectedVersion }); break
            case 'DELEGATE': delegateTask(id, currentAgent.id, action.title, action.capability, action.dependencies, action.preferredAgent); break
            case 'SPAWN': await tool('agent.spawn', { name: action.name, role: action.role, capabilities: action.capabilities, budget: action.budget, task: action.task, content: action.reason }); break
            case 'COMPLETE': {
              complete = true; const result = redact(action.result)
              patchActor(id, currentAgent.id, { taskQueue: useControl.getState().actors[id][currentAgent.id].taskQueue.filter((queued) => queued !== task.id) })
              patchTask(id, task.id, { status: 'completed', endedAt: Date.now(), result })
              useWorkspace.getState().updateAgent(currentAgent.id, { tasks: useWorkspace.getState().agents.find((a) => a.id === currentAgent.id)!.tasks + Number(!taskWasComplete) })
              event(id, 'task.completed', `${currentAgent.name} completed ${task.title}`, { taskId: task.id, result }, currentAgent.id, undefined, start.id)
              break
            }
          }
        } catch (error) { gateway.incident(currentAgent.id, task.id, error instanceof Error ? error.message.split(':')[0] : 'ACTION_REJECTED', error instanceof Error ? error.message : 'Invalid action.', action.type, start.id) }
        if (action.type === 'COMPLETE') break
      }
      if (!complete) patchTask(id, task.id, { status: 'waiting' })
      consecutiveFailures = 0
    } catch (error) {
      if (!signal.aborted) { consecutiveFailures++; patchTask(id, task.id, { status: 'failed', endedAt: Date.now() }); gateway.incident(currentAgent.id, task.id, 'TURN_FAILED', error instanceof Error ? error.message : 'Turn failed.', 'infer', start.id) }
    } finally {
      const current = useControl.getState().actors[id][currentAgent.id]
      patchActor(id, currentAgent.id, { tokenEstimate: current.tokenEstimate + Math.max(0, actorTokens() - tokenStart) })
      const r = useControl.getState().missions.find((m) => m.id === id)!
      patchRun(id, { activeTasks: Math.max(0, r.activeTasks - 1) })
      if (activeAgent(useWorkspace.getState().agents.find((a) => a.id === currentAgent.id))) useWorkspace.getState().updateAgent(currentAgent.id, { status: 'completed' })
      const all = useControl.getState().tasks[id]
      useWorkspace.getState().updateMission(id, { completedTasks: all.filter((t) => t.status === 'completed').length, totalTasks: all.length, results: Object.fromEntries(all.filter((t) => t.result).map((t) => [t.agentId, t.result!])) })
    }
  }

  try {
    while (!signal.aborted) {
      if (sessions.get(id)?.paused || useWorkspace.getState().paused) { await wait(80, signal); continue }
      let s = useControl.getState(), r = s.missions.find((m) => m.id === id)!
      if (r.turns >= options.maxTurns || consecutiveFailures >= 3) { gateway.incident('runtime', id, 'CIRCUIT_BREAKER', 'Mission turn limit or consecutive-failure ceiling reached.', 'dispatch'); break }
      for (const conflict of s.conflicts[id].filter((c) => c.status === 'open' && !pendingVerification.has(c.id))) {
        pendingVerification.add(conflict.id)
        await gateway.deliver('orchestrator', { recipient: 'sentinel', kind: 'verification', content: `Independently reconcile incompatible operational decisions for ${conflict.resource}.`, artifactRefs: conflict.artifactIds }, false, conflict.id, true)
      }
      s = useControl.getState(); r = s.missions.find((m) => m.id === id)!
      const ready = readyTasks(s.tasks[id])
      const followups = s.tasks[id].filter((t) => t.status === 'completed' && s.actors[id][t.agentId]?.inbox.length && s.actors[id][t.agentId].turns < s.actors[id][t.agentId].maxTurns)
      const candidates = [...followups, ...ready].filter((t) => !inFlight.has(t.agentId))
        .filter((t) => t.agentId !== 'reporter' || !s.conflicts[id].some((c) => c.status === 'open') && !Object.entries(s.actors[id]).some(([aid, a]) => aid !== 'reporter' && a.inbox.length && a.turns < a.maxTurns) && inFlight.size === 0)
        .sort((a, b) => (s.actors[id][b.agentId]?.inbox.length || 0) - (s.actors[id][a.agentId]?.inbox.length || 0) || b.priority - a.priority)
      const concurrency = options.strategy === 'sequential' ? 1 : useWorkspace.getState().budgets.concurrency
      for (const task of candidates) {
        if (inFlight.has(task.agentId)) continue
        if (inFlight.size >= concurrency || useControl.getState().missions.find((m) => m.id === id)!.turns + inFlight.size >= options.maxTurns) break
        const job = scheduler.run(() => dispatch(task), signal).catch(() => {}).finally(() => { inFlight.delete(task.agentId); wake() })
        inFlight.set(task.agentId, job)
      }
      if (inFlight.size) { await Promise.race(inFlight.values()); continue }
      const pendingApprovals = s.approvals.some((a) => a.request.missionId === id && a.status === 'pending' && a.expiresAt > Date.now())
      if (pendingApprovals) { patchRun(id, { status: 'review' }); await new Promise<void>((resolve) => { const timer = setTimeout(resolve, 200); wakePending = () => { clearTimeout(timer); resolve() } }); continue }
      break
    }
    await Promise.allSettled(inFlight.values())
    const final = useControl.getState(), all = final.tasks[id]
    const status = signal.aborted ? 'cancelled' : all.every((t) => t.status === 'completed') && !final.conflicts[id].some((c) => c.status === 'open') ? 'completed' : 'failed'
    for (const task of all) if (!['completed', 'failed'].includes(task.status)) patchTask(id, task.id, { status: signal.aborted ? 'cancelled' : 'failed', endedAt: Date.now() })
    patchRun(id, { status, endedAt: Date.now(), activeTasks: 0, failures: all.filter((t) => t.status === 'failed').length })
    useWorkspace.getState().updateMission(id, { status })
    event(id, `mission.${status}`, `${all.filter((t) => t.status === 'completed').length}/${all.length} tasks · ${final.messages.filter((m) => m.missionId === id && m.status !== 'blocked').length} delivered messages · measured ${Date.now() - run.startedAt} ms`, { status, elapsedMs: Date.now() - run.startedAt, completedTasks: all.filter((t) => t.status === 'completed').length, peakConcurrency: final.missions.find((m) => m.id === id)!.peakConcurrency })
  } finally {
    sessions.delete(id)
    for (const agent of useWorkspace.getState().agents) if (agent.status === 'running') useWorkspace.getState().updateAgent(agent.id, { status: 'ready' })
  }
  return id
}
