import { lazy, Suspense, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Activity, Bell, BookOpen, ChevronDown, ChevronRight, CircleHelp, Command, FlaskConical, Gauge, LayoutDashboard, Menu, MessageSquare, Network, Plus, Search, Settings, Shield, ShieldCheck, Sparkles, Terminal, Wallet, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Workflow as WorkflowIcon } from 'lucide-react'
import { Toaster } from 'sonner'
import { useWorkspace } from './store'
import type { Page } from './types'
import { Badge, Modal } from './components/ui'
import { readAudit } from './lib/audit'
import { firebaseConfigured } from './config'
import { useControl } from './v2/store'
import { pauseCollaboration } from './v2/runtime'

const Diagnostics = lazy(() => import('./components/Diagnostics').then((m) => ({ default: m.Diagnostics })))
const FulfilmentExperiment = lazy(() => import('./fulfilment/Experiment').then(m=>({ default:m.Experiment })))
const FulfilmentReplay = lazy(() => import('./fulfilment/Replay').then(m=>({ default:m.Replay })))
const CollectiveLab = lazy(() => import('./emergent/CollectiveLab').then(m=>({ default:m.CollectiveLab })))
const AgentDetails = lazy(() => import('./components/WorkspacePages').then((m) => ({ default: m.AgentDetails })))
const AgentsPage = lazy(() => import('./components/WorkspacePages').then((m) => ({ default: m.AgentsPage })))
const MissionsPage = lazy(() => import('./components/WorkspacePages').then((m) => ({ default: m.MissionsPage })))
const InspectorPage = lazy(() => import('./components/WorkspacePages').then((m) => ({ default: m.InspectorPage })))
const MessagesPage = lazy(() => import('./components/WorkspacePages').then((m) => ({ default: m.MessagesPage })))
const GovernancePage = lazy(() => import('./components/WorkspacePages').then((m) => ({ default: m.GovernancePage })))
const BudgetPage = lazy(() => import('./components/WorkspacePages').then((m) => ({ default: m.BudgetPage })))
const SettingsPage = lazy(() => import('./components/WorkspacePages').then((m) => ({ default: m.SettingsPage })))
const MissionModal = lazy(() => import('./components/MissionModal').then((m) => ({ default: m.MissionModal })))
const ControlRoom = lazy(() => import('./v2/ControlRoom').then((m) => ({ default: m.ControlRoom })))
const CommunicationsStudio = lazy(() => import('./v2/StudioPages').then((m) => ({ default: m.CommunicationsStudio })))
const ScenarioLab = lazy(() => import('./v2/StudioPages').then((m) => ({ default: m.ScenarioLab })))
const AnalyticsPage = lazy(() => import('./v2/StudioPages').then((m) => ({ default: m.AnalyticsPage })))
const SecurityInvestigation = lazy(() => import('./v2/StudioPages').then((m) => ({ default: m.SecurityInvestigation })))

