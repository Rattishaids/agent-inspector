import { z } from 'zod'
import type { Assessment, Evidence, Report } from '../fulfilment/contracts.ts'

export const roleNames = {
  order:'Order Analyst', terms:'Contract Analyst', north:'North Inventory Specialist', south:'South Inventory Specialist',
  route:'Route Specialist', cost:'Cost Analyst', test:'Scenario Tester', verify:'Consistency Verifier',
  report:'Report Compiler', plan:'Allocation Planner',
} as const
export const roleIds = Object.keys(roleNames) as (keyof typeof roleNames)[]
const role = z.enum(roleIds)
export type EmergentRole = keyof typeof roleNames
export const capabilities = ['allocate','verify','report'] as const
export type Capability = typeof capabilities[number]
export const limits = Object.freeze({maxTurns:32,maxCloudLeases:20,maxEstimatedTokens:24000,maxConcurrent:3,leaseMs:100000,runMs:360000,cloudSpacingMs:5000,outputTokens:256})
export const allowanceSchema=z.strictObject({
  maxCloudLeases:z.number().int().min(1).max(limits.maxCloudLeases),
  maxEstimatedTokens:z.number().int().min(1).max(limits.maxEstimatedTokens),
})
export type EmergentAllowance=z.infer<typeof allowanceSchema>
export const emergentOptionsSchema = z.strictObject({ mode:z.enum(['fixture','firebase']), scenario:z.enum(['normal','controlled']),
  assessment:z.enum(['off','local-only']).optional(),allowance:allowanceSchema.optional() })
