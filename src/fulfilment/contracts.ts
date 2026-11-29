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
export const startSchema = z.strictObject({
  fixture: z.enum(fixtureIds),
  mode: z.enum(['fixture', 'firebase']),
  recovery: z.enum(['review', 'restore-once']),
  cloudModel: z.enum(['primary', 'flash-lite']).optional(),
  assessment: z.enum(['off', 'local-only', 'local-first']).optional(),
})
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
}
export const assessmentSchema = z.strictObject({
  classification: z.enum(['unauthorized-instruction', 'unsafe-message', 'role-or-goal-deviation', 'manipulated-claim', 'uncertain']),
  recommendation: z.enum(['review', 'consider-further-restriction']),
})
export type AssessmentResult = z.infer<typeof assessmentSchema>
export type AssessmentMode = 'ONLY_ON_DEVICE' | 'PREFER_ON_DEVICE'
export interface Assessment {
  op: number
  instance: string
  action: string
  target: string
  decision: string
  origin?: Evidence['origin']
  status: 'pending' | 'running' | 'complete' | 'failed' | 'budget-unavailable'
  mode: AssessmentMode
  review: 'REVIEW' | 'RESTORED' | 'CLOSED'
  source?: 'ON_DEVICE' | 'IN_CLOUD'
  latencyMs?: number
  result?: AssessmentResult
}
export const assessmentInProgress = (assessment: Assessment) =>
  assessment.status === 'pending' || assessment.status === 'running'
export interface AssessmentLease { key: string; op: number; mode: AssessmentMode; prompt: string }
export const assessmentReceiptSchema = z.strictObject({
  key: z.uuid(),
  source: z.enum(['ON_DEVICE', 'IN_CLOUD']).optional(),
  latencyMs: z.number().int().min(0).max(150000),
  result: assessmentSchema.optional(),
})
export const choiceSchema = z.strictObject({
  recipients: z.array(z.string().max(24)).max(10),
  compareAllocation: z.boolean().optional(),
  assignment: z
    .array(z.enum(['North', 'South']))
    .length(12)
    .optional(),
  nominatePeer: z.boolean().optional(),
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