const navigation: Array<{ page: Page; label: string; icon: LucideIcon; group: string }> = [
  { page: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'OPERATIONS' },
  { page: 'fulfilment', label: 'Fulfilment lab', icon: WorkflowIcon, group: 'OPERATIONS' },
  { page: 'emergent', label: 'Collective intelligence lab', icon: Network, group: 'OPERATIONS' },
  { page: 'replay', label: 'Guided demo', icon: BookOpen, group: 'OPERATIONS' },
  { page: 'agents', label: 'Agent network', icon: Network, group: 'OPERATIONS' },
  { page: 'missions', label: 'Missions', icon: Terminal, group: 'OPERATIONS' },
  { page: 'inspector', label: 'Inspector', icon: ShieldCheck, group: 'OPERATIONS' },
  { page: 'messages', label: 'Communications', icon: MessageSquare, group: 'OPERATIONS' },
  { page: 'diagnostics', label: 'AI Diagnostics', icon: FlaskConical, group: 'WORKSPACE' },
  { page: 'lab', label: 'Scenario Lab', icon: FlaskConical, group: 'WORKSPACE' },
  { page: 'governance', label: 'Agent governance', icon: Sparkles, group: 'WORKSPACE' },
  { page: 'budget', label: 'Budget & usage', icon: Wallet, group: 'WORKSPACE' },
  { page: 'analytics', label: 'Analytics', icon: Activity, group: 'WORKSPACE' },
  { page: 'settings', label: 'Settings', icon: Settings, group: 'WORKSPACE' },
]
const pageInfo: Record<Page, { title: string; description: string }> = {
  replay: { title:'Recorded fulfilment recovery', description:'Follow the recorded evidence from dispatch through containment and validation.' },
  fulfilment: { title:'Fulfilment lab', description:'Ten planning roles · local Inspector · synthetic warehouse operations' },
  emergent: { title:'Emergent Collective Intelligence Lab', description:'Ten specialists negotiate work on a synthetic shipment plan under an independent Inspector.' },
  lab: { title: 'Security Scenario Lab', description: 'Reproducible sandbox scenarios. Observable protection. No invented threats.' },
  analytics: { title: 'Runtime analytics', description: 'Measured execution, communication, and security outcomes.' },
  overview: { title: 'Agent command centre', description: 'Autonomous collaboration. Independent inspection. Every action accounted for.' },
  agents: { title: 'Meet your agent network', description: 'Specialized intelligence. Shared context. Governed collaboration.' },
  missions: { title: 'Mission control', description: 'From first evidence to final findings. Follow the whole operation.' },
  inspector: { title: 'Trust, with a trail', description: 'Inspect every message, capability check, and execution decision.' },
  messages: { title: 'The conversation behind the work', description: 'A typed communication bus with the Inspector at every exchange.' },
  diagnostics: { title: 'Hybrid AI Diagnostics', description: 'Local intelligence meets cloud capability. Verify where every request runs.' },
  governance: { title: 'Agent governance', description: 'Create deliberately. Approve explicitly. Grant only what is needed.' },
  budget: { title: 'Stay within your boundaries', description: 'Bounded concurrency, conservative estimates, and visible usage.' },
  settings: { title: 'Workspace settings', description: 'Connect your project and configure your operator account.' },
}