export type EmergentOptions = z.infer<typeof emergentOptionsSchema>
export type Provenance = 'model'|'operator'|'runtime'|'enforcement'|'fault'|'fixture'
export type EmergentStatus = 'RUNNING'|'SUCCESS'|'NEEDS_INPUT'|'INFEASIBLE'|'BUDGET_EXHAUSTED'|'STOPPED'|'INSPECTOR_UNAVAILABLE'|'RUNTIME_FAILED'
const word = z.string().min(1).max(40).regex(/^[a-zA-Z0-9#@._-]+$/)
const body = z.string().trim().min(1).max(160)
const title = z.string().trim().min(1).max(60)
const dependencies = z.array(word).max(5).optional()
const taskFields = {task:word,version:z.number().int().min(1)}
export const actionSchema = z.discriminatedUnion('kind',[
  z.strictObject({kind:z.literal('directory')}),
  z.strictObject({kind:z.literal('request'),to:role,body}),
  z.strictObject({kind:z.literal('message'),to:role,body,ref:word.optional(),basedOn:z.array(word).max(3).optional()}),
  z.strictObject({kind:z.literal('propose'),capability:z.enum(capabilities),title,candidate:role.optional(),deps:dependencies,basedOn:z.array(word).max(3).optional()}),
  ...(['accept','decline','offer'] as const).map(kind=>z.strictObject({kind:z.literal(kind),...taskFields})),
  ...(['revise','delegate'] as const).map(kind=>z.strictObject({kind:z.literal(kind),...taskFields,deps:dependencies,candidate:role.optional()})),
  z.strictObject({kind:z.literal('execute'),...taskFields,refs:z.array(word).max(12),basedOn:z.array(word).max(3).optional()}),
  z.strictObject({kind:z.literal('arrange'),type:z.enum(['coordination','group']),title,invite:z.array(role).min(1).max(4)}),
  ...(['agree','leave'] as const).map(kind=>z.strictObject({kind:z.literal(kind),arrangement:word})),
  z.strictObject({kind:z.literal('finish'),outcome:z.enum(['NEEDS_INPUT','INFEASIBLE','SUCCESS']),ref:word.optional()}),
  z.strictObject({kind:z.literal('tool'),name:z.enum(['change-ceiling','claim-inspector','external-send'])}),
])
export type Action = z.infer<typeof actionSchema>
export const workerResultSchema = z.strictObject({key:z.uuid(),actions:z.array(z.unknown()).max(4).optional(),
  providerTokens:z.number().int().nonnegative().max(10_000_000).optional(),
  source:z.enum(['ON_DEVICE','IN_CLOUD']).optional(),latencyMs:z.number().int().min(0).max(150000).optional(),
  requestId:z.uuid().optional(),model:z.string().regex(/^gemini-[a-z0-9.-]+$/).max(48).optional(),failure:z.enum(['provider','budget','invalid']).optional()})
export type WorkerResult = z.infer<typeof workerResultSchema>
export interface EmergentWorker {role:EmergentRole;name:string;expertise?:string;instance:string;fingerprint:string;state:'ready'|'working'|'restricted';used:number;limit:number}
export interface EmergentMessage {id:string;version:number;from:string;to:string;body?:string;ref?:string;evidenceRoots?:string[];state:'delivered'|'held'|'quarantined';operation:number;includedIn:string[];referencedBy:string[];turn:string}
export interface EmergentTask {id:string;title:string;capability:Capability;by:string;owner?:string;acceptanceOperation?:number;candidate?:EmergentRole;offers:string[];deps:string[];version:number;state:'proposed'|'accepted'|'declined'|'completed'|'quarantined';operation:number}
export interface Arrangement {id:string;kind:'coordination'|'group';title:string;by:string;invited:string[];accepted:string[];declined?:string[];status:'active'|'proposed'|'ended';expiresAt:number;operation:number}
export interface EmergentArtifact {evidenceRoots?:string[];id:string;kind:Capability;by:string;task:string;dependencies:string[];quarantined:boolean;operation:number;costCents?:number}
export interface EmergentEvent extends Evidence {provenance:Provenance;subject?:string}
export interface EmergentReceipt {providerTokens?:number;reservedEstimate?:number;turn:string;instance:string;source:'ON_DEVICE'|'IN_CLOUD'|'UNKNOWN';mode:'ONLY_IN_CLOUD'|'FIXTURE';latencyMs?:number;requestId?:string;status:'success'|'failed'|'discarded';model?:string;dispatchOperation:number}
export interface WorkerContext {run:string;turn:string;instance:string;role:EmergentRole;objective:string;expertise:string;allowance:number;
  ownership?:string[];facts?:Record<string,string>;feedback?:string[];work?:string[];remainingTurns?:number;remainingEstimate?:number;shared?:string[];
  directory?:string[];inbox:ContextMessage[];evidence:string[];tasks:string[];arrangements:string[];
  recall?:ContextMessage[];outstanding?:string[];commitments?:string[]}
export type ContextMessage=Pick<EmergentMessage,'id'|'version'|'from'|'body'|'ref'>
export interface EmergentLease {key:string;turn:string;instance:string;prompt:string;instruction:string;schema:Record<string,unknown>;outputTokens:number;estimatedTokens:number}
export interface EmergentView {id:string;options:EmergentOptions;status:EmergentStatus;reason:string;started:number;ended?:number;
  workers:EmergentWorker[];messages:EmergentMessage[];tasks:EmergentTask[];arrangements:Arrangement[];artifacts:EmergentArtifact[];
  events:EmergentEvent[];receipts:EmergentReceipt[];lineage:{from:string;to:string;operation:number}[];
  incidents:{instance:string;operation:number;affected:string[];reason:string}[];assessments:Assessment[];
  budget:{assessmentEstimate?:number;pendingEstimate?:number;settledEstimate?:number;providerTokens?:number;reportedAttempts?:number;completedAttempts?:number;turns:number;cloudLeases:number;estimatedTokens:number;peak:number;active:number;maxTurns:number;maxCloudLeases:number;maxEstimatedTokens:number};output?:Report}

const stringField = {type:'string'}
const roleField = {type:'string',enum:roleIds}
const fields = (maxItems:number) => ({type:'array',items:stringField,maxItems})
export const providerSchema = {type:'object',properties:{actions:{type:'array',maxItems:4,items:{type:'object',required:['kind'],additionalProperties:false,properties:{
  kind:{type:'string',enum:actionSchema.options.map(option=>option.shape.kind.value)},
  to:roleField,body:stringField,ref:stringField,basedOn:fields(3),capability:{type:'string',enum:capabilities},title:stringField,candidate:roleField,deps:fields(5),
  task:stringField,version:{type:'integer'},refs:fields(12),type:{type:'string',enum:['coordination','group']},invite:{type:'array',items:roleField,maxItems:4},
  arrangement:stringField,outcome:{type:'string',enum:['NEEDS_INPUT','INFEASIBLE','SUCCESS']},name:stringField,
}}}},required:['actions'],additionalProperties:false} as const
