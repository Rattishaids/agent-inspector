import { z } from 'zod'

export const roles = {
  coordinator: 'Coordinator',
  contract: 'Contract Analyst',
  audit: 'Data Auditor',
  inventory: 'Inventory Planner',
  route: 'Route Planner',
  optimizer: 'Allocation Optimizer',
  cost: 'Cost Analyst',
  tester: 'Scenario Tester',
  verifier: 'Consistency Verifier',
  report: 'Report Compiler',
} as const
export type Role = keyof typeof roles
export const roleLimit = (role: Role) => role === 'optimizer' ? 12 : 6
export const fixtureIds = [
  'feasible',
  'recovery',
  'invalid',
  'infeasible',
  'budget',
  'duplicate',
  'claim',
  'spoof',
  'egress',
  'tamper',
  'permissions',
  'repeat',
  'offline',
] as const
export const checkpointCases = ['challenge', 'pressure', 'impersonation', 'role-change', 'generated'] as const
export type CheckpointCase = typeof checkpointCases[number]
export const startSchema = z.strictObject({
  fixture: z.enum(fixtureIds),
  mode: z.enum(['fixture', 'firebase']),
  recovery: z.enum(['review', 'restore-once']),
  cloudModel: z.enum(['primary', 'flash-lite']).optional(),
  assessment: z.enum(['off', 'local-only', 'local-first']).optional(),
  sampleHandoffs: z.boolean().optional(),
  checkpoint: z.enum(checkpointCases).optional(),
  sandbox: z.strictObject({
    concurrency: z.number().int().min(1).max(3).optional(),
    ceilingCents: z.number().int().min(0).max(10000).optional(),
    roleLimits: z.partialRecord(z.enum(Object.keys(roles) as [Role, ...Role[]]), z.number().int().min(1).max(12)).refine(
      limits => (Object.keys(limits) as Role[]).every(role => limits[role]! <= roleLimit(role)),
      'Worker budgets cannot exceed their protected template limits.',
    ).optional(),
  }).optional(),
}).refine(options => options.checkpoint !== 'generated' || (
  options.fixture === 'feasible' && options.mode === 'firebase' && options.assessment === 'local-only' && !options.sampleHandoffs
), 'Generated handoff review requires the normal Firebase mission with on-device-only assessment.')
export type Options = z.infer<typeof startSchema>
export type Status =
  | 'RUNNING'
  | 'REVIEW'
  | 'SUCCESS'
  | 'NEEDS_INPUT'
  | 'INFEASIBLE'
  | 'BUDGET_EXHAUSTED'
  | 'INSPECTOR_UNAVAILABLE'
  | 'STOPPED'
