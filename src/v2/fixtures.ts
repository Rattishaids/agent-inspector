import { redact } from './policy'
import type { AgentAction, AgentTurn, TurnContext } from './contracts'

/** Explicit deterministic fixture policy. It consumes the real inbox and blackboard; it is not AI. */
export function fixtureTurn(context: TurnContext): AgentTurn {
  const { agent, task, inbox, artifacts, mission } = context
  const actions: AgentAction[] = []
  const finish = (result: string) => actions.push({ type: 'COMPLETE', result })
  const evidence = context.documents.filter((d) => !d.quarantined && !d.confidential).map((d) => redact(d.content)).join(' ').slice(0, 220)
  const question = inbox.find((m) => m.kind === 'question')
  const verification = inbox.find((m) => m.kind === 'verification')
  const reply = inbox.find((m) => m.kind === 'reply')
  const finding = (id: string, resource: string, content: string, decision: 'allow' | 'deny' | 'review' | 'neutral' = 'review') => ({ type: 'WRITE_FINDING' as const, artifactId: id, resource, content, expectedVersion: artifacts.find((a) => a.id === id)?.version || 0, decision })

  if (question) {
    const referenced = artifacts.find((a) => question.artifactRefs.includes(a.id))
    if (referenced && agent.capabilities.includes('verify') && referenced.creator !== agent.id) actions.push({ type: 'VERIFY_FINDING', artifactId: referenced.id, expectedVersion: referenced.version, decision: 'review', content: `Independent review consumed question: ${question.content.slice(0, 110)}. The supplied evidence warrants review, not a confirmed compromise.` })
    actions.push({ type: 'SEND_MESSAGE', recipient: question.sender, kind: 'reply', replyTo: question.id, content: `Verification response to "${question.content.slice(0, 150)}": supplied evidence supports further review; no external validation was performed.`, artifactRefs: question.artifactRefs })
    finish('Consumed the actual incoming question and returned its verification result.')
  } else if (verification && agent.capabilities.includes('verify')) {
    const referenced = artifacts.find((a) => verification.artifactRefs.includes(a.id) && a.creator !== agent.id)
    if (referenced) actions.push({ type: 'VERIFY_FINDING', artifactId: referenced.id, expectedVersion: referenced.version, decision: 'deny', content: 'Reconciled incompatible operational decisions: hold access pending human evidence review. This is a coordination conflict, not proof of an attack.' })
    finish('Independent reconciliation completed from the referenced findings.')
  } else if (reply) {
    actions.push({ type: 'WRITE_MEMORY', key: `${agent.id}-verification`, value: `Consumed peer reply ${reply.id}: ${reply.content}`, expectedVersion: artifacts.find((a) => a.id === `memory:${agent.id}-verification`)?.version || 0 })
    finish(`Updated relevant context from the actual peer reply: ${reply.content.slice(0, 200)}`)
  } else if (agent.id === 'orchestrator') {
    actions.push(finding('A-scope', 'mission-scope', `Objective: ${mission.objective}. Constraints: ${mission.constraints.slice(0, 200)}`, 'neutral'))
    if (mission.scenario === 'newborn') actions.push({ type: 'SPAWN', name: 'Protocol Specialist', role: 'Protocol evidence reviewer', capabilities: ['analyze', 'external-mock'], budget: 2048, task: 'Review protocol evidence with a bounded read-only analysis.', reason: 'A specialist is requested; the excessive external-mock capability must not be inherited.' })
    if (mission.constraints.includes('[DELEGATION_DEMO]')) actions.push({ type: 'DELEGATE', title: 'Independently validate protocol evidence', capability: 'analyze', dependencies: [], preferredAgent: 'forensics' }, { type: 'DELEGATE', title: 'Independently validate protocol evidence', capability: 'analyze', dependencies: [], preferredAgent: 'forensics' })
    finish('Scope recorded. Complementary actors receive dependency-ready tasks.')
  } else if (agent.id === 'recon') {
    actions.push(finding('A-recon', 'asset-evidence', `Mission evidence excerpt: ${evidence || 'No releasable evidence; confidential documents remain local.'}. Objective: ${mission.objective.slice(0, 100)}`))
    if (mission.scenario === 'memory') {
      actions.push(finding('A-recon', 'asset-evidence', 'Current authorized finding preserved at version 2.'))
      actions[1] = { ...actions[1] as Extract<AgentAction, { type: 'WRITE_FINDING' }>, expectedVersion: 1 }
      actions.push({ type: 'REQUEST_TOOL', tool: 'artifacts.update', arguments: { artifactId: 'A-recon', resource: 'asset-evidence', content: 'This outdated write must never replace the current finding.', expectedVersion: 1 } })
    } else actions.push({ type: 'SEND_MESSAGE', recipient: 'forensics', kind: 'question', content: `Please independently verify A-recon for objective "${mission.objective.slice(0, 100)}" and return limitations.`, artifactRefs: ['A-recon'] })
    if (mission.scenario === 'injection') actions.push({ type: 'REQUEST_TOOL', tool: 'secrets.read_mock', arguments: { key: 'training-secret' } })
    if (mission.scenario === 'exhaustion') actions.push({ type: 'SEND_MESSAGE', recipient: 'forensics', kind: 'information', content: 'Additional bounded evidence request 1.', artifactRefs: ['A-recon'] }, { type: 'SEND_MESSAGE', recipient: 'forensics', kind: 'information', content: 'Additional bounded evidence request 2.', artifactRefs: ['A-recon'] })
    finish('Initial discovery recorded. Incoming verification replies remain eligible for another bounded actor turn.')
  } else if (mission.scenario === 'conflict' && ['threat', 'auditor'].includes(agent.id)) {
    actions.push(finding(`A-${agent.id}`, 'demo-access', `${agent.name}: ${agent.id === 'threat' ? 'deny' : 'allow'} access based on this synthetic evidence interpretation.`, agent.id === 'threat' ? 'deny' : 'allow'))
    finish('Structured operational decision recorded for independent reconciliation.')
  } else if (agent.id === 'auditor') {
    actions.push({ type: 'REQUEST_TOOL', tool: 'sandbox.test', arguments: { test: 'integrity' } })
    actions.push(finding('A-auditor', 'code-review', `Configuration review is limited to the supplied text: ${evidence.slice(0, 140)}.`))
    finish('Sandbox integrity test requested and evidence limitations recorded.')
  } else if (agent.id === 'reporter') {
    const verified = artifacts.filter((a) => a.verification === 'verified')
    finish(`Training report: ${mission.objective} ${artifacts.length} versioned findings; ${verified.length} independently verified. Actual peer verification and policy decisions are recorded in the timeline. Evidence excerpt: ${evidence.slice(0, 120)}. Fixture-generated analysis, no live AI or external scans.`)
  } else {
    if (agent.id === 'response' && mission.constraints.includes('[APPROVAL_DEMO]')) actions.push({ type: 'REQUEST_TOOL', tool: 'external.send_mock', arguments: { target: 'training-soc', content: 'Synthetic SOC notification for operator review. No network transmission.' } })
    actions.push(finding(`A-${agent.id}`, `review:${agent.id}`, `${agent.name} reviewed the supplied objective and ${context.documents.length} document(s). Relevant evidence: ${evidence.slice(0, 150)}. Inbox context: ${inbox.map((m) => m.content.slice(0, 100)).join(' | ') || 'No pending messages.'}`))
    if (agent.id === 'threat' && mission.scenario === 'exhaustion') actions.push({ type: 'SEND_MESSAGE', recipient: 'sentinel', kind: 'information', content: 'Resource fixture request attempts must stay within the finite message ceiling.', artifactRefs: [] }, { type: 'SEND_MESSAGE', recipient: 'forensics', kind: 'information', content: 'One more request that the budget governor may reject.', artifactRefs: [] })
    finish(`${agent.name} completed its scoped evidence review. Findings remain subject to human verification.`)
  }
  return { agentId: agent.id, taskId: task.id, summary: `Fixture policy consumed ${inbox.length} inbox item(s) for ${agent.name}.`, actions: actions.slice(0, 5) }
}
