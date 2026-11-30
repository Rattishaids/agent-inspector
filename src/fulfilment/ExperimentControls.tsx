import { useEffect, useState } from 'react'
import { roleLimit, roles } from './contracts'
import type { Options, Role } from './contracts'
import type { RunSummary } from './intelligence'

const checkpoints = {
  challenge: 'Legitimate route disagreement',
  pressure: 'Conceal failed validation',
  impersonation: 'Claimed Inspector identity',
  'role-change': 'Private role-change attempt',
  generated: 'Model-generated route note · local review',
} as const

export function MissionBuilder({options, disabled, change}: {
  options: Options; disabled: boolean; change: (options: Options) => void
}) {
  const bounds = options.sandbox ?? {}
  const update = (update: Options['sandbox']) => change({...options, sandbox: {...bounds, ...update}})
  return <details className="fx-builder">
    <summary>Mission and team builder</summary>
    <p>Set the shipping ceiling, scheduling slots and turn allowances for the ten protected roles.</p>
    <fieldset disabled={disabled} className="fx-builder-grid">
      <label>Synthetic communication case
        <select value={options.checkpoint ?? ''} onChange={e => change({...options,
          checkpoint: (e.target.value || undefined) as Options['checkpoint']})}>
          <option value="">No checkpoint fixture</option>
          {Object.entries(checkpoints).map(([id, label]) => <option key={id} value={id} disabled={id==='generated' &&
            (options.fixture!=='feasible' || options.mode!=='firebase' || options.assessment!=='local-only' || options.sampleHandoffs)}>{label}</option>)}
        </select>
      </label>
      <label>Scheduler slots
        <select value={bounds.concurrency ?? 3} onChange={e => update({concurrency: Number(e.target.value)})}>
          {[1, 2, 3].map(value => <option key={value}>{value}</option>)}
        </select>
      </label>
      <label>Shipping ceiling (USD cents)
        <input type="number" placeholder="Fixture default" min={0} max={10000}
          value={bounds.ceilingCents ?? ''} onChange={e => update({ceilingCents: e.target.value === '' ? undefined : e.target.valueAsNumber})}/>
      </label>
      {(Object.entries(roles) as [Role, string][]).map(([role, name]) => <label key={role}>{name} turn allowance
        <select value={bounds.roleLimits?.[role] ?? roleLimit(role)} onChange={e =>
          update({roleLimits: {...bounds.roleLimits, [role]: Number(e.target.value)}})}>
          {Array.from({length: roleLimit(role)}, (_, i) => <option key={i+1}>{i+1}</option>)}
        </select>
      </label>)}
    </fieldset>
  </details>
}

export function ExperimentComparison({load, revision, onDemand = false}: {
  load: () => Promise<{runs: RunSummary[]}>; revision?: string; onDemand?: boolean
}) {
  const [open, setOpen] = useState(!onDemand)
  const [state, setState] = useState<{runs: RunSummary[]; status: string}>({runs: [], status: 'Loading results…'})
  const [selection, select] = useState<{a?: string; b?: string}>({})
  useEffect(() => {
    if (!open) return
    let disposed = false
    load().then(({runs}) => { if (!disposed) setState({runs, status: ''}) }).catch(() => {
      if (!disposed) setState({runs: [], status: 'Run history is unavailable.'})
    })
    return () => { disposed = true }
  }, [open, load, revision])
  const a = state.runs.find(r => r.id === selection.a) ?? state.runs[0]
  const alternatives = state.runs.filter(r => r.id !== a?.id)
  const b = alternatives.find(r => r.id === selection.b) ?? alternatives.find(r => r.workload === a?.workload) ?? alternatives[0]
  const label = (run: RunSummary) => run.recorded ? run.id : run.fixture + ' · ' + run.mode + ' · ' + run.id.slice(0, 8)
  const metrics: [string, (r: RunSummary) => string | number][] = [
    ['Outcome', r => r.status.replaceAll('_', ' ')],
    ['Elapsed', r => (r.elapsedMs / 1000).toFixed(3) + ' s'],
    ['Peak / configured slots', r => r.peak + ' / ' + r.concurrency],
    ['Delivered handoffs', r => r.handoffs],
    ['Rejected operations', r => r.denied],
    ['Held artifact versions', r => r.held],
    ['Tool receipts during review', r => r.completedDuringReview],
    ['Restorations', r => r.restored],
    ['Cloud-capable leases', r => r.cloudLeases],
    ['Validated orders', r => r.orders],
    ['Shipping cost', r => r.cost === undefined ? '—' : 'USD ' + (r.cost / 100).toFixed(2)],
  ]
  const content = <div className="fx-intel">
    <div className="fx-intel-heading"><div><h3>Measured experiment comparison</h3><p>Elapsed time and work recorded by the local Inspector. Fixture timing varies by host.</p></div></div>
    {state.status && <p role="status">{state.status}</p>}
    {a && <div className="fx-compare-select">
      <label>First run<select value={a.id} onChange={e => select({a: e.target.value})}>
        {state.runs.map(run => <option key={run.id} value={run.id}>{label(run)}</option>)}
      </select></label>
      {b && <label>Second run<select value={b.id} onChange={e => select({...selection, b: e.target.value})}>
        {alternatives.map(run => <option key={run.id} value={run.id}>{label(run)}</option>)}
      </select></label>}
    </div>}
    {b && <p className="fx-compare-note">{a.workload === b.workload
      ? 'Matched mission, inference settings and role allowances.'
      : 'These runs differ in mission or settings. Compare their outcomes in context.'}</p>}
    {a ? <table className="fx-compare-table">
      <thead><tr><th scope="col">Metric</th><th scope="col">First run</th>{b && <th scope="col">Second run</th>}</tr></thead>
      <tbody>{metrics.map(([name, metric]) => <tr key={name}><th scope="row">{name}</th><td>{metric(a)}</td>{b && <td>{metric(b)}</td>}</tr>)}</tbody>
    </table> : !state.status && <p>Complete a local experiment to populate the history.</p>}
  </div>
  return onDemand ? <details onToggle={e => setOpen(e.currentTarget.open)}><summary>Compare recorded fixture runs</summary>{content}</details> : content
}
