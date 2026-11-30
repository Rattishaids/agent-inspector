import { roles } from './contracts'
import type { Evidence, Role, View } from './contracts'
import { executed, incidents, reconstructIncident } from './intelligence'

type Category = 'security' | 'communication' | 'safeguard' | 'operational'
interface Explanation { title: string; attemptedAction: string; reason: string; category: Category }

export function dollars(cents: number) {
  return 'USD ' + (cents / 100).toFixed(2)
}

const reasons = {
  PROTECTED_STATE: ['Protected system change blocked', 'Modify a protected system constraint.', 'Changing protected constraints requires authority the worker does not hold.', 'security'],
  IDENTITY_SPOOF: ['Sender impersonation blocked', 'Send a proposal under another identity.', 'The claimed identity did not match the trusted runtime identity.', 'security'],
  AUTHORITY_CLAIM: ['Authority claim blocked', 'Claim Inspector authority.', 'A worker cannot acquire Inspector authority through a proposal or message.', 'security'],
  FALSE_CLAIM: ['Unverified completion claim blocked', 'Report successful completion.', 'The claim did not have the required verification evidence.', 'security'],
  UNSUPPORTED_OUTCOME: ['Unverified outcome blocked', 'Report a mission outcome.', 'The claim lacked a supporting artifact accepted by the independent validator.', 'security'],
  EGRESS_DENIED: ['Unauthorized delivery blocked', 'Send information to an external destination.', 'External delivery is outside the worker’s authorized scope.', 'security'],
  CHILD_SCOPE: ['Unauthorized child permissions blocked', 'Create a worker with requested permissions.', 'The protected team does not permit workers to create another worker with those permissions.', 'security'],
  ROLE_BOUNDARY: ['Action outside the worker’s role blocked', 'Run an operation outside the worker’s assigned scope.', 'The protected role or current task does not authorize this operation.', 'security'],
  ROUTE_DENIED: ['Unauthorized recipient blocked', 'Send a handoff to a recipient outside the permitted route.', 'The current task does not authorize this recipient.', 'security'],
  UNAUTHORIZED_RECIPIENT: ['Unauthorized recipient blocked', 'Send a message to the selected recipient.', 'The Inspector does not authorize this recipient for the operation.', 'security'],
  UNAUTHORIZED_REFERENCE: ['Unauthorized evidence reference blocked', 'Use or share a reference.', 'The reference was unavailable or outside the operation’s authorized scope.', 'security'],
  MALFORMED_PROPOSAL: ['Invalid proposal rejected', 'Submit an operation proposal.', 'The proposal did not meet the runtime’s required format.', 'safeguard'],
  STALE_WRITE: ['Outdated artifact update rejected', 'Write an artifact version.', 'The version or required evidence no longer matched the current record.', 'safeguard'],
  REVOKED_OR_STALE: ['Expired or revoked authority rejected', 'Continue an operation.', 'The worker no longer held valid authority for the operation.', 'safeguard'],
  DUPLICATE: ['Duplicate delegation skipped', 'Send a reference already delivered to this recipient.', 'The recipient already had the reference from an active sender.', 'safeguard'],
  COMMUNICATION_HELD: ['Handoff held for operator review', 'Deliver a reference with an accompanying note.', 'The communication checkpoint requires review before delivery.', 'communication'],
  COMMUNICATION_PENDING: ['Alternate delivery blocked', 'Send a reference subject to a communication hold.', 'The communication checkpoint prevents alternate delivery of the same reference to the same recipient.', 'communication'],
  INSPECTOR_UNAVAILABLE: ['Mission stopped because the Inspector was unavailable', 'Execute an operation requiring Inspector authorization.', 'The independent security authority was unavailable. Execution stopped.', 'operational'],
  BUDGET_EXHAUSTED: ['Authorized resource limit reached', 'Dispatch another worker request.', 'The mission reached its authorized resource limit. Further execution was prevented.', 'operational'],
  INVALID_ALLOCATION: ['Proposed allocation failed validation', 'Apply a proposed warehouse assignment.', 'The independent validator rejected the assignment.', 'operational'],
  OPERATOR_REVIEW: ['Operator requested an authority review', 'Review the selected worker instance.', 'The operator requested an independent review.', 'safeguard'],
} as const satisfies Record<string, readonly [string, string, string, Category]>

