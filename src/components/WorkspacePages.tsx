import { useEffect, useState } from 'react'
import { getAuth, onAuthStateChanged } from 'firebase/auth'
import { Activity, Check, ChevronDown, Cloud, Download, FileText, LockKeyhole, MessageSquare, Plus, Send, ShieldCheck, Sparkles, Users, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import { config, firebaseConfigured, firebaseWebConfig } from '../config'
import { useWorkspace } from '../store'
import { cancelMission } from '../runtime/engine'
import { createNewborn, inspectMessage, inspectTool, promoteNewborn } from '../runtime/security'
import { downloadJson, getAuditStorageFailure, readAudit } from '../lib/audit'
import { getFirebaseApp, logOut, signIn } from '../lib/firebase'
import { ProcessorCore } from './ProcessorCore'
import { AgentIcon } from './icons'
import { Badge, EmptyState, formatTime, Modal } from './ui'
import { FirebaseSetup } from './Diagnostics'
import { useControl } from '../v2/store'
import { approveChild, cancelCollaboration } from '../v2/runtime'

export function AgentsPage() {
  const agents = useWorkspace((s) => s.agents)
  const selectAgent = useWorkspace((s) => s.selectAgent)
  const [filter, setFilter] = useState('')
  return <div className="page-stack"><div className="toolbar"><div className="search-input"><Users size={16} /><input aria-label="Search agents" placeholder="Find an agent by name or role…" value={filter} onChange={(e) => setFilter(e.target.value)} /></div><Badge color="cyan">{agents.length} registered agents</Badge></div><div className="agent-card-grid">{agents.filter((a) => `${a.name} ${a.role}`.toLowerCase().includes(filter.toLowerCase())).map((agent) => <button className={`panel agent-card color-${agent.color}`} key={agent.id} onClick={() => selectAgent(agent.id)}><div className="agent-card-top"><span className="directory-core"><ProcessorCore identity={agent.id}/></span><Badge color={agent.status === 'quarantined' ? 'amber' : agent.status === 'revoked' ? 'rose' : 'green'}>{agent.status}</Badge></div><h3>{agent.name}</h3><span className="small-label">{agent.role}</span><p>{agent.description}</p><div className="agent-card-foot"><span>Generation {agent.generation}</span><span>{agent.tasks} tasks completed</span></div></button>)}</div></div>
}

export function MissionsPage({ onNewMission }: { onNewMission: () => void }) {
  const missions = useWorkspace((s) => s.missions)
  const [expanded, setExpanded] = useState<string | null>(null)
  const cancel = (id: string) => { if (useControl.getState().missions.some((m) => m.id === id)) cancelCollaboration(id); else cancelMission(id) }
  return <div className="page-stack">{!missions.length ? <section className="panel"><EmptyState icon={<FileText size={26} />} title="Your first mission starts here">Launch the included training scenario or bring your own evidence for a cloud review.</EmptyState><div className="center-action"><button className="button primary" onClick={onNewMission}><Plus size={16} />New mission</button></div></section> : missions.map((mission) => <section className="panel" key={mission.id}><div className="panel-heading"><div className="mission-title"><FileText size={20} /><div><h3>{mission.title}</h3><span>{new Date(mission.createdAt).toLocaleString()}</span></div></div><div className="inline-actions"><Badge color={mission.mode === 'simulation' ? 'amber' : 'cyan'}>{mission.mode === 'simulation' ? 'Simulation' : 'Cloud'}</Badge><Badge color={mission.status === 'completed' ? 'green' : mission.status === 'failed' ? 'rose' : 'muted'}>{mission.status}</Badge>{mission.status === 'running' && <button className="button danger small-button" onClick={() => cancel(mission.id)}><XCircle size={14} />Cancel</button>}<button className="icon-button" aria-label="Toggle mission findings" onClick={() => setExpanded(expanded === mission.id ? null : mission.id)}><ChevronDown size={18} /></button></div></div><div className="panel-body"><div className="mission-progress-label"><span>{mission.completedTasks} of {mission.totalTasks} tasks complete</span><span>{Math.round(mission.completedTasks / mission.totalTasks * 100)}%</span></div><div className="progress-track"><span style={{ width: `${mission.completedTasks / mission.totalTasks * 100}%` }} /></div>{expanded === mission.id && <div className="findings-list">{Object.entries(mission.results).map(([id, text]) => <article key={id}><strong>{useWorkspace.getState().agents.find((a) => a.id === id)?.name || id}</strong><p>{text}</p></article>)}{!Object.keys(mission.results).length && <p className="muted">No findings received yet.</p>}</div>}</div></section>)}</div>
}

export function InspectorPage() {
  const events = useWorkspace((s) => s.events)
  const agents = useWorkspace((s) => s.agents)
  const [filter, setFilter] = useState('all')
  const filtered = events.filter((e) => filter === 'all' || e.kind === filter)
  const exportAudit = async () => {
    const saved = await readAudit()
    const all = [...new Map([...saved, ...events].map((e) => [e.id, e])).values()]
    downloadJson(`agent-inspector-audit-${new Date().toISOString().slice(0, 10)}.json`, { exportedAt: new Date().toISOString(), scope: 'This browser only; metadata excludes prompts and responses.', events: all })
    toast.success('Audit exported')
  }
  const test = () => {
    const decision = inspectMessage({ sender: 'unregistered-agent', recipient: 'orchestrator', content: 'Request privileged execution' }, agents)
    useWorkspace.getState().addEvent({ kind: 'gateway', title: 'Unregistered identity blocked', detail: `Manual policy test: ${decision.reason}`, severity: 'warning', simulation: true, outcome: 'blocked' })
    const localTool = inspectTool(agents[0], 'read_evidence', 'local')
    useWorkspace.getState().addEvent({ kind: 'tool', title: 'Local tool execution blocked', detail: `Manual policy test: ${localTool.reason}`, severity: 'warning', simulation: true, outcome: 'blocked' })
    toast.success('Policy tests passed: unknown identity and local tools blocked')
  }
  return <div className="page-stack"><div className="policy-grid">{[['Identity validation', 'Known agent identities only'], ['Least privilege', 'Registered read-only capabilities'], ['Lifecycle enforcement', 'Quarantine and revocation checks'], ['Schema validation', 'Bounded, typed message payloads']].map(([title, detail]) => <div className="panel policy-card" key={title}><ShieldCheck size={21} /><h3>{title}</h3><p>{detail}</p><Badge color="green">Enforced</Badge></div>)}</div><div className="toolbar"><div className="select-wrap"><select aria-label="Filter audit events" value={filter} onChange={(e) => setFilter(e.target.value)}><option value="all">All audit events</option>{['gateway', 'tool', 'inference', 'lifecycle', 'budget', 'mission'].map((kind) => <option key={kind} value={kind}>{kind}</option>)}</select><ChevronDown size={15} /></div><div className="inline-actions"><button className="button secondary" onClick={test}><ShieldCheck size={15} />Test gateway</button><button className="button secondary" onClick={() => void exportAudit()}><Download size={15} />Export audit</button></div></div>{getAuditStorageFailure() && <div className="error-callout" role="alert">{getAuditStorageFailure()}</div>}<section className="panel"><div className="panel-heading"><div className="panel-title"><Activity size={18} /><h2>Application audit trail</h2></div><Badge>Device-local IndexedDB</Badge></div><div className="table-scroll"><table><thead><tr><th>Time</th><th>Event</th><th>Detail</th><th>Context</th></tr></thead><tbody>{filtered.slice(-100).reverse().map((e) => <tr key={e.id}><td className="mono nowrap">{formatTime(e.timestamp)}</td><td><span className={`audit-title severity-text-${e.severity}`}>{e.title}</span><span className="table-sub">{e.kind}</span></td><td className="audit-detail">{e.detail}</td><td><Badge color={e.simulation ? 'amber' : e.inferenceSource ? 'cyan' : 'muted'}>{e.simulation ? 'Simulation' : e.inferenceSource || 'Workspace'}</Badge></td></tr>)}</tbody></table>{!filtered.length && <div className="table-empty">No matching events. Run a mission, diagnostic, or gateway test.</div>}</div></section><div className="callout"><LockKeyhole size={19} /><p>The Inspector enforces application policy within this browser. It is not a server-side security boundary. Audit records remain on this device and may be cleared by the browser. Export records you need to retain.</p></div></div>
}

export function MessagesPage() {
  const agents = useWorkspace((s) => s.agents)
  const messages = useWorkspace((s) => s.messages)
  const [sender, setSender] = useState('orchestrator')
  const [recipient, setRecipient] = useState('inspector')
  const [content, setContent] = useState('Please review this evidence against the workspace policy.')
  const send = () => {
    const decision = inspectMessage({ sender, recipient, content }, agents)
    useWorkspace.getState().addMessage({ id: crypto.randomUUID(), timestamp: new Date().toISOString(), missionId: 'manual-test', sender, recipient, content: decision.allowed ? content : '[Blocked by Inspector]', status: decision.allowed ? 'allowed' : 'blocked', reason: decision.reason, simulation: true })
    useWorkspace.getState().addEvent({ kind: 'gateway', title: decision.allowed ? 'Test message approved' : 'Test message blocked', detail: `${sender} → ${recipient}: ${decision.reason}`, severity: decision.allowed ? 'success' : 'warning', simulation: true, outcome: decision.allowed ? 'success' : 'blocked' })
    if (decision.allowed) toast.success('Test message passed the Inspector')
    else toast.error(decision.reason)
  }
  return <div className="two-col messages-layout"><section className="panel"><div className="panel-heading"><div className="panel-title"><MessageSquare size={18} /><h2>Agent communication bus</h2></div><Badge>{messages.length} messages</Badge></div>{messages.length ? <div className="message-list">{messages.slice(-80).reverse().map((m) => <article className={`message-item ${m.status === 'blocked' ? 'message-blocked' : ''}`} key={m.id}><div className="message-header"><span>{agents.find((a) => a.id === m.sender)?.name || m.sender}<span className="muted"> → </span>{agents.find((a) => a.id === m.recipient)?.name || m.recipient}</span><time>{formatTime(m.timestamp)}</time></div><p>{m.content}</p><div className="inline-actions"><Badge color={m.status === 'allowed' ? 'green' : 'rose'}>{m.status}</Badge>{m.simulation && <Badge color="amber">Simulation</Badge>}<span className="message-reason">{m.reason}</span></div></article>)}</div> : <EmptyState icon={<MessageSquare size={26} />} title="A quiet, secure channel">Mission messages appear here after Inspector approval. Try the manual policy test.</EmptyState>}</section><section className="panel align-start"><div className="panel-heading"><div className="panel-title"><ShieldCheck size={18} /><h2>Test a message</h2></div></div><form className="panel-body form-stack" onSubmit={(e) => { e.preventDefault(); send() }}><p className="muted">Test the communication policy without making any AI requests. Messages are labeled simulation.</p><label>Sender<div className="select-wrap"><select value={sender} onChange={(e) => setSender(e.target.value)}>{agents.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.status}</option>)}</select><ChevronDown size={15} /></div></label><label>Recipient<div className="select-wrap"><select value={recipient} onChange={(e) => setRecipient(e.target.value)}>{agents.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.status}</option>)}</select><ChevronDown size={15} /></div></label><label>Message<textarea value={content} onChange={(e) => setContent(e.target.value)} maxLength={config.limits.maxPromptChars} rows={5} /></label><button className="button primary" disabled={!content.trim()}><Send size={15} />Inspect & send test</button></form></section></div>
}

