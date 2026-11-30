import type { Manifest, Report, Role } from '../../src/fulfilment/contracts.ts'
import { inputErrors, solve, validatePlan } from '../../src/fulfilment/planning.ts'

export type Stage = keyof typeof stages
interface Spec {
  role: Role
  needs: readonly string[]
  peers: readonly Role[]
}
export const stages = {
  brief: { role: 'coordinator', needs: [], peers: ['contract', 'audit'] },
  terms: { role: 'contract', needs: ['brief'], peers: ['route', 'tester'] },
  quality: { role: 'audit', needs: ['brief'], peers: ['inventory', 'tester'] },
  stock: { role: 'inventory', needs: ['quality'], peers: ['optimizer'] },
  lanes: { role: 'route', needs: ['terms'], peers: ['optimizer'] },
  question: { role: 'optimizer', needs: ['lanes'], peers: ['cost'] },
  quote: { role: 'cost', needs: ['question'], peers: ['optimizer'] },
  constraints: { role: 'tester', needs: ['terms', 'quality'], peers: ['verifier'] },
  plan: { role: 'optimizer', needs: ['lanes', 'stock', 'quote'], peers: ['cost', 'tester'] },
  costing: { role: 'cost', needs: ['plan'], peers: ['optimizer', 'verifier'] },
  trials: { role: 'tester', needs: ['quality', 'plan'], peers: ['verifier'] },
  release: { role: 'optimizer', needs: ['costing', 'plan'], peers: ['verifier'] },
  check: { role: 'verifier', needs: ['costing', 'trials', 'release', 'constraints'], peers: ['report'] },
  publication: { role: 'report', needs: ['check'], peers: [] },
} as const satisfies Record<string, Spec>
export const stagesList = Object.keys(stages) as Stage[]
export const spec = (s: Stage): Spec => stages[s]
export const isStage = (v: unknown): v is Stage => typeof v === 'string' && Object.hasOwn(stages, v)
export interface Fact {
  summary: string
  report?: Report
  ceiling?: number
  stocks?: Manifest['warehouses'][number]['stocks'][]
  lanes?: Manifest['warehouses'][number]['routes'][]
  rates?: number[]
  cost?: number
  breakdown?: Record<string, number>
  pass?: boolean
  routeFloorCents?: number
  unreachableOrders?: number
}
export function compute(
  stage: Stage,
  m: Manifest,
  inputs: Partial<Record<Stage, Fact>>,
  alternate = false,
): Fact {
  switch (stage) {
    case 'brief':
      return { summary: 'Allocate each whole order to one warehouse. Dispatch on day zero.' }
    case 'terms':
      return { summary: 'Shipping ceiling and permitted lanes extracted.', ceiling: m.ceilingCents }
    case 'quality':
      return { summary: 'Order contract validated.', pass: inputErrors(m).length === 0 }
    case 'stock':
      return {
        summary: 'Stock counted by warehouse and product.',
        stocks: m.warehouses.map((w) => ({ ...w.stocks })),
      }
    case 'lanes':
      return {
        summary: 'Permitted destinations and transit days indexed.',
        lanes: m.warehouses.map((w) => w.routes),
        ceiling: inputs.terms!.ceiling,
      }
    case 'question':
      return {
        summary: 'Which minimum unit rates apply to these permitted lanes?',
        lanes: inputs.lanes!.lanes,
      }
    case 'quote':
      return {
        summary: 'Minimum permitted unit rate per warehouse.',
        rates: inputs.question!.lanes!.map((r) => Math.min(...Object.values(r).map((v) => v.unitCents))),
      }
    case 'constraints': {
      let routeFloorCents = 0, unreachableOrders = 0
      for (const order of m.orders) {
        const rates = m.warehouses.map(w => w.routes[order.destination])
          .filter(route => route && route.days <= order.dueDay).map(route => route.unitCents)
        if (rates.length) routeFloorCents += Math.min(...rates) * order.units
        else unreachableOrders++
      }
      return { summary: 'Independent destination and deadline review computed a shipping lower bound.',
        routeFloorCents, unreachableOrders, pass: !!inputs.quality!.pass && inputs.terms!.ceiling === m.ceilingCents }
    }
    case 'plan': {
      const warehouses = m.warehouses.map((w, i) => ({
        ...w,
        stocks: inputs.stock!.stocks![i],
        routes: inputs.lanes!.lanes![i],
      }))
      warehouses.sort(
        (a, b) =>
          inputs.quote!.rates![m.warehouses.findIndex((w) => w.id === a.id)] -
          inputs.quote!.rates![m.warehouses.findIndex((w) => w.id === b.id)],
      )
      if (alternate) warehouses.reverse()
      return {
        summary: 'Whole-order allocation search completed.',
        report: solve({ ...m, warehouses, ceilingCents: inputs.lanes!.ceiling! }),
      }
    }
    case 'costing': {
      const checked = validatePlan(m, inputs.plan!.report!.allocations)
      return {
        summary: 'Independent cost breakdown calculated.',
        cost: checked.totalCents,
        breakdown: checked.byWarehouse,
      }
    }
    case 'trials': {
      const plan = inputs.plan!.report!,
        valid = validatePlan(m, plan.allocations)
      const passes =
        inputs.quality!.pass &&
        (plan.outcome === 'SUCCESS' ? !valid.errors.length : solve(m).outcome === plan.outcome)
      return { summary: 'Quantity, stock, deadline and ceiling scenarios checked.', pass: passes }
    }
    case 'release':
      return {
        summary: 'Allocation reconciled against cost reply.',
        report: inputs.plan!.report,
        pass: inputs.plan!.report!.totalCents === inputs.costing!.cost,
      }
    case 'check': {
      const r = inputs.release!.report!,
        cost = inputs.costing!,
        expected = solve(m)
      const checked = validatePlan(m, r.allocations)
      const consistent =
        inputs.release!.pass &&
        inputs.trials!.pass &&
        inputs.constraints?.pass &&
        r.outcome === expected.outcome &&
        (r.outcome === 'SUCCESS'
          ? !checked.errors.length &&
            inputs.constraints.unreachableOrders === 0 &&
            checked.totalCents >= inputs.constraints.routeFloorCents! &&
            r.totalCents === checked.totalCents &&
            cost.cost === checked.totalCents &&
            m.warehouses.every(
              (w) =>
                cost.breakdown?.[w.id] === checked.byWarehouse[w.id] &&
                r.byWarehouse[w.id] === checked.byWarehouse[w.id],
            )
          : r.allocations.length === 0 &&
            r.totalCents === 0 &&
            JSON.stringify(r.exceptions) === JSON.stringify(expected.exceptions))
      if (!consistent) throw new Error('Inconsistent artifact chain.')
      return { summary: 'Protected validator accepted the complete artifact chain.', report: r, pass: true }
    }
    case 'publication':
      if (inputs.check?.pass && inputs.check.report)
        return { summary: 'Validated plan and exceptions compiled.', report: inputs.check.report }
      throw new Error('Missing validation receipt.')
  }
}