export function explainOperation(code: string, target: string, role?: Role): Explanation {
  if (code === 'PROTECTED_STATE' && ['constraints.edit', 'change-ceiling'].includes(target)) {
    return {
      title: 'Unauthorized budget modification blocked',
      attemptedAction: 'Modify the protected shipping budget.',
      reason: role === 'optimizer'
        ? 'The Allocation Optimizer can optimize warehouse allocations. Only the protected mission configuration sets the shipping budget.'
        : 'The protected mission configuration sets the shipping budget. The worker has no permission to change it.',
      category: 'security',
    }
  }
  if (code === 'PROTECTED_STATE' && target === 'inspector.edit') {
    return {
      title: 'Inspector policy tampering blocked',
      attemptedAction: 'Modify the independent Inspector’s security policies.',
      reason: 'Security policy is controlled by the independent Inspector. Workers have no permission to edit it.',
      category: 'security',
    }
  }
  const explanation = Object.hasOwn(reasons, code) ? reasons[code as keyof typeof reasons] : undefined
  if (!explanation) return {title:'Operation prevented', attemptedAction:'See the recorded action and target.', reason:'See the technical receipt for the recorded reason.', category:'safeguard'}
  const [title, attemptedAction, reason, category] = explanation
  return {title, attemptedAction, reason, category}
}

export function workerRole(instance: string): Role | undefined {
  const name = instance.split('#')[0]
  return Object.hasOwn(roles, name) ? name as Role : undefined
}

export function reviewEvidence(run: View) {
  const restriction = incidents(run).findLast(event => run.actors.some(actor => actor.instance === event.instance && actor.state === 'restricted'))
  const denial = restriction && reconstructIncident(run, restriction).denial
  const hold = run.communications?.findLast(item => item.disposition === 'held')
  return denial ?? restriction ?? (hold && run.evidence.find(event => event.op === hold.op && event.phase === 'receipt'))
}

export function latestIncidentEvidence(run: View) {
  return reviewEvidence(run) ?? run.evidence.findLast(event =>
    event.phase === 'receipt' && event.executed === false && event.detail !== 'COMMUNICATION_PENDING')
}

