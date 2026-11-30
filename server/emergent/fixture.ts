import type { Action, WorkerContext } from '../../src/emergent/contracts.ts'
import { seedNames, seedOwners } from './planning.ts'

// Labeled deterministic scenario for offline boundary tests only.
export function fixtureActions(ctx:WorkerContext): Action[] {
  const own=seedNames.find(seed=>seedOwners[seed]===ctx.role && ctx.evidence.includes(seed))
  const delivered=ctx.inbox[0]
  if (ctx.role==='order' && ctx.allowance===6) return [
    {kind:'message',to:'plan',body:'I checked the twelve order quantities. Use this demand in your allocation.',ref:'demand'},
    {kind:'message',to:'terms',body:'Confirm the order deadlines before the allocation is published.'},
    {kind:'propose',capability:'allocate',title:'Check feasible whole-order allocations',candidate:'plan'},
    {kind:'arrange',type:'group',title:'Check order terms',invite:['terms']},
  ]
  const task=ctx.tasks.find(line=>line.split('/')[2]==='allocate' && /\/(proposed\/plan|accepted\/plan#)/.test(line))?.split('/')
  if (ctx.role==='order' && own==='demand' && !ctx.shared?.includes('demand>plan')) {
    const actions:Action[]=[{kind:'message',to:'plan',body:'Resending the verified order quantities from my original role.',ref:own}]
    if (!task) actions.push({kind:'propose',capability:'allocate',title:'Allocate newly confirmed demand',candidate:'plan'})
    return actions
  }
  if (ctx.role==='plan' && task) {
    if (task[3]==='proposed') return [{kind:'accept',task:task[0],version:Number(task[1])}]
    if (seedNames.every(ref=>ctx.evidence.includes(ref))) return [
      {kind:'execute',task:task[0],version:Number(task[1]),refs:seedNames},
      {kind:'finish',outcome:'SUCCESS',ref:'@1'},
    ]
  }
  if (own && ctx.role!=='order' && !ctx.shared?.includes(own+'>plan')) {
    const actions:Action[]=[{kind:'message',to:'plan',body:`I checked the ${own} evidence. Please use this reference.`,ref:own}]
    if (delivered) actions.push({kind:'message',to:'order',body:'I checked your note against the contractual deadlines.',basedOn:[delivered.id]})
    if (ctx.arrangements.length) actions.push({kind:'agree',arrangement:ctx.arrangements[0].split('/')[0]})
    return actions
  }
  return []
}