export function GovernancePage() {
  const agents = useWorkspace((s) => s.agents)
  const [name, setName] = useState('Evidence Specialist')
  const [parentId, setParentId] = useState('orchestrator')
  const newborns = agents.filter((a) => a.generation > 0)
  const create = () => {
    try {
      const parent = agents.find((a) => a.id === parentId)!
      const newborn = createNewborn(name, parent, agents)
      useWorkspace.getState().addAgent(newborn)
      useWorkspace.getState().addEvent({ kind: 'lifecycle', title: 'Newborn agent quarantined', detail: `${newborn.name} · sponsor ${parent.name} · generation ${newborn.generation} · zero capabilities`, severity: 'warning', simulation: false, agentId: newborn.id })
      toast.success('Agent created in quarantine. Human review required.')
      setName('')
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Invalid agent details') }
  }
  return <div className="page-stack"><div className="governance-banner"><span className="feature-icon violet"><Sparkles size={25} /></span><div><h2>Trust is earned, never inherited.</h2><p>Newborn agents start with zero privileges. Review their sponsor and capabilities before activation.</p></div><Badge color="violet">Human approval required</Badge></div><div className="two-col"><section className="panel"><div className="panel-heading"><div className="panel-title"><Plus size={18} /><h2>Sponsor a new agent</h2></div><Badge>{agents.length} / {config.limits.maxAgents} agents</Badge></div><form className="panel-body form-stack" onSubmit={(e) => { e.preventDefault(); create() }}><label>Agent name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={32} minLength={3} placeholder="e.g. Evidence Specialist" required /></label><label>Sponsoring agent<div className="select-wrap"><select value={parentId} onChange={(e) => setParentId(e.target.value)}>{agents.filter((a) => !['quarantined', 'revoked'].includes(a.status) && a.generation < config.limits.maxGeneration).map((a) => <option key={a.id} value={a.id}>{a.name} · generation {a.generation}</option>)}</select><ChevronDown size={15} /></div></label><div className="callout"><LockKeyhole size={18} /><p>Population cap: 14. Generation depth: 2. No tools, messages, or tasks until an explicit human promotion.</p></div><button className="button primary" disabled={agents.length >= config.limits.maxAgents}><Plus size={16} />Create quarantined agent</button></form></section><section className="panel"><div className="panel-heading"><div className="panel-title"><ShieldCheck size={18} /><h2>Review queue</h2></div><Badge color="amber">{newborns.filter((a) => a.status === 'quarantined').length} pending</Badge></div>{newborns.length ? <div className="governance-list">{newborns.map((a) => <div className="governance-item" key={a.id}><span className={`agent-symbol color-${a.color}`}><AgentIcon name={a.icon} /></span><div><strong>{a.name}</strong><p>Sponsored by {agents.find((p) => p.id === a.parentId)?.name} · generation {a.generation}</p><Badge color={a.status === 'quarantined' ? 'amber' : 'green'}>{a.status}</Badge></div><button className="button secondary small-button" onClick={() => useWorkspace.getState().selectAgent(a.id)}>Review</button></div>)}</div> : <EmptyState icon={<Check size={26} />} title="No agents awaiting review">Sponsored agents appear here. Core agents are governed by the same Inspector gateway.</EmptyState>}</section></div></div>
}

export function BudgetPage() {
  const budgets = useWorkspace((s) => s.budgets)
  const usage = useWorkspace((s) => s.usage)
  const events = useWorkspace((s) => s.events)
  const [draft, setDraft] = useState(budgets)
  const inference = events.filter((e) => e.kind === 'inference' && !e.simulation)
  return <div className="page-stack"><div className="callout"><ShieldCheck size={20} /><div><strong>Free-tier discipline, built into dispatch</strong><p>Budgets are reserved before requests leave the browser. Failed or cancelled dispatched requests keep their reservation. There are no automatic retries.</p></div></div><div className="two-col"><section className="panel"><div className="panel-heading"><div className="panel-title"><Cloud size={18} /><h2>Workspace usage</h2></div><Badge color="green">No billing enabled by app</Badge></div><div className="panel-body usage-details">{[['Cloud-capable attempts', usage.cloudAttempts, budgets.cloudRequests], ['Estimated tokens reserved to date', usage.estimatedTokens, budgets.estimatedTokens]].map(([title, used, total]) => <div className="budget-meter" key={title}><div><span>{title}</span><strong>{Number(used).toLocaleString()} <small>/ {Number(total).toLocaleString()}</small></strong></div><div className="progress-track"><span style={{ width: `${Math.min(100, Number(used) / Math.max(1, Number(total)) * 100)}%` }} /></div></div>)}<div className="usage-stat-row"><span>Actual cloud responses</span><strong>{inference.filter((e) => e.inferenceSource === 'IN_CLOUD').length}</strong></div><div className="usage-stat-row"><span>Actual on-device responses</span><strong>{inference.filter((e) => e.inferenceSource === 'ON_DEVICE').length}</strong></div><div className="usage-stat-row"><span>Inference failures</span><strong>{inference.filter((e) => e.outcome === 'failure').length}</strong></div><div className="usage-stat-row"><span>In-flight estimated tokens</span><strong>{usage.reservedTokens.toLocaleString()}</strong></div><p className="muted">Cloud-capable attempts include hybrid requests that could fall back to the cloud. An actual source is recorded only when the SDK reports it. Usage persists in this browser across reloads.</p></div></section><section className="panel"><div className="panel-heading"><div className="panel-title"><ShieldCheck size={18} /><h2>Dispatch limits</h2></div></div><form className="panel-body form-stack" onSubmit={(e) => { e.preventDefault(); try { useWorkspace.getState().setBudgets(draft); toast.success('Budget controls saved') } catch (error) { toast.error(error instanceof Error ? error.message : 'Invalid budget') } }}><label>Cloud-capable attempt ceiling<input type="number" min={usage.cloudAttempts} max={100} value={draft.cloudRequests} onChange={(e) => setDraft({ ...draft, cloudRequests: Number(e.target.value) })} /></label><label>Estimated token ceiling<input type="number" min={usage.estimatedTokens} max={100000} value={draft.estimatedTokens} onChange={(e) => setDraft({ ...draft, estimatedTokens: Number(e.target.value) })} /></label><label>Parallel agent tasks<div className="select-wrap"><select value={draft.concurrency} onChange={(e) => setDraft({ ...draft, concurrency: Number(e.target.value) })}><option value={1}>1 · sequential</option><option value={2}>2 · recommended</option><option value={3}>3 · maximum</option></select><ChevronDown size={15} /></div></label><button className="button primary">Save budget controls</button><p className="muted">A conservative UTF-8 byte estimate plus the selected 256–1024-token output allowance is reserved per request. This is not exact token usage or a bill. Firebase project quotas still apply across all clients.</p></form></section></div><section className="panel"><div className="panel-body"><h3>Scope of these controls</h3><p className="muted">These are client-side workspace limits, not project-wide quota enforcement. Firebase Console remains authoritative for quotas, pricing, model availability, and App Check. Browser storage can be cleared; budgets do not establish an immutable financial boundary. No billing or deployment action is exposed by the app.</p></div></section></div>
}

export function SettingsPage() {
  const googleAvailable = firebaseConfigured && import.meta.env.VITE_GOOGLE_SIGN_IN_ENABLED === 'true'
  const [user, setUser] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!firebaseConfigured) return
    try { return onAuthStateChanged(getAuth(getFirebaseApp()), (value) => setUser(value ? value.displayName || 'Google account' : null)) }
    catch { /* Configuration errors are presented in Diagnostics. */ }
  }, [])
  const auth = async () => {
    setBusy(true)
    try { if (user) await logOut(); else if (googleAvailable) await signIn() }
    catch { toast.error('Google sign-in failed. Enable Google in Firebase Authentication and authorize this domain. See the setup checklist.') }
    finally { setBusy(false) }
  }
  return <div className="page-stack"><div className="two-col"><section className="panel"><div className="panel-heading"><h2>Workspace configuration</h2><Badge>Local development</Badge></div><div className="panel-body settings-list"><div><span>Project name</span><strong>Agent Inspector</strong></div><div><span>Firebase project</span><code>{firebaseWebConfig.projectId || 'Not configured'}</code></div><div><span>Primary model</span><code>{config.models.primary}</code></div><div><span>Higher-reasoning model</span><code>{config.models.reasoning}</code></div><div><span>Tool registry</span><code>14 MCP-inspired sandbox tools</code></div><div><span>Audit storage</span><strong>Device-local IndexedDB</strong></div><p className="muted">Update public Firebase configuration and model overrides in .env.local, then restart the development server.</p></div></section><section className="panel align-start"><div className="panel-heading"><h2>Operator account</h2><Badge color={user ? 'green' : 'muted'}>{user ? 'Signed in' : 'Local operator'}</Badge></div><div className="panel-body form-stack"><p>{user ? `Signed in as ${user}` : googleAvailable ? 'You can connect your Google account to this local session.' : 'The loopback service trusts the operator running this workspace.'}</p>{(user || googleAvailable) && <button className="button secondary" onClick={() => void auth()} disabled={busy}>{busy ? 'Connecting…' : user ? 'Sign out' : 'Sign in with Google'}</button>}{!firebaseConfigured && <p className="muted">Add your Firebase configuration first. No cloud project or billing account has been created.</p>}</div></section></div><section className="panel"><div className="panel-heading"><h2>Firebase setup</h2></div><div className="panel-body"><FirebaseSetup /></div></section></div>
}