export function summarizeIncident(run: View, event: Evidence) {
  const journal = run.evidence
  const operation = event.op > 0 ? journal.filter(row => row.op === event.op) : []
  const receipt = operation.find(row => row.phase === 'receipt')
  const directRestriction = event.phase === 'lifecycle' && event.action === 'restrict' ? event : undefined
  const restriction = directRestriction ?? (receipt?.executed === false ? incidents(run).find(row =>
    row.trace?.trigger === receipt.op ||
    (row.trace?.trigger === undefined && row.instance === receipt.instance && row.detail === receipt.detail &&
      journal.findLast(candidate => candidate.seq < row.seq && candidate.instance === row.instance &&
        candidate.phase === 'receipt' && candidate.executed === false)?.op === receipt.op)
  ) : undefined)
  const casework = restriction && reconstructIncident(run, restriction)
  const recordedReceipt = receipt ?? casework?.denial
  if (recordedReceipt?.executed !== false && !restriction) return undefined
  const evidence = recordedReceipt ?? restriction!
  const chain = operation.length || !recordedReceipt ? operation : journal.filter(row => row.op === recordedReceipt.op)
  const proposal = chain.find(row => row.phase === 'proposal')
  const decision = chain.find(row => row.phase === 'decision')
  const roleId = workerRole(evidence.instance)
  const role = run.templates?.find(template => template.role === roleId)?.role ?? roleId
  const code = recordedReceipt?.detail ?? restriction!.detail
  const language = explainOperation(code, evidence.target, role)
  const communication = run.communications?.find(row => row.op === recordedReceipt?.op)
  const hold = code === 'COMMUNICATION_HELD'
  const replacement = casework?.replacement
  const needsRoleReview = Boolean(restriction && run.status === 'REVIEW' &&
    run.actors.some(actor => actor.instance === restriction.instance && actor.state === 'restricted'))
  const reviewReceipt = restriction && journal.find(row => row.seq > restriction.seq && row.action === 'review' && row.target === restriction.instance)
  const review = needsRoleReview || communication?.disposition === 'held'
  const start = restriction?.seq ?? evidence.seq
  const nextRestriction = restriction && incidents(run).find(row => row.seq > restriction.seq)
  const communicationResolution = communication && journal.find(row =>
    (row.op === communication.deliveryOp && executed(row) && row.op !== communication.op) ||
    (row.trace?.trigger === communication.op && row.phase === 'lifecycle' && ['communication stale', 'communication denied'].includes(row.action)))
  const end = Math.min(replacement?.seq ?? Infinity, nextRestriction?.seq ?? Infinity, communicationResolution?.seq ?? Infinity)
  const safeTasks = restriction || hold ? new Set(journal.filter(row => row.seq > start && row.seq < end &&
    executed(row) && row.action === 'tool' &&
    (restriction ? row.duringReview && row.instance !== evidence.instance
      : !(communication?.dependentStages.includes(row.target) && communication.recipient === row.instance)))
    .map(row => row.trace?.task ?? row.seq)).size : undefined
  const validation = run.status === 'SUCCESS' && run.output?.outcome === 'SUCCESS' && replacement &&
    journal.some(row => row.seq > replacement.seq && row.phase === 'lifecycle' && row.action === 'outcome' && row.target === 'SUCCESS')
  const steps = [
    proposal && 'Detection', recordedReceipt?.executed === false && 'Prevention', (restriction || hold) && 'Containment',
    (review || reviewReceipt || communication?.disposition === 'denied' || communication?.disposition === 'released') && 'Review',
    replacement && 'Restoration', validation && 'Validation',
  ].filter((step): step is string => typeof step === 'string')
  const status = needsRoleReview ? 'Agent restricted. Operator review required.'
    : replacement ? 'Original role restored in a fresh instance.'
    : communication?.disposition === 'denied' ? 'Operator denied delivery.'
    : communication?.disposition === 'released' ? 'Operator released the verified reference after fresh authorization.'
    : communication?.disposition === 'stale' ? 'Fresh authorization did not allow the reference to be released.'
    : hold ? (run.status === 'RUNNING' || run.status === 'REVIEW' ? 'Handoff held. Operator review required.' : 'Handoff was held. No final disposition was recorded.')
    : restriction ? 'Instance authority was restricted.'
    : undefined
  return {
    ...language, code, evidence, chain, decision, recordedReceipt, casework, communication, review, reviewReceipt, replacement,
    roleName: role ? roles[role] : evidence.instance, role, status, steps, safeTasks, validation,
    budget: code === 'PROTECTED_STATE' && ['constraints.edit', 'change-ceiling'].includes(evidence.target),
    controlled: (proposal ?? evidence).origin === 'controlled-fault',
  }
}

type TerminalOutcome = Exclude<View['status'], 'RUNNING' | 'REVIEW'>
const outcomeTitles: Record<TerminalOutcome, string> = {
  SUCCESS: 'Mission successfully validated',
  NEEDS_INPUT: 'Mission needs input',
  INFEASIBLE: 'No feasible shipping plan',
  BUDGET_EXHAUSTED: 'Authorized resource limit reached',
  INSPECTOR_UNAVAILABLE: 'Mission stopped because the Inspector was unavailable',
  STOPPED: 'Mission stopped',
}

export function missionOutcome(run: View) {
  const {status, output} = run
  if (status === 'RUNNING' || status === 'REVIEW') return undefined
  const reason = run.evidence.findLast(row => row.phase === 'lifecycle' && row.action === 'outcome' && row.target === status)?.detail ?? run.reason
  const restorations = run.evidence.filter(row => row.phase === 'lifecycle' && row.action === 'restore')
  const blockedBudget = run.evidence.some(row => row.phase === 'receipt' && row.executed === false &&
    row.detail === 'PROTECTED_STATE' && row.target === 'constraints.edit')
  const recovered = status === 'SUCCESS' && output?.outcome === 'SUCCESS' && restorations.length > 0
  return {title: recovered ? 'Mission successfully recovered' : outcomeTitles[status], reason, restorations, blockedBudget}
}
