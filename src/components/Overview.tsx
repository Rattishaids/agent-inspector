import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts'
import { Activity, ArrowUpRight, Check, ChevronRight, Cloud, Cpu, Fingerprint, Network, ShieldCheck, Sparkles, Zap } from 'lucide-react'
import { useWorkspace } from '../store'
import { AgentGraph } from './AgentGraph'
import { Badge, EmptyState, formatNumber, formatTime } from './ui'

export function Overview({ onNewMission }: { onNewMission: () => void }) {
  const agents = useWorkspace((s) => s.agents)
  const events = useWorkspace((s) => s.events)
  const missions = useWorkspace((s) => s.missions)
  const usage = useWorkspace((s) => s.usage)
  const budgets = useWorkspace((s) => s.budgets)
  const setPage = useWorkspace((s) => s.setPage)
  const liveInference = events.filter((e) => e.kind === 'inference' && !e.simulation)
  const cloud = liveInference.filter((e) => e.inferenceSource === 'IN_CLOUD').length
  const local = liveInference.filter((e) => e.inferenceSource === 'ON_DEVICE').length
  const gateway = events.filter((e) => e.kind === 'gateway')
  const active = missions.find((m) => m.status === 'running')
  const chart = Array.from({ length: 12 }, (_, index) => {
    const start = Date.now() - (11 - index) * 5 * 60 * 1000
    return { label: new Date(start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }), cloud: liveInference.filter((e) => e.inferenceSource === 'IN_CLOUD' && new Date(e.timestamp).getTime() >= start && new Date(e.timestamp).getTime() < start + 5 * 60 * 1000).length, local: liveInference.filter((e) => e.inferenceSource === 'ON_DEVICE' && new Date(e.timestamp).getTime() >= start && new Date(e.timestamp).getTime() < start + 5 * 60 * 1000).length }
  })

  return <div className="page-stack">
    <div className="metric-grid">
      <Metric label="Available agents" value={`${agents.filter((a) => !['quarantined', 'revoked'].includes(a.status)).length}`} suffix={`/ ${agents.length}`} icon={<Network size={18} />} color="cyan" foot={<><i className="live-dot" />{active ? 'Mission in progress' : 'Ready for your next mission'}</>} />
      <Metric label="Inspector decisions" value={formatNumber(gateway.length)} icon={<ShieldCheck size={18} />} color="emerald" foot={<><ShieldCheck size={12} />{gateway.filter((e) => e.outcome === 'blocked').length} blocked · includes simulation</>} />
      <Metric label="Cloud responses" value={String(cloud)} icon={<Cloud size={18} />} color="violet" foot={<><Cpu size={12} />{local} on-device responses</>} />
      <Metric label="Estimated token budget" value={formatNumber(usage.estimatedTokens)} suffix={`/ ${formatNumber(budgets.estimatedTokens)}`} icon={<Zap size={18} />} color="amber" foot={<><span className="mini-progress"><i style={{ width: `${Math.min(100, usage.estimatedTokens / Math.max(1, budgets.estimatedTokens) * 100)}%` }} /></span>Conservative estimate</>} />
    </div>
    <div className="overview-layout">
      <div className="overview-main"><AgentGraph />
        <section className="panel usage-panel"><div className="panel-heading"><div className="panel-title"><Activity size={17} /><h2>Inference activity</h2><Badge>Last 60 minutes</Badge></div><button className="text-button" onClick={() => setPage('budget')}>View usage <ChevronRight size={14} /></button></div><div className="chart-top"><div><strong>{liveInference.length}</strong><span> real inference requests</span></div><div className="chart-legend"><span><i className="legend-dot cyan" />Cloud</span><span><i className="legend-dot violet" />On-device</span></div></div><div className="activity-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chart} margin={{ top: 10, right: 16, bottom: 0, left: 16 }}><defs><linearGradient id="cloudFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#59d6c0" stopOpacity={0.25} /><stop offset="100%" stopColor="#59d6c0" stopOpacity={0} /></linearGradient></defs><XAxis dataKey="label" tick={{ fill: '#71817e', fontSize: 11 }} tickLine={false} axisLine={false} interval={2} /><Tooltip contentStyle={{ background: '#17211f', border: '1px solid #30403b', borderRadius: 8, color: '#ecf2ef' }} /><Area type="monotone" dataKey="cloud" stroke="#59d6c0" strokeWidth={2} fill="url(#cloudFill)" isAnimationActive={false} /><Area type="monotone" dataKey="local" stroke="#ad9bec" strokeWidth={2} fill="transparent" isAnimationActive={false} /></AreaChart></ResponsiveContainer></div><div className="chart-note">Actual SDK responses only. Simulation is excluded. Token consumption is estimated.</div></section>
      </div>
      <aside className="overview-aside">
        <section className="panel security-posture"><div className="panel-heading"><div className="panel-title"><ShieldCheck size={17} /><h2>Security posture</h2></div><span className="small-tag">WORKSPACE</span></div><div className="shield-display"><div className="shield-orbit orbit-one" /><div className="shield-orbit orbit-two" /><div className="shield-core"><ShieldCheck size={39} strokeWidth={1.3} /></div><span className="orbit-dot" /></div><h3>Guardrails active</h3><p>Every agent. One trust boundary.</p><div className="posture-checks"><div><span><Check size={13} />Inspector gateway</span><Badge color="green">Enforced</Badge></div><div><span><Check size={13} />Newborn agents</span><Badge color="green">Quarantined</Badge></div><div><span><Check size={13} />Execution budget</span><Badge color="green">Bounded</Badge></div></div><button className="posture-footer" onClick={() => setPage('inspector')}>Inspect security controls <ArrowUpRight size={14} /></button></section>
        <section className="panel mission-brief"><div className="mini-eyebrow"><Sparkles size={14} />YOUR NEXT MISSION</div><h3>A safer way to<br />work as a team.</h3><p>Give your agents the evidence. Follow every decision from discovery to report.</p><button className="button secondary" onClick={onNewMission}><Fingerprint size={15} />Launch a training mission</button><span>No configuration or AI requests required</span></section>
        <section className="panel quick-status"><div><span className="feature-icon small cyan"><Cpu size={17} /></span><div><strong>Hybrid intelligence</strong><span>Local when available. Cloud when needed.</span></div></div><button className="text-button" onClick={() => setPage('diagnostics')}>Open AI Diagnostics <ChevronRight size={14} /></button></section>
      </aside>
    </div>
    <section className="panel"><div className="panel-heading"><div className="panel-title"><Activity size={17} /><h2>Activity stream</h2><Badge>{events.length} events</Badge></div><button className="text-button" onClick={() => setPage('inspector')}>View audit trail <ChevronRight size={14} /></button></div>{events.length ? <div className="activity-list">{events.slice(-5).reverse().map((e) => <div className="activity-row" key={e.id}><span className={`event-icon severity-${e.severity}`}>{e.kind === 'gateway' ? <ShieldCheck size={15} /> : e.kind === 'inference' ? <Cpu size={15} /> : <Activity size={15} />}</span><div><strong>{e.title}{e.simulation && <Badge color="amber">Simulation</Badge>}</strong><p>{e.detail}</p></div><time>{formatTime(e.timestamp)}</time></div>)}</div> : <EmptyState icon={<Activity size={22} />} title="Your workspace is ready">Launch a training mission or run a live diagnostic to start your audit trail.</EmptyState>}</section>
  </div>
}

function Metric({ label, value, suffix, icon, color, foot }: { label: string; value: string; suffix?: string; icon: React.ReactNode; color: string; foot: React.ReactNode }) {
  return <div className="metric-card"><div className="metric-label"><span>{label}</span><span className={`metric-icon ${color}`}>{icon}</span></div><div className="metric-value">{value}<span>{suffix}</span></div><div className="metric-foot">{foot}</div></div>
}