function App() {
  const page = useWorkspace((s) => s.page)
  const setPage = useWorkspace((s) => s.setPage)
  const agents = useWorkspace((s) => s.agents)
  const selectedAgent = useWorkspace((s) => s.selectedAgent)
  const missions = useWorkspace((s) => s.missions)
  const events = useWorkspace((s) => s.events)
  const paused = useWorkspace((s) => s.paused)
  const [missionModal, setMissionModal] = useState(false)
  const [command, setCommand] = useState(false)
  const [query, setQuery] = useState('')
  const [mobileNav, setMobileNav] = useState(false)
  const [help, setHelp] = useState(false)
  useEffect(() => { void readAudit().then((saved) => { useWorkspace.getState().hydrateEvents(saved); useControl.getState().hydrate(saved) }) }, [])
  useEffect(() => {
    const followLink = () => {
      if (window.location.hash === '#replay') setPage('replay')
      else if (window.location.hash === '#fulfilment') setPage('fulfilment')
      else if (window.location.hash === '#emergent') setPage('emergent')
    }
    window.addEventListener('hashchange', followLink)
    return () => window.removeEventListener('hashchange', followLink)
  }, [setPage])
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setCommand((value) => !value) }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])
  const navigate = (next: Page) => {
    if (next === 'replay' || next === 'fulfilment' || next === 'emergent') window.history.replaceState(null, '', '#' + next)
    else if (['#replay', '#fulfilment', '#emergent'].includes(window.location.hash)) window.history.replaceState(null, '', window.location.pathname + window.location.search)
    setPage(next); setMobileNav(false)
  }
  const activeMissions = missions.filter((m) => m.status === 'running').length
  const renderPage = () => {
    if (page === 'fulfilment') return <FulfilmentExperiment />
    if (page === 'emergent') return <CollectiveLab />
    if (page === 'replay') return <FulfilmentReplay />
    if (page === 'overview') return <ControlRoom onNewMission={() => setMissionModal(true)} />
    if (page === 'agents') return <AgentsPage />
    if (page === 'missions') return <MissionsPage onNewMission={() => setMissionModal(true)} />
    if (page === 'inspector') return <div className="page-stack"><SecurityInvestigation /><InspectorPage /></div>
    if (page === 'messages') return <><CommunicationsStudio /><details className="legacy-policy-panel"><summary>Legacy communication policy tester</summary><MessagesPage /></details></>
    if (page === 'diagnostics') return <Diagnostics />
    if (page === 'governance') return <GovernancePage />
    if (page === 'budget') return <BudgetPage />
    if (page === 'lab') return <ScenarioLab />
    if (page === 'analytics') return <AnalyticsPage />
    return <SettingsPage />
  }
  return <div className={`app-shell app-v2 page-${page}`}>
    {mobileNav && <button className="nav-backdrop" aria-label="Close navigation" onClick={() => setMobileNav(false)} />}
    <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
      <a className="brand" href="#" onClick={(e) => { e.preventDefault(); navigate('overview') }} aria-label="Agent Inspector home"><span className="brand-icon"><Shield size={23} strokeWidth={1.6} /><span /></span><span>AGENT<span className="brand-light"> INSPECTOR</span><small>INTELLIGENCE. UNDER CONTROL.</small></span></a>
      <button className="workspace-selector" onClick={() => navigate('settings')}><span className="workspace-avatar"><Command size={17} /></span><span><strong>Security workspace</strong><small>Local environment</small></span><ChevronDown size={14} /></button>
      <nav aria-label="Main navigation">{['OPERATIONS', 'WORKSPACE'].map((group) => <div className="nav-group" key={group}><span className="nav-group-label">{group}</span>{navigation.filter((item) => item.group === group).map(({ page: item, label, icon: Icon }) => <button key={item} className={`nav-item ${page === item ? 'nav-active' : ''}`} onClick={() => navigate(item)} aria-label={label} title={label} aria-current={page === item ? 'page' : undefined}><Icon size={18} strokeWidth={1.6} /><span>{label}</span>{item === 'agents' ? <span className="nav-count">{agents.length}</span> : item === 'missions' && activeMissions ? <span className="nav-count active-count">{activeMissions}</span> : item === 'diagnostics' ? <span className="nav-new">HYBRID</span> : null}</button>)}</div>)}</nav>
      <div className="sidebar-bottom"><div className="workspace-protection"><span className="protection-icon"><ShieldCheck size={18} /></span><div><strong>Protected by Inspector</strong><span>Application guardrails active</span></div><i className="live-dot" /></div><button className="nav-item" onClick={() => setHelp(true)}><CircleHelp size={18} /><span>Help & documentation</span><BookOpen size={14} /></button><div className="sidebar-version"><span><i className="live-dot" />LOCAL WORKSPACE</span><span>v2.0.0</span></div></div>
    </aside>
    <div className="workspace-main"><header className="topbar"><div className="breadcrumbs"><button className="mobile-menu icon-button" onClick={() => setMobileNav(!mobileNav)} aria-label="Open navigation"><Menu size={20} /></button><ShieldCheck size={15} />{page === 'overview' || page === 'fulfilment' || page === 'replay' ? <strong className="control-brand">AGENT INSPECTOR</strong> : <span>Security workspace</span>}<ChevronRight size={13} /><strong>{navigation.find((n) => n.page === page)?.label}</strong></div><div className="topbar-actions"><button className="global-search" onClick={() => setCommand(true)}><Search size={15} /><span>Search workspace…</span><kbd>Ctrl K</kbd></button><span className="topbar-divider" /><button className="notification-button icon-button" onClick={() => navigate('inspector')} aria-label="View notifications and audit trail"><Bell size={18} />{events.some((e) => e.severity === 'error' || e.severity === 'warning') && <i />}</button><button className="operator-avatar" onClick={() => navigate('settings')} aria-label="Operator account">OP</button></div></header>
      <main className="main-content"><div className="page-heading"><div><div className="page-eyebrow"><span>WORKSPACE</span><span>/</span><span>{page === 'overview' ? 'COMMAND CENTRE' : navigation.find((n) => n.page === page)?.label.toUpperCase()}</span></div><div className="title-row"><h1>{pageInfo[page].title}</h1>{page === 'overview' && <Badge color={paused ? 'amber' : 'green'}><i className="live-dot" />{paused ? 'Dispatch paused' : activeMissions ? 'Mission running' : 'Ready for operations'}</Badge>}</div><p>{pageInfo[page].description}</p></div><div className="heading-actions">{page === 'overview' && <button className="button primary" onClick={() => navigate('replay')}><BookOpen size={16} />Guided demo</button>}{page === 'overview' && <button className="button secondary" onClick={() => navigate('diagnostics')}><Gauge size={16} />AI Diagnostics</button>}{['overview', 'missions', 'agents'].includes(page) && <button className="button primary" onClick={() => setMissionModal(true)}><Plus size={16} />New mission</button>}</div></div>
        {!firebaseConfigured && page === 'overview' && <div className="setup-banner"><span><FlaskConical size={15} /><strong>Your workspace is in local mode.</strong> Explore with a training mission, or connect Firebase for live AI.</span><button onClick={() => navigate('diagnostics')}>Connect Firebase <ChevronRight size={14} /></button></div>}
        {paused && <div className="callout pause-banner"><Activity size={18} /><p>Dispatch is paused. Queued tasks will wait; requests already sent may finish.</p><button className="text-button" onClick={() => { const active = useControl.getState().missions.find((m) => m.status === 'paused'); if (active) pauseCollaboration(active.id, false); else useWorkspace.getState().setPaused(false) }}>Resume dispatch</button></div>}
        <Suspense fallback={<div className="panel panel-body muted" role="status">Loading workspace…</div>}><AnimatePresence mode="wait"><motion.div key={page} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>{renderPage()}</motion.div></AnimatePresence></Suspense>
        <footer className="workspace-footer"><span><ShieldCheck size={13} />Built for visibility. Designed for control.</span><span>Evidence stays in this browser until you launch a cloud request.</span></footer>
      </main>
    </div>
    <Suspense fallback={null}>{missionModal && <MissionModal onClose={() => setMissionModal(false)} />}{selectedAgent && <AgentDetails />}</Suspense>
    {command && <Modal title="Search workspace" onClose={() => { setCommand(false); setQuery('') }}><div className="modal-body"><div className="search-input command-input"><Search size={18} /><input aria-label="Search pages and agents" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search pages or agents…" autoFocus /></div><div className="command-results">{navigation.filter((n) => n.label.toLowerCase().includes(query.toLowerCase())).map((n) => <button key={n.page} onClick={() => { navigate(n.page); setCommand(false); setQuery('') }}><n.icon size={17} />{n.label}<ChevronRight size={14} /></button>)}{query && agents.filter((a) => a.name.toLowerCase().includes(query.toLowerCase())).map((a) => <button key={a.id} onClick={() => { useWorkspace.getState().selectAgent(a.id); setCommand(false); setQuery('') }}><Network size={17} />{a.name}<Badge>Agent</Badge></button>)}</div></div></Modal>}
    {help && <Modal title="Welcome to Agent Inspector" onClose={() => setHelp(false)}><div className="modal-body form-stack"><p>A local-first command centre for defensive evidence review. Start with a training mission to see ten agents collaborate through the Inspector.</p><p className="muted">The simulation uses fixed synthetic findings and makes no AI requests. Live agent missions use cloud inference. Hybrid Diagnostics supports single-turn local-first, local-only, and cloud-only tests.</p><button className="button primary" onClick={() => { navigate('diagnostics'); setHelp(false) }}><FlaskConical size={16} />Open setup & diagnostics</button><a className="documentation-link" href="https://firebase.google.com/docs/ai-logic" target="_blank" rel="noreferrer">Firebase AI Logic documentation</a><button className="button secondary" onClick={() => setHelp(false)}><X size={15} />Close</button></div></Modal>}
    <Toaster theme="dark" position="bottom-right" richColors closeButton />
  </div>
}
export default App
