import type { ReactNode } from 'react'
import { Activity, Boxes, CircleDot, Database, GitBranch, Radio, Wallet } from 'lucide-react'
import { useWorkspace } from '../store'
import { useControl } from './store'

function Module({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return <section className="telemetry-module"><h3>{icon}<span>{title}</span><span className="telemetry-corner">⌁</span></h3><div className="telemetry-content">{children}</div></section>
}
function Meter({ value, max, label }: { value: number; max: number; label: string }) { return <div className="telemetry-meter" role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={Math.max(max, value, 1)}><span style={{ width: `${Math.min(100, value / Math.max(1, max) * 100)}%` }} /></div> }
function EstimateTrace({ values }: { values: number[] }) {
  if (values.length < 2) return <div className="telemetry-no-samples">{values.length ? 'ONE RECORDED SAMPLE' : 'NO INFERENCE SAMPLES'}</div>
  const peak = Math.max(1, ...values), path = values.slice(-16).map((value, i, list) => `${i * 140 / Math.max(1, list.length - 1)},${24 - value / peak * 21}`).join(' ')
  return <svg className="estimate-trace" viewBox="0 0 140 28" role="img" aria-label="Cumulative estimated tokens from recorded inference requests"><path d="M0 25H140" stroke="#254259" /><polyline points={path} stroke="#ae9ae8" strokeWidth="1.2" fill="none" /></svg>
}

export function TelemetryRail() {
  const control = useControl(), { agents, usage, budgets, events } = useWorkspace()
  const id = control.selectedMissionId, run = control.missions.find((m) => m.id === id)
  const tasks = control.tasks[id || ''] || [], actors = Object.values(control.actors[id || ''] || {})
  const messages = control.messages.filter((m) => m.missionId === id), artifacts = Object.values(control.artifacts[id || ''] || {})
  const sources = events.filter((e) => e.kind === 'inference' && !e.simulation), latest = sources.at(-1)
  let total = 0
  const tokenTrace: number[] = []
  for (const event of sources) { total += event.estimatedTokens || 0; tokenTrace.push(total) }
  const routes = new Set(messages.filter((m) => m.status !== 'blocked').map((m) => `${m.sender}:${m.recipient}`)).size
  return <aside className="telemetry-rail" aria-label="Live runtime telemetry">
    <div className="telemetry-heading"><Activity size={12} />SYSTEM TELEMETRY<span>ACTUAL</span></div>
    <Module title="Agent population" icon={<Boxes size={13} />}><div className="telemetry-value">{agents.filter((a) => !['quarantined', 'revoked'].includes(a.status)).length}<small> / {agents.length} active</small></div><div className="agent-leds">{agents.map((a) => <button key={a.id} title={`${a.name}: ${a.status}`} aria-label={`Inspect ${a.name} telemetry`} className={`agent-led led-${a.status}`} onClick={() => useControl.setState({ selectedActor: a.id, selectedMessage: null, selectedTool: null, selectedEvent: null })} />)}</div><dl><dt>Executing</dt><dd>{run?.activeTasks || 0}</dd><dt>Quarantined</dt><dd>{agents.filter((a) => a.status === 'quarantined').length}</dd></dl></Module>
    <Module title="Scheduler" icon={<GitBranch size={13} />}><dl><dt>Complete / tasks</dt><dd>{tasks.filter((t) => t.status === 'completed').length} / {tasks.length}</dd><dt>Concurrency cap</dt><dd>{budgets.concurrency}</dd><dt>Peak observed</dt><dd>{run?.peakConcurrency || 0}</dd><dt>Inbox queue</dt><dd>{actors.reduce((sum, a) => sum + a.inbox.length, 0)}</dd></dl><div className="task-strip" aria-label="Actual task states">{tasks.map((t) => <i key={t.id} className={`task-tile task-${t.status}`} title={`${t.agentId}: ${t.status}`} />)}{!tasks.length && <span>AWAITING DISPATCH</span>}</div></Module>
    <Module title="Routing" icon={<Radio size={13} />}><dl><dt>Observed routes</dt><dd>{routes}</dd><dt>Delivered</dt><dd>{messages.filter((m) => m.status !== 'blocked').length}</dd><dt>Consumed</dt><dd>{messages.filter((m) => m.status === 'consumed').length}</dd><dt>Deduplicated</dt><dd>{run?.duplicateMessages || 0}</dd></dl></Module>
    <Module title="Budget · estimated" icon={<Wallet size={13} />}><div className="telemetry-value">{usage.estimatedTokens.toLocaleString()}<small> tokens</small></div><Meter value={usage.estimatedTokens} max={budgets.estimatedTokens} label="Estimated workspace token consumption" /><dl><dt>Token ceiling</dt><dd>{budgets.estimatedTokens.toLocaleString()}</dd><dt>Cloud attempts</dt><dd>{usage.cloudAttempts} / {budgets.cloudRequests}</dd></dl><EstimateTrace values={tokenTrace} /></Module>
    <Module title="Shared memory" icon={<Database size={13} />}><dl><dt>Artifacts</dt><dd>{artifacts.length}</dd><dt>Verified</dt><dd>{artifacts.filter((a) => a.verification === 'verified').length}</dd><dt>Working records</dt><dd>{actors.reduce((sum, a) => sum + a.workingMemory.length, 0)}</dd><dt>Open conflicts</dt><dd>{control.conflicts[id || '']?.filter((c) => c.status === 'open').length || 0}</dd></dl></Module>
    <div className="telemetry-source"><CircleDot size={13} /><span>{latest?.inferenceSource || 'SOURCE UNKNOWN'}<small>{latest ? `${latest.outcome} · ${latest.durationMs || 0} ms · workspace` : 'No SDK response recorded'}</small></span></div>
  </aside>
}
