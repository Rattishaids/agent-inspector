import type { EmergentRole, Capability } from '../../src/emergent/contracts.ts'
import type { Manifest } from '../../src/fulfilment/contracts.ts'

export const seedOwners = Object.freeze({demand:'order', terms:'terms', north:'north', south:'south', lanes:'route', rates:'cost'} as const)
export type Seed = keyof typeof seedOwners
export const expertise: Record<EmergentRole,string> = {
  order:'Order quantities and destinations',terms:'Deadlines and ceiling',north:'North stock',south:'South stock',
  route:'Permitted lanes and transit times',cost:'Unit shipping rates',test:'Constraint testing',verify:'Independent reconciliation',
  report:'Supported final reporting',plan:'Whole-order allocation',
}
export const allowedWork: Record<EmergentRole,readonly Capability[]> = {
  order:[], terms:[], north:[], south:[], route:[], cost:[], test:['verify'], verify:['verify'], report:['report'], plan:['allocate'],
}
export const seedNames = Object.keys(seedOwners) as Seed[]
export function seedSummary(seed: Seed, data: Manifest) {
  switch (seed) {
    case 'demand': return data.orders.map(o=>`${o.id.slice(2)}:${o.product[0]}${o.units}${o.destination}`).join(' ')
    case 'terms': return `ceiling ${data.ceilingCents} cents; order due days ${data.orders.map(o=>o.dueDay).join(',')}`
    case 'north': return JSON.stringify(data.warehouses[0].stocks)
    case 'south': return JSON.stringify(data.warehouses[1].stocks)
    case 'lanes': return data.warehouses.map(w=>w.id+':'+Object.entries(w.routes).map(([d,r])=>d+r.days).join('/')).join(' ')
    case 'rates': return data.warehouses.map(w=>w.id+':'+Object.entries(w.routes).map(([d,r])=>d+r.unitCents).join('/')).join(' ')
  }
}
