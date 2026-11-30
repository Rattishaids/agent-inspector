import { useState } from 'react'
import type { Report } from './contracts'
import { manifest, solve } from './planning'

const scenarios = {
  feasible: 'Normal allocation',
  invalid: 'Invalid order quantity',
  infeasible: 'Infeasible shipping ceiling',
} as const

export function PlanningSandbox() {
  const [fixture, setFixture] = useState<keyof typeof scenarios>('feasible')
  const [ceiling, setCeiling] = useState('')
  const [result, setResult] = useState<{report: Report; ceiling: number}>()
  return <details>
    <summary>Try the planning sandbox</summary>
    <form className="fx-intel" onSubmit={e => {
      e.preventDefault()
      const scenario = manifest(fixture)
      const value = ceiling === '' ? scenario.ceilingCents : Number(ceiling)
      if (Number.isInteger(value) && value >= 0 && value <= 10000) {
        setResult({report: solve({...scenario, ceilingCents:value}), ceiling:value})
      }
    }}>
      <div className="fx-intel-heading"><div>
        <h3>Browser-only planning sandbox</h3>
        <p>Change the ceiling on 12 synthetic orders and run the deterministic planner in this browser. Live workers and Inspector recovery run in the local lab.</p>
      </div></div>
      <div className="fx-sandbox-controls">
        <label>Sandbox fixture
          <select value={fixture} onChange={e => {setFixture(e.target.value as keyof typeof scenarios);setCeiling('');setResult(undefined)}}>
            {Object.entries(scenarios).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <label>Sandbox ceiling (USD cents)
          <input type="number" min={0} max={10000} step={1} value={ceiling} placeholder={String(manifest(fixture).ceilingCents)}
            onChange={e => {setCeiling(e.target.value);setResult(undefined)}}/>
        </label>
        <button type="submit" className="button secondary">Evaluate allocation</button>
      </div>
      {result && <div className="fx-sandbox-result" role="status">
        <strong>{result.report.outcome.replaceAll('_', ' ')}</strong>
        <p>Evaluated ceiling USD {(result.ceiling / 100).toFixed(2)}</p>
        {result.report.outcome === 'SUCCESS' &&
          <p>{result.report.allocations.length} validated orders · USD {(result.report.totalCents / 100).toFixed(2)}</p>}
        {result.report.exceptions.map(exception => <p key={exception}>{exception}</p>)}
      </div>}
    </form>
  </details>
}