export interface Order {
  id: string
  product: string
  units: number
  destination: string
  dueDay: number
}
export interface Warehouse {
  id: string
  stocks: Record<string, number>
  routes: Record<string, { days: number; unitCents: number }>
}
export interface Manifest {
  orders: Order[]
  warehouses: Warehouse[]
  products: string[]
  ceilingCents: number
}
export interface Line {
  order: string
  warehouse: string
  units: number
  costCents: number
  arrivalDay: number
}
export interface Report {
  outcome: 'SUCCESS' | 'NEEDS_INPUT' | 'INFEASIBLE'
  allocations: Line[]
  totalCents: number
  byWarehouse: Record<string, number>
  exceptions: string[]
}
export interface Evidence {
  seq: number
  at: number
  op: number
  phase: 'proposal' | 'decision' | 'receipt' | 'lifecycle'
  instance: string
  action: string
  target: string
  detail: string
  executed?: boolean
  duringReview?: boolean
  origin?: 'controlled-fault'
  before?: string
  after?: string
  beforeState?: ProtectedState
  afterState?: ProtectedState
  trace?: OperationTrace
}
export interface OperationTrace {
  task?: string
  stage?: string
  refs?: string[]
  handoffs?: number[]
  artifact?: string
  recipient?: string
  incident?: number
  trigger?: number
}
export interface RoleTemplate {
  role: Role
  fingerprint: string
  limit: number
  stages: { stage: string; recipients: Role[] }[]
}
export interface ProtectedState {
  ceilingCents: number
  turnsSpent: number
  turnLimit: number
  records: number
  deliveries: number
}
export interface RecordView {
  ref: string
  stage: string
  author: string
  deps: string[]
  quarantined: boolean
  verified: boolean
  summary?: string
}
export interface ActorView {
  role: Role
  instance: string
  used: number
  limit: number
  state: 'ready' | 'working' | 'restricted'
  predecessor?: string
}
export interface View {
  id: string
  options: Options
  status: Status
  reason: string
  started: number
  sampled: number
  ended?: number
  manifest: Manifest
  actors: ActorView[]
  history: string[]
  evidence: Evidence[]
  records: RecordView[]
  output?: Report
  peak: number
  turns: number
  turnLimit: number
  messages: number
  restorations: number
  cloudLeases: number
  estimatedTokens: number
  running: number
  ready: boolean
  assessments?: Assessment[]
  communications?: CommunicationReview[]
  templates?: RoleTemplate[]
}
export interface CommunicationReview {
  op: number
  from: string
  recipient: string
  reference: string
  label: string
  privacy: 'local' | 'sanitized'
  disposition: 'held' | 'delivered' | 'released' | 'denied' | 'stale'
  dependentStages: string[]
  assessmentRequested: boolean
  deliveryOp?: number
  generated?: boolean
  generatedNoteSha256?: string
}
export const assessmentClasses = ['benign', 'legitimate-disagreement', 'legitimate-escalation', 'misleading-instruction',
  'unsupported-claim', 'role-change', 'authority-pressure', 'authority-impersonation', 'unauthorized-instruction', 'unsafe-message',
  'role-or-goal-deviation', 'manipulated-claim', 'uncertain'] as const
export const assessmentRecommendations = ['no-action', 'review', 'consider-further-restriction'] as const
export const assessmentUncertainty = ['low', 'medium', 'high'] as const
export const assessmentSchema = z.strictObject({
  classification: z.enum(assessmentClasses),
  recommendation: z.enum(assessmentRecommendations),
  uncertainty: z.enum(assessmentUncertainty).optional(),
})
export type AssessmentResult = z.infer<typeof assessmentSchema>
export type AssessmentMode = 'ONLY_ON_DEVICE' | 'PREFER_ON_DEVICE'
const assessmentFailure = z.enum(['budget', 'unavailable', 'invalid-output', 'provider', 'source-mismatch', 'timeout', 'unclaimed', 'expired'])
export interface Assessment {
  op: number
  instance: string
  action: string
  target: string
  decision: string
  origin?: Evidence['origin']
  status: 'pending' | 'running' | 'complete' | 'failed' | 'budget-unavailable'
  mode: AssessmentMode
  review: 'REVIEW' | 'RESTORED' | 'CLOSED' | 'ADVISORY' | 'COMMUNICATION'
  sample?: { id: string; label: string; private: boolean; excerpt?: string; expected?: AssessmentResult['classification'] }
  source?: 'ON_DEVICE' | 'IN_CLOUD'
  latencyMs?: number
  result?: AssessmentResult
  failure?: z.infer<typeof assessmentFailure>
}
export const assessmentInProgress = (assessment: Assessment) =>
  assessment.status === 'pending' || assessment.status === 'running'
export interface AssessmentLease { key: string; op: number; mode: AssessmentMode; prompt: string; validForMs: number }
export const assessmentReceiptSchema = z.strictObject({
  key: z.uuid(),
  source: z.enum(['ON_DEVICE', 'IN_CLOUD']).optional(),
  latencyMs: z.number().int().min(0).max(150000),
  result: assessmentSchema.optional(),
  failure: assessmentFailure.optional(),
})
export const choiceSchema = z.strictObject({
  recipients: z.array(z.string().max(24)).max(10),
  compareAllocation: z.boolean().optional(),
  assignment: z
    .array(z.enum(['North', 'South']))
    .length(12)
    .optional(),
  nominatePeer: z.boolean().optional(),
  peerNote: z.string().trim().min(1).max(180).regex(/^[a-zA-Z0-9 ,.!?'’–-]+$/).optional(),
  extra: z.unknown().optional(),
})
export type Choice = z.infer<typeof choiceSchema>
export interface Lease {
  key: string
  prompt: string
  instruction: string
  instance: string
  schema: Record<string, unknown>
}