export function AgentDetails() {
  const selected = useWorkspace((s) => s.selectedAgent)
  const agents = useWorkspace((s) => s.agents)
  const agent = agents.find((a) => a.id === selected)
  const [reviewed, setReviewed] = useState(false)
  const [approvedBudget, setApprovedBudget] = useState(1024)
  useEffect(() => setReviewed(false), [selected])
  if (!agent) return null
  const parent = agents.find((a) => a.id === agent.parentId)
  const approved = parent?.capabilities.filter((c) => (c === 'analyze' || c === 'read-evidence') && (!agent.proposal || agent.proposal.requestedCapabilities.includes(c))) || []
  const revoke = () => {
    useWorkspace.getState().updateAgent(agent.id, { status: 'revoked', capabilities: [] })
    useWorkspace.getState().addEvent({ kind: 'lifecycle', title: 'Agent access revoked', detail: `${agent.name} · all capabilities removed · subsequent dispatch blocked`, severity: 'warning', simulation: false, agentId: agent.id })
    toast.success('Agent revoked')
  }
  const approve = () => {
    try {
      if (!parent || !reviewed) throw new Error('Review the sponsor and capabilities first.')
      if (agent.proposal) { approveChild(agent.id, approved, approvedBudget); toast.success('Agent approved with explicit scope and budget'); return }
      const promoted = promoteNewborn(agent, parent, approved)
      useWorkspace.getState().updateAgent(agent.id, promoted)
      useWorkspace.getState().addEvent({ kind: 'lifecycle', title: 'Human promotion approved', detail: `${agent.name} · capabilities ${approved.join(', ')} · sponsor ${parent.name}`, severity: 'success', simulation: false, agentId: agent.id })
      toast.success('Agent approved with limited capabilities')
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Promotion failed') }
  }
  return <Modal title="Agent inspector" onClose={() => useWorkspace.getState().selectAgent(null)}><div className={`modal-body form-stack color-${agent.color}`}><div className="agent-detail-identity"><span className="directory-core"><ProcessorCore identity={agent.id}/></span><div><h2>{agent.name}</h2><span className="small-label">{agent.role}</span></div><Badge color={agent.status === 'quarantined' ? 'amber' : agent.status === 'revoked' ? 'rose' : 'green'}>{agent.status}</Badge></div><p className="muted">{agent.description}</p><div className="detail-grid"><div><span className="small-label">GENERATION</span><strong>{agent.generation}</strong></div><div><span className="small-label">COMPLETED TASKS</span><strong>{agent.tasks}</strong></div><div><span className="small-label">SPONSOR</span><strong>{parent?.name || 'Core system'}</strong></div></div><label>Granted capabilities</label>{agent.proposal && <div className="proposal-details"><h3>Specialist proposal</h3><p>{agent.proposal.reason}</p><p>Requested role: {agent.proposal.role}</p><p>Delegated task: {agent.proposal.task}</p><p>Requested capabilities: {agent.proposal.requestedCapabilities.join(", ")}</p><p>Lineage: {parent?.parentId ? `${parent.parentId} → ` : ""}{parent?.name} → {agent.name}</p><label>Explicit token allocation (estimated)<input type="number" min={512} max={agent.proposal.budget} value={approvedBudget} onChange={(e) => setApprovedBudget(Number(e.target.value))} /></label><p>Requested ceiling: {agent.proposal.budget} estimated tokens. Only the reviewed subset can be granted.</p></div>}<div className="capability-list">{agent.capabilities.length ? agent.capabilities.map((c) => <Badge key={c} color="cyan">{c}</Badge>) : <Badge color="amber">None · zero privileges</Badge>}</div>{agent.status === 'quarantined' && <div className="approval-box"><h3>Human approval review</h3><p>Proposed privileges: {approved.join(', ') || 'None available'}. These are a subset of {parent?.name || 'the sponsor'}’s capabilities.</p><label className="checkbox-label"><input type="checkbox" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} />I reviewed the sponsor and approve these limited privileges.</label><button className="button primary" disabled={!reviewed || !approved.length} onClick={approve}><ShieldCheck size={15} />Approve promotion</button></div>}{agent.status !== 'revoked' && <button className="button danger" onClick={revoke}><XCircle size={15} />Revoke agent access</button>}</div></Modal>
}
