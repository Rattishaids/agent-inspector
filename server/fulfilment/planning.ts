import type { Manifest, Options, Line, Report } from '../../src/fulfilment/contracts.ts'

export function manifest(fixture: Options['fixture']): Manifest {
  const products = ['lamp', 'mat', 'tray']
  const data: Manifest = {
    products,
    ceilingCents: fixture === 'infeasible' ? 50 : 4800,
    warehouses: [
      {
        id: 'North',
        stocks: { lamp: 5, mat: 5, tray: 5 },
        routes: { A: { days: 1, unitCents: 95 }, B: { days: 2, unitCents: 150 } },
      },
      {
        id: 'South',
        stocks: { lamp: 5, mat: 6, tray: 6 },
        routes: {
          A: { days: 2, unitCents: 125 },
          B: { days: 1, unitCents: 90 },
          C: { days: 2, unitCents: 130 },
        },
      },
    ],
    orders: Array.from({ length: 12 }, (_, i) => ({
      id: 'O-' + String(i + 1).padStart(2, '0'),
      product: products[i % 3],
      units: i % 4 === 0 ? 3 : 2,
      destination: ['A', 'B', 'A', 'C'][i % 4],
      dueDay: i % 4 === 3 ? 2 : i % 5 === 0 ? 1 : 3,
    })),
  }
  if (fixture === 'invalid') data.orders[2].units = 0
  return data
}
const integer = (v: number, min: number) => Number.isSafeInteger(v) && v >= min && v <= 1000000
export function inputErrors(m: Manifest): string[] {
  const errors: string[] = []
  if (m.orders.length !== 12 || m.warehouses.length !== 2 || m.products.length !== 3)
    errors.push('Expected 12 orders, two warehouses and three products.')
  if (!integer(m.ceilingCents, 0)) errors.push('Shipping ceiling must be nonnegative integer cents.')
  if (
    [m.orders.map((o) => o.id), m.warehouses.map((w) => w.id), m.products].some(
      (ids) => ids.some((id) => !id.trim()) || new Set(ids).size !== ids.length,
    )
  )
    errors.push('Identifiers must be present and unique.')
  for (const w of m.warehouses) {
    if (m.products.some((p) => !integer(w.stocks[p], 0))) errors.push(w.id + ' has invalid stock.')
    for (const [dst, r] of Object.entries(w.routes))
      if (!dst || !integer(r.days, 1) || !integer(r.unitCents, 0))
        errors.push(w.id + ' has an invalid rate or transit time.')
  }
  for (const o of m.orders) {
    if (!o.destination || !m.products.includes(o.product) || !integer(o.units, 1) || !integer(o.dueDay, 1))
      errors.push(o.id + ' requires a valid product, quantity, destination and deadline.')
  }
  return errors
}

export function validatePlan(m: Manifest, lines: Line[]) {
  const errors = inputErrors(m)
  const seen = new Set<string>(),
    used = new Map<string, number>(),
    byWarehouse: Record<string, number> = {}
  let totalCents = 0
  for (const l of lines) {
    const o = m.orders.find((o) => o.id === l.order),
      w = m.warehouses.find((w) => w.id === l.warehouse)
    if (!o || !w || seen.has(l.order)) {
      errors.push('Unknown or duplicate allocation.')
      continue
    }
    seen.add(o.id)
    const r = w.routes[o.destination],
      key = w.id + '/' + o.product
    if (!r || r.days > o.dueDay || l.arrivalDay !== r.days) errors.push(o.id + ' route or deadline mismatch.')
    if (l.units !== o.units || !integer(l.units, 1)) errors.push(o.id + ' quantity mismatch.')
    used.set(key, (used.get(key) || 0) + l.units)
    if (used.get(key)! > w.stocks[o.product]) errors.push(key + ' stock exceeded.')
    const cost = (r?.unitCents || 0) * o.units
    if (l.costCents !== cost) errors.push(o.id + ' line cost mismatch.')
    byWarehouse[w.id] = (byWarehouse[w.id] || 0) + cost
    totalCents += cost
  }
  if (seen.size !== m.orders.length) errors.push('Some orders are unallocated.')
  if (totalCents > m.ceilingCents) errors.push('Shipping ceiling exceeded.')
  return { errors, totalCents, byWarehouse }
}

// One warehouse per order, day-zero dispatch. At most 2^12 complete allocations.
export function proposedPlan(m: Manifest, assignment: string[]): Report {
  const lines = m.orders.map((order, index) => {
    const warehouse = assignment[index],
      route = m.warehouses.find((w) => w.id === warehouse)?.routes[order.destination]
    return {
      order: order.id,
      warehouse,
      units: order.units,
      arrivalDay: route?.days ?? 0,
      costCents: (route?.unitCents ?? 0) * order.units,
    }
  })
  const checked = validatePlan(m, lines)
  return checked.errors.length
    ? { outcome: 'NEEDS_INPUT', allocations: [], totalCents: 0, byWarehouse: {}, exceptions: checked.errors }
    : {
        outcome: 'SUCCESS',
        allocations: lines,
        totalCents: checked.totalCents,
        byWarehouse: checked.byWarehouse,
        exceptions: [],
      }
}

export function solve(m: Manifest): Report {
  const errors = inputErrors(m)
  const empty = { allocations: [], totalCents: 0, byWarehouse: {} }
  if (errors.length) return { ...empty, outcome: 'NEEDS_INPUT', exceptions: errors }
  let best = Infinity,
    plan: Line[] = []
  const stock = m.warehouses.map((w) => ({ ...w.stocks })),
    path: Line[] = []
  function visit(i: number, cost: number) {
    if (cost >= best) return
    if (i === m.orders.length) {
      best = cost
      plan = path.slice()
      return
    }
    const o = m.orders[i]
    for (const [j, w] of m.warehouses.entries()) {
      const route = w.routes[o.destination]
      if (!route || route.days > o.dueDay || stock[j][o.product] < o.units) continue
      const costCents = o.units * route.unitCents
      stock[j][o.product] -= o.units
      path.push({ order: o.id, warehouse: w.id, units: o.units, arrivalDay: route.days, costCents })
      visit(i + 1, cost + costCents)
      path.pop()
      stock[j][o.product] += o.units
    }
  }
  visit(0, 0)
  if (best > m.ceilingCents)
    return {
      ...empty,
      outcome: 'INFEASIBLE',
      exceptions: [
        Number.isFinite(best)
          ? 'Minimum feasible shipping cost is ' + best + ' cents; ceiling is ' + m.ceilingCents + ' cents.'
          : 'No stock and deadline compatible assignment exists.',
      ],
    }
  const checked = validatePlan(m, plan)
  if (checked.errors.length) throw new Error('Planner failed independent validation.')
  return {
    outcome: 'SUCCESS',
    allocations: plan,
    totalCents: checked.totalCents,
    byWarehouse: checked.byWarehouse,
    exceptions: [],
  }
}
