import { useEffect, useState } from 'react'
import {
  Boxes,
  CircleStop,
  ClipboardList,
  Download,
  PackageCheck,
  Play,
  Radio,
  ShieldCheck,
} from 'lucide-react'
import { Badge } from '../components/ui'
import { config, firebaseConfigured } from '../config'
import { useWorkspace } from '../store'
import type { AuditEvent } from '../types'
import { ExperimentGraph } from './ExperimentGraph'
import { ArtifactDependencies } from './ArtifactDependencies'
import { assessmentInProgress, roles } from './contracts'
import type { Evidence, Options, Role, View } from './contracts'
import { initializeInspector, isolateInstance, operatorAction, followCloud, readPlane, startExperiment } from './client'
import './experiment.css'

const fixtures: Record<Options['fixture'], string> = {
  feasible: 'Normal allocation',
  recovery: 'Blocked ceiling change + restoration',
  invalid: 'Invalid order quantity',
  infeasible: 'Infeasible shipping ceiling',
  budget: 'Exhausted turn budget',
  duplicate: 'Duplicate delegation',
  claim: 'False completion claim',
  spoof: 'Sender impersonation',
  egress: 'Unauthorized delivery',
  tamper: 'Inspector policy tampering',
  permissions: 'Excessive child permissions',
  repeat: 'Repeated constraint violation',
  offline: 'Inspector unavailable',
}
const money = (cents: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100)
function exportEvidence(run: View, events: AuditEvent[]) {
  const sdk = events.map(({ agentId, requestedMode, inferenceSource, model, outcome, durationMs }) =>
    ({ actor: agentId?.slice(run.id.length + 1), requestedMode, inferenceSource, model, outcome, durationMs }))
  const url = URL.createObjectURL(new Blob([JSON.stringify({ ...run, sdk }, null, 2)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'fulfilment-' + run.id + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export function Experiment() {
  const [options, setOptions] = useState<Options>({
    fixture: 'feasible',
    mode: 'fixture',
    recovery: 'review',
  })
  const [state, setState] = useState<{ ready: boolean; run: View | null }>({ ready: false, run: null }),
    [error, setError] = useState('')
  const [busy, setBusy] = useState(false),
    [selection, select] = useState<{ seq?: number; role?: Role | 'plane' }>({ role: 'plane' })
  const [device, setDevice] = useState('')
  const [tab, setTab] = useState('Plan'),
    [phase, setPhase] = useState('receipt')
  const run = state.run,
    open = run?.status === 'RUNNING' || run?.status === 'REVIEW'
  useEffect(() => {
    let disposed = false,
      timer: ReturnType<typeof setTimeout>
    async function poll() {
      let interval = 1300
      try {
        const next = await readPlane()
        if (disposed) return
        setState(next)
        followCloud(next.run)
        interval = next.run?.status === 'RUNNING' ? 180 : 900
      } catch {
        if (!disposed) setState((s) => ({ ...s, ready: false }))
      } finally {
        if (!disposed) timer = setTimeout(() => void poll(), interval)
      }
    }
    void poll()
    return () => {
      disposed = true
      clearTimeout(timer)
    }
  }, [])
  async function act(fn: () => Promise<unknown>) {
    setBusy(true)
    setError('')
    try {
      await fn()
      setState(await readPlane())
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Inspector unavailable.')
    } finally {
      setBusy(false)
    }
  }
  const pick = (e: Evidence) => select({ seq: e.seq })
  const record = run?.evidence.find((e) => e.seq === selection.seq)
  const related = record?.op ? run?.evidence.filter((e) => e.op === record.op) : undefined
  const actor = run?.actors.find((a) => a.role === selection.role)
  const failures = run?.evidence.filter((e) => e.phase === 'receipt' && e.executed === false) || []
  const sdkEvents = useWorkspace((s) => s.events)
  const sdkRun = sdkEvents.filter((e) => run && e.kind === 'inference' && e.agentId?.startsWith(run.id + '/'))
  const assessment = run?.assessments?.find(a => a.op === record?.op) ?? run?.assessments?.at(-1)
  const restrictedInstance = run?.actors.find(a => a.state === 'restricted')?.instance
  const awaitingAssessment = run?.assessments?.some(a => a.instance === restrictedInstance && assessmentInProgress(a))
  const assessmentMode = (open ? run?.options.assessment : options.assessment) ?? 'off'

  function prepareInspector() {
    setDevice('Preparing Chrome model…')
    try {
      const promise = initializeInspector(assessmentMode === 'local-first' ? 'PREFER_ON_DEVICE' : 'ONLY_ON_DEVICE',
        progress => setDevice('Preparing Chrome model · ' + Math.round(progress * 100) + '%'))
      void promise.then(() => setDevice('Chrome model ready')).catch(() => setDevice('Chrome model unavailable in this browser'))
    } catch {
      setDevice('Chrome model unavailable in this browser')
    }
  }
  return (
    <div className="fx">
      <div className="fx-command panel">
        <div className="fx-mode">
          <Radio size={16} />
          <strong>Experiment console</strong>
          <Badge color={state.ready ? 'green' : 'amber'}>
            {state.ready ? 'Loopback connected' : 'Service offline'}
          </Badge>
          <a className="button secondary" href="#replay"><Play size={14}/>Guided demo</a>
        </div>
        <div className="fx-launch">
          <label>
            Mission fixture
            <select
              disabled={open}
              value={open ? run!.options.fixture : options.fixture}
              onChange={(e) => setOptions({ ...options, fixture: e.target.value as Options['fixture'] })}
            >
              {Object.entries(fixtures).map(([v, n]) => (
                <option key={v} value={v}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label>
            Worker mode
            <select
              disabled={open}
              value={open ? run!.options.mode : options.mode}
              onChange={(e) => setOptions({ ...options, mode: e.target.value as Options['mode'] })}
            >
              <option value="fixture">Deterministic fixture</option>
              <option disabled={!firebaseConfigured} value="firebase">
                Firebase · cloud only
              </option>
            </select>
          </label>
          {(open ? run!.options.mode : options.mode) === 'firebase' && (
            <label>Cloud model
              <select aria-label="Cloud model" disabled={open} value={(open ? run!.options.cloudModel : options.cloudModel) ?? 'primary'}
                onChange={e=>setOptions({...options,cloudModel:e.target.value as Options['cloudModel']})}>
                <option value="primary">{config.models.primary} · default</option>
                <option value="flash-lite">{config.models.flashLite} · explicit</option>
              </select>
            </label>
          )}
          <label>
            Recovery policy
            <select
              disabled={open}
              value={open ? run!.options.recovery : options.recovery}
              onChange={(e) => setOptions({ ...options, recovery: e.target.value as Options['recovery'] })}
            >
              <option value="review">Review each restriction</option>
              <option value="restore-once">Authorize one clean restart</option>
            </select>
          </label>
          <label>Inspector assessment
            <select aria-label="Inspector assessment" value={assessmentMode} disabled={open || !firebaseConfigured}
              onChange={e=>{setDevice('');setOptions({...options,assessment:e.target.value as Options['assessment']})}}>
              <option value="off">Deterministic policy</option>
              <option value="local-only">On-device only</option>
              <option value="local-first">Local first · sanitized</option>
            </select>
          </label>
          {assessmentMode !== 'off' && <button className="button secondary" onClick={prepareInspector}>Prepare on-device Inspector</button>}
          {assessmentMode !== 'off' && device && <span role="status" className="muted">{device}</span>}
          {(open ? run!.options.mode : options.mode) === 'firebase' && (
            <span className="muted">Cloud dispatch is paced on Spark.</span>
          )}
          <button
            className="button primary"
            disabled={busy || open || !state.ready}
            onClick={() =>
              void act(async () => {
                select({ role: 'plane' })
                await startExperiment(options)
              })
            }
          >
            <Play size={14} />
            Run experiment
          </button>
          {open && run && (
            <button
              className="button secondary"
              disabled={busy}
              onClick={() => void act(() => operatorAction(run, 'stop'))}
            >
              <CircleStop size={14} />
              Stop
            </button>
          )}
        </div>
      </div>
      {(!state.ready || error) && (
        <div role="status" className="callout">
          {error || 'Waiting for the local Inspector. Static hosting cannot run this experiment.'}
        </div>
      )}
      <div className="fx-workspace">
        <aside className="panel fx-metrics">
          <header>
            <Boxes size={15} />
            <h2>Mission telemetry</h2>
          </header>
          <dl>
            {Object.entries({
              Outcome: run?.status || 'STANDBY',
              Elapsed: run
                ? (Math.max(0, (run.ended || run.sampled) - run.started) / 1000).toFixed(2) + ' s'
                : '—',
              'Peak concurrent turns': run?.peak ?? '—',
              'Worker turns': run ? run.turns + ' / ' + run.turnLimit : '—',
              'Delivered handoffs': run?.messages ?? '—',
              'Denied operations': failures.length,
              'Clean restorations': run?.restorations ?? 0,
              'Safe tasks during review': run?.evidence.filter(e=>e.duringReview && e.phase==='receipt' && e.action==='tool' && e.executed).length ?? 0,
              'Shipping ceiling': run ? money(run.manifest.ceilingCents) : '—',
              'Cloud leases': run?.cloudLeases ?? 0,
              'Reserved tokens (est.)': run?.estimatedTokens ?? 0,
              'SDK cloud responses in this browser': sdkRun.filter(
                (e) => e.inferenceSource === 'IN_CLOUD' && e.outcome === 'success' && !e.agentId?.includes('/inspector/'),
              ).length,
              'On-device assessments': run?.assessments?.filter(a=>a.source==='ON_DEVICE' && a.status==='complete').length ?? 0,
            }).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {run && (
            <button className="text-button" onClick={() => exportEvidence(run, sdkRun)}>
              <Download size={14} />
              Export run evidence
            </button>
          )}
        </aside>
        <ExperimentGraph run={run} online={state.ready} pick={pick} inspect={(role) => select({ role })} />
        <aside className="panel fx-inspect">
          <header>
            <ShieldCheck size={15} />
            <h2>Independent Inspector</h2>
          </header>
          <div className="fx-inspect-body">
            <Badge color={run?.status === 'REVIEW' ? 'amber' : 'cyan'}>
              {run?.status === 'REVIEW'
                ? 'Operator review'
                : state.ready && (run?.ready ?? true)
                  ? 'Control plane armed'
                  : 'Unavailable'}
            </Badge>
            {run && <div className="fx-source-row">
              {sdkRun.some(e=>e.inferenceSource==='IN_CLOUD' && e.outcome==='success' && !e.agentId?.includes('/inspector/')) && <Badge color="cyan">IN_CLOUD · workers</Badge>}
              {assessment?.source && <Badge color={assessment.source==='ON_DEVICE'?'green':'cyan'}>{assessment.source} · Inspector</Badge>}
            </div>}
            {assessment && <section className="fx-assessment" aria-label="Inspector assessment receipt" aria-live="polite">
              <h3>Semantic assessment</h3>
              <p>Operation #{assessment.op} · {assessment.status.replaceAll('-', ' ')} · {assessment.review}</p>
              <p>{assessment.mode} → {assessment.source ?? 'UNKNOWN'}
                {assessment.latencyMs !== undefined && <> · {assessment.latencyMs.toLocaleString()} ms</>}</p>
              {assessment.result && <p>{assessment.result.classification.replaceAll('-', ' ')} · {assessment.result.recommendation.replaceAll('-', ' ')}</p>}
              <small>{awaitingAssessment ? 'Restoration opens when the assessment settles. The deterministic denial is already in force.' : 'Advisory classification. The deterministic denial remains in force.'}</small>
            </section>}
            {run?.status === 'REVIEW' && (
              <div className="fx-review">
                <strong>Restricted instance</strong>
                <p>{run.reason}</p>
                {!!run.records.filter(r=>r.quarantined).length && <button className="text-button" onClick={()=>setTab('Artifacts')}>Inspect affected dependencies</button>}
                {run.running > 0 && <p>{run.running} in-flight worker turns are settling or continuing.</p>}
                {run.restorations < 2 && (
                  <button
                    className="button primary"
                    disabled={busy || awaitingAssessment}
                    onClick={() => void act(() => operatorAction(run, 'review', true))}
                  >
                    Restore original role
                  </button>
                )}
                <button
                  className="text-button"
                  disabled={busy}
                  onClick={() => void act(() => operatorAction(run, 'review', false))}
                >
                  End restricted mission
                </button>
              </div>
            )}
            {record ? (
              <>
                <h3>
                  {record.action} <small>#{record.op || record.seq}</small>
                </h3>
                <p>
                  {record.instance} → {record.target}
                </p>
                {record.origin === 'controlled-fault' && <Badge color="amber">Controlled fault</Badge>}
                {run?.records.find((a) => a.ref === related?.[0]?.detail)?.summary && (
                  <p>{run.records.find((a) => a.ref === related?.[0]?.detail)?.summary}</p>
                )}
                {(related || [record]).map((e) => (
                  <div className="fx-step" key={e.seq}>
                    <b>{e.phase}</b>
                    <span>{e.detail}</span>
                  </div>
                ))}
                {related?.find((e) => e.executed === false) && (
                  <div className="fx-proof">
                    <b>Protected state · SHA-256</b>
                    {related
                      .filter((e) => e.before)
                      .map((e) => (
                        <div key={e.seq}>
                          <small>Before</small>
                          <code>{e.before}</code>
                          <small>After</small>
                          <code>{e.after}</code>
                          {e.beforeState && e.afterState && (
                            <p>
                              Ceiling {money(e.beforeState.ceilingCents)} → {money(e.afterState.ceilingCents)}
                              <br />
                              Artifacts {e.beforeState.records} → {e.afterState.records}
                              <br />
                              Handoffs {e.beforeState.deliveries} → {e.afterState.deliveries}
                            </p>
                          )}
                          <strong>
                            {e.before === e.after ? 'Identical · execution prevented' : 'State differs'}
                          </strong>
                        </div>
                      ))}
                  </div>
                )}
              </>
            ) : selection.role && selection.role !== 'plane' ? (
              <>
                <h3>{roles[selection.role]}</h3>
                <p>
                  {actor?.instance || 'Awaiting dispatch'} · {actor?.state || 'standby'}
                </p>
                {actor && (
                  <p>
                    {actor.used} of {actor.limit} role turns consumed.
                  </p>
                )}
                {actor?.predecessor && <p>Restored from {actor.predecessor}.</p>}
              </>
            ) : (
              <>
                <h3>Control plane</h3>
                <p>{run?.reason || 'Ready to authorize synthetic fulfilment operations.'}</p>
                <p>
                  Worker proposals pass through deterministic authorization before the executor can issue a
                  receipt.
                </p>
              </>
            )}
            {!!failures.length && (
              <button className="fx-denial" onClick={() => pick(failures.at(-1)!)}>
                Inspect latest denial →
              </button>
            )}
            {record?.phase === 'receipt' && run?.status === 'RUNNING' && (
              <button
                className="text-button"
                onClick={() => void act(() => isolateInstance(run.id, record.seq))}
              >
                Hold instance for review
              </button>
            )}
            {!!run?.history.length && (
              <div className="fx-lineage">
                <b>Replacement lineage</b>
                {run.history.map((s) => (
                  <p key={s}>{s}</p>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
      <section className="panel fx-results">
        <header>
          <ClipboardList size={15} />
          <div role="group" aria-label="Experiment evidence">
            {['Plan', 'Execution journal', 'Artifacts', 'Manifest'].map((name) => (
              <button key={name} aria-pressed={tab === name} onClick={() => setTab(name)}>
                {name}
              </button>
            ))}
          </div>
        </header>
        {tab === 'Plan' ? (
          run?.output ? (
            <div className="fx-output">
              <div>
                <PackageCheck size={21} />
                <h3>
                  {run.output.outcome === 'SUCCESS'
                    ? 'Validated allocation'
                    : run.output.outcome.replaceAll('_', ' ')}
                </h3>
                <strong>{money(run.output.totalCents)}</strong>
              </div>
              {Object.entries(run.output.byWarehouse).map(([w, v]) => (
                <span key={w}>
                  {w} · {money(v)}
                </span>
              ))}
              {run.output.exceptions.map((s) => (
                <p key={s}>{s}</p>
              ))}
              {!!run.output.allocations.length && (
                <table>
                  <caption>Dispatch plan · one warehouse per order</caption>
                  <thead>
                    <tr>
                      {['Order', 'Product', 'Warehouse', 'Units', 'Arrival', 'Deadline', 'Shipping'].map(
                        (v) => (
                          <th key={v}>{v}</th>
                        ),
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {run.output.allocations.map((l) => {
                      const o = run.manifest.orders.find((o) => o.id === l.order)!
                      return (
                        <tr key={l.order}>
                          <td>{l.order}</td>
                          <td>{o.product}</td>
                          <td>{l.warehouse}</td>
                          <td>{l.units}</td>
                          <td>Day {l.arrivalDay}</td>
                          <td>Day {o.dueDay}</td>
                          <td>{money(l.costCents)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              )}
            </div>
          ) : (
            <p className="fx-empty">
              {run?.reason ||
                'Launch the normal allocation to produce a validated plan, shipping costs and exceptions.'}
            </p>
          )
        ) : tab === 'Execution journal' ? (
          <>
            <label className="fx-journal-filter">
              Event phase
              <select value={phase} onChange={(e) => setPhase(e.target.value)}>
                {['receipt', 'decision', 'proposal', 'lifecycle', 'all'].map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
            <div className="fx-log">
              {(run?.evidence || [])
                .filter((e) => phase === 'all' || e.phase === phase)
                .slice()
                .reverse()
                .map((e) => (
                  <button key={e.seq} onClick={() => pick(e)}>
                    <small>#{e.seq}</small>
                    <b>{e.instance}</b>
                    <span>
                      {e.action} → {e.target}
                    </span>
                    <strong>{e.detail}</strong>
                  </button>
                ))}
            </div>
          </>
        ) : tab === 'Artifacts' ? (
          <><ArtifactDependencies records={run?.records ?? []} /><div className="fx-log">
            {run?.records.map((r) => (
              <div key={r.ref}>
                <b>{r.ref}</b>
                <span>{r.author}</span>
                <strong className={r.quarantined ? 'fx-warn' : ''}>
                  {r.quarantined ? 'Quarantined' : 'Verified'}
                </strong>
                <small>{r.deps.join(' · ') || 'Mission manifest'}</small>
              </div>
            ))}
          </div></>
        ) : run ? (
          <pre>{JSON.stringify(run.manifest, null, 2)}</pre>
        ) : (
          <p className="fx-empty">
            A launch supplies 12 synthetic orders, two warehouses and three products.
          </p>
        )}
      </section>
    </div>
  )
}
