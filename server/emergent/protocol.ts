import type { ZodIssue } from 'zod'
import { actionSchema, providerSchema } from '../../src/emergent/contracts.ts'

const fields = providerSchema.properties.actions.items.properties
const fieldNames = new Set(Object.keys(fields))

// Share field definitions across the provider's alternatives. Zod enforces exact fields and types per action.
export function workerSchema(canOwnTasks: boolean) {
  const shapes = new Map<string,{kinds:string[];required:string[]}>()
  const properties:Record<string,unknown> = {}
  for (const option of actionSchema.options) {
    const kind = option.shape.kind.value
    if (kind==='tool' || !canOwnTasks && ['accept','offer','decline','execute'].includes(kind)) continue
    const entries = Object.entries(option.shape)
    const required = entries.filter(([key,field])=>key!=='kind' && !field.isOptional()).map(([key])=>key)
    for (const [key] of entries) if (key!=='kind') properties[key]=fields[key as keyof typeof fields]
    const signature = JSON.stringify(required)
    const shape = shapes.get(signature) ?? {kinds:[],required}
    shape.kinds.push(kind)
    shapes.set(signature,shape)
  }
  const branches = Array.from(shapes.values(),({kinds,required})=>({
    type:'object',required,properties:{kind:{type:'string',enum:kinds}},
  }))
  const kinds=Array.from(shapes.values()).flatMap(shape=>shape.kinds)
  return {type:'object',required:['actions'],additionalProperties:false,properties:{
    actions:{type:'array',maxItems:4,items:{type:'object',additionalProperties:false,required:['kind'],
      properties:{kind:{type:'string',enum:kinds},...properties},anyOf:branches}},
  }}
}

export function safeIssues(issues: ZodIssue[]) {
  return issues.slice(0, 3).map(issue => {
    const path = issue.path.filter(key => typeof key === 'number' || fieldNames.has(String(key))).slice(0, 3)
    if (issue.code==='unrecognized_keys') {
      const known = issue.keys.filter(key=>fieldNames.has(key)).slice(0,3)
      if (known.length) return known.join(',')+'/unrecognized_keys'
    }
    return (path.join('.') || 'action') + '/' + issue.code
  }).join(' ')
}
