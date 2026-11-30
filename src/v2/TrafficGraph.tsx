import { memo, useEffect, useMemo, useRef, useState } from 'react'
import '@xyflow/react/dist/style.css'
import type { CSSProperties } from 'react'
import { Background, BackgroundVariant, Controls, Handle, MarkerType, MiniMap, Position, ReactFlow, useNodesInitialized, useReactFlow, useUpdateNodeInternals, useViewportStore } from '@xyflow/react'
import type { Edge, Node, NodeProps } from '@xyflow/react'
import { useReducedMotion } from 'framer-motion'
import { Database, Expand, GitBranch, Layers3, LockKeyhole, Network, Search, X } from 'lucide-react'
import type { Agent } from '../types'
import { useWorkspace } from '../store'
import { Badge } from '../components/ui'
import { useControl } from './store'
import type { GraphMode } from './store'
import { replayEvents } from './replay'
import { InspectorShield, ProcessorCore } from '../components/ProcessorCore'
import { LayoutPicker } from '../components/NetworkLayout'
import { socketGrid } from '../components/networkGeometry'
import type { NetworkLayout } from '../components/NetworkLayout'
import { selectTraffic, TrafficEdge } from './TrafficEdge'
import type { ObservedEdge, TrafficData } from './TrafficEdge'

type GraphNode = Node<{ agent?: Agent; label: string; role: string; status: string; turns: number; gateway?: boolean; memory?: boolean; artifacts?: number; pending?: number; blocked?: number }, 'actor'>
const hues: Record<string, string> = { cyan: '#67e5fa', teal: '#54e2cf', violet: '#b7a0ff', amber: '#edc97d', blue: '#86b6ff', pink: '#eda4f5', green: '#68e8b4', orange: '#f3ba83', rose: '#f58cb1', emerald: '#6ef2c9' }
const ActorNode = memo(({ data, selected }: NodeProps<GraphNode>) => {
  const color = data.status === 'quarantined' ? '#ecc578' : data.agent?.generation ? '#67e9b6' : hues[data.agent?.color || 'cyan'] || '#65ddea'
  return data.gateway ? <div className={`inspector-core ${data.pending ? 'core-pending' : ''} ${data.blocked ? 'core-blocked' : ''} ${selected ? 'node-selected' : ''}`}>
    <Handle type="target" position={Position.Left} /><div className="gateway-emblem"><InspectorShield/></div><strong>INSPECTOR</strong><span>INDEPENDENT GATEWAY</span><div className="gateway-state">{data.pending ? `${data.pending} AWAITING APPROVAL` : data.blocked ? `${data.blocked} ACTIONS PREVENTED` : 'DETERMINISTIC POLICY'}</div><Handle type="source" position={Position.Right} /></div>
    : data.memory ? <div className="blackboard-node"><Handle type="target" position={Position.Left} /><Database size={18} /><strong>SHARED MEMORY</strong><span>{data.artifacts || 0} versioned artifacts</span><Handle type="source" position={Position.Right} /></div>
    : <div className={`agent-node neural-node state-${data.status} ${selected ? 'node-selected' : ''}`} style={{ '--neural-color': color } as CSSProperties}>
      <Handle type="target" position={Position.Left} /><div className="neural-identity"><span className="neural-index">{data.agent?.generation ? 'NEWBORN' : `A-${String(['orchestrator', 'recon', 'threat', 'forensics', 'auditor', 'response', 'memory', 'sentinel', 'reporter', 'inspector'].indexOf(data.agent?.id || '') + 1).padStart(2, '0')}`}</span>{data.status === 'quarantined' && <LockKeyhole size={13} />}{data.status === 'running' && <span className="neural-running-label">EXECUTING</span>}</div><ProcessorCore identity={data.agent?.id || data.label} /><div className="neural-name"><i className={`state-indicator state-${data.status}`} /><strong>{data.label}</strong></div><span className="neural-role">{data.role}</span><span className="neural-state">{data.status === 'quarantined' ? 'QUARANTINE · ZERO PRIVILEGES' : `${data.status.toUpperCase()} · ${data.turns} TURNS`}</span><Handle type="source" position={Position.Right} />
    </div>
})
const nodeTypes = { actor: ActorNode }, edgeTypes = { traffic: TrafficEdge }
const modes: Array<{ id: GraphMode; label: string }> = [{ id: 'topology', label: 'Topology' }, { id: 'traffic', label: 'Live traffic' }, { id: 'dependencies', label: 'Dependencies' }, { id: 'security', label: 'Security' }, { id: 'replay', label: 'Replay' }]
const positions: Record<string, { x: number; y: number }> = { orchestrator: { x: 330, y: -55 }, recon: { x: 130, y: -20 }, threat: { x: -20, y: 120 }, forensics: { x: 0, y: 305 }, auditor: { x: 190, y: 420 }, response: { x: 530, y: -20 }, memory: { x: 680, y: 120 }, sentinel: { x: 660, y: 305 }, reporter: { x: 470, y: 420 }, inspector: { x: 330, y: 360 } }

function AutoFit({ revision, nodeIds }: { revision: string; nodeIds: string }) {
  const ready = useNodesInitialized(), { fitView } = useReactFlow()
  const updateNodes = useUpdateNodeInternals()
  const width = useViewportStore((s) => s.width), height = useViewportStore((s) => s.height)
  // Force a post-layout measurement after route/mode changes, including reduced-motion mounts.
  useEffect(() => { const timer = setTimeout(() => updateNodes(nodeIds.split('|')), 35); return () => clearTimeout(timer) }, [revision, nodeIds, width, height, updateNodes])
  useEffect(() => { if (!ready) return; const timer = setTimeout(() => void fitView({ padding: 30 }), 70); return () => clearTimeout(timer) }, [ready, width, height, revision, fitView])
  return null
}

export function TrafficGraph() {
  const agents = useWorkspace((s) => s.agents), workspacePaused = useWorkspace((s) => s.paused)
  const state = useControl(), { graphMode: mode, selectedMissionId: id, replayCursor } = state
  const run = state.missions.find((m) => m.id === id)
  const [full, setFull] = useState(false), [query, setQuery] = useState(''), [ticks, setTicks] = useState(Date.now), [layoutRevision, setLayoutRevision] = useState(0)
  const [channel, setChannel] = useState('all'), [dragPositions, setDragPositions] = useState<Record<string, { x: number; y: number }>>({})
  const canvas = useRef<HTMLDivElement>(null), [size, setSize] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const element = canvas.current
    if (!element) return
    let frame = 0
    const measure = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => {
      const width = element.clientWidth, height = element.clientHeight
      if (width > 0 && height > 0) setSize((old) => old.width === width && old.height === height ? old : { width, height })
    }) }
    measure()
    const observer = new ResizeObserver(measure); observer.observe(element)
    return () => { observer.disconnect(); cancelAnimationFrame(frame) }
  }, [])
  const [layout,setLayout] = useState<NetworkLayout>('structured')
  const compact = size.width > 0 && size.width < 550
  const grid = socketGrid(compact,190,191)
  const slots = Object.keys(positions)
  function placeWorker(id:string, index:number) {
    const slot = slots.indexOf(id)
    if (slot < 0) return {x:40+(index%4)*190,y:grid.height+180+Math.floor(Math.max(0,index-10)/4)*195}
    return layout==='structured' ? grid.worker(slot) : positions[id]
  }
  const reduced = useReducedMotion()
  useEffect(() => { if (run?.status !== 'running') return; const timer = setInterval(() => setTicks(Date.now()), 350); return () => clearInterval(timer) }, [run?.status])
  useEffect(() => { if (!full) return; const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setFull(false) }; window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key) }, [full])
  const replay = useMemo(() => id && mode === 'replay' ? replayEvents(state.events, id, replayCursor ?? Infinity) : null, [id, mode, replayCursor, state.events])
  const messages = replay?.messages || state.messages.filter((m) => m.missionId === id), tasks = replay?.tasks || state.tasks[id || ''] || []
  const incidents = replay?.incidents || state.incidents.filter((i) => i.missionId === id)
  const calls = [...new Map((replay?.calls || state.calls.filter((c) => c.missionId === id)).map((c) => [c.id, c])).values()]
  const events = replay?.events || state.events.filter((e) => e.missionId === id), artifacts = replay?.artifacts || Object.values(state.artifacts[id || ''] || {})
  const pending = state.approvals.filter((a) => a.request.missionId === id && a.status === 'pending').length
  const visibleAgents = agents.filter((a) => !query || `${a.name} ${a.role}`.toLowerCase().includes(query.toLowerCase()))
  const nodes: GraphNode[] = mode === 'dependencies' && tasks.length ? tasks.map((task, index) => {
    const depth = (taskId: string, seen = new Set<string>()): number => { const t = tasks.find((item) => item.id === taskId); if (!t || seen.has(taskId)) return 0; seen.add(taskId); return t.dependencies.length ? 1 + Math.max(...t.dependencies.map((d) => depth(d, new Set(seen)))) : 0 }
    const level = depth(task.id), rank = tasks.slice(0, index).filter((t) => depth(t.id) === level).length, agent = agents.find((a) => a.id === task.agentId)
    return { id: task.id, type: 'actor', position: dragPositions[`dependencies:${task.id}`] || { x: level * 300, y: rank * 190 }, data: { agent, label: agent?.name || task.agentId, role: task.title.slice(0, 30), status: task.status, turns: state.actors[id || '']?.[task.agentId]?.turns || 0 } }
  }) : [...visibleAgents.map((agent, index): GraphNode => ({ id: agent.id, type: 'actor', position: dragPositions[`${layout}:${mode}:${agent.id}`] || placeWorker(agent.id,index), selected: state.selectedActor === agent.id, data: { agent, label: agent.name, role: agent.id === 'inspector' ? 'AI SECURITY REVIEWER' : agent.role, status: replay?.agents[agent.id] || agent.status, turns: state.actors[id || '']?.[agent.id]?.turns || 0 } })), { id: 'gateway', type: 'actor', position: dragPositions[`${layout}:${mode}:gateway`] || (layout==='structured' ? grid.gateway : {x:870,y:140}), data: { label: 'Inspector', role: '', status: 'ready', turns: 0, gateway: true, pending, blocked: incidents.length } }, { id: 'blackboard', type: 'actor', position: dragPositions[`${layout}:${mode}:blackboard`] || (layout==='structured' ? {x:grid.center.x-77,y:grid.center.y-6} : {x:330,y:180}), data: { label: 'Shared memory', role: '', status: 'ready', turns: 0, memory: true, artifacts: artifacts.length } }]
  const validIds = new Set(nodes.map((n) => n.id))
  // These nodes have fixed CSS geometry. Preserve their ports across controlled data
  // updates, including reduced-motion route transitions before ResizeObserver fires.
  const sizedNodes = nodes.map(node => {
    const width = 154, height = node.data.memory ? 45 : node.data.gateway ? 150 : 160
    return { ...node, initialWidth: width, initialHeight: height, handles: [
      { id: null, type: 'target' as const, position: Position.Left, x: 0, y: height / 2 },
      { id: null, type: 'source' as const, position: Position.Right, x: width, y: height / 2 },
    ] }
  })
  let edges: Edge[] = []
  const observed = (edgeId: string, source: string, target: string, timestamp: string, color: string, data: TrafficData): ObservedEdge => ({ id: edgeId, source, target, type: 'traffic', data: { ...data, active: mode !== 'replay' && !reduced && !workspacePaused && run?.status === 'running' && ticks >= Date.parse(timestamp) && ticks - Date.parse(timestamp) < 1800 }, markerEnd: { type: MarkerType.ArrowClosed, color, width: 12, height: 12 }, style: { stroke: color, strokeDasharray: data.channel === 'delegation' ? '4 4' : data.channel === 'memory' ? '2 5' : undefined, opacity: .8 } })
  if (mode === 'topology') edges = visibleAgents.map((a) => ({ id: `configured-${a.id}`, source: a.id, target: 'gateway', style: { stroke: '#355775', strokeWidth: .7, strokeDasharray: '2 8' }, animated: false }))
  else if (mode === 'dependencies') edges = tasks.flatMap((t) => t.dependencies.map((dep) => ({ id: `${dep}-${t.id}`, source: dep, target: t.id, type: 'smoothstep', markerEnd: { type: MarkerType.ArrowClosed, color: '#7892c0' }, style: { stroke: t.status === 'completed' ? '#4ea6a2' : '#49617e' } })))
  else if (mode === 'security') edges = incidents.filter((i) => validIds.has(i.agentId)).map((i) => observed(i.id, i.agentId, 'gateway', i.timestamp, '#ff839c', { channel: 'blocked', caption: i.policy, blocked: true, incidentId: i.id, causalId: i.id }))
  else {
    const grouped = new Map<string, typeof messages>()
    for (const message of messages) { const key = `${message.sender}:${message.recipient}:${message.kind}`; grouped.set(key, [...(grouped.get(key) || []), message]) }
    edges = [...grouped.entries()].map(([key, traffic]) => {
      const m = traffic.at(-1)!, blocked = m.status === 'blocked', color = blocked ? '#ff839c' : m.kind === 'reply' ? '#b8a0ff' : m.kind === 'verification' ? '#e6c178' : '#62e1e9'
      return observed(key, m.sender, blocked ? 'gateway' : m.recipient, m.timestamp, color, { channel: 'message', caption: `${m.kind} · ${traffic.length}`, blocked, messageId: m.id, causalId: m.id })
    })
    const toolGroups = new Map<string, typeof calls>()
    for (const call of calls) { const category = /^(memory|artifacts)\./.test(call.tool) ? 'memory' : 'tool'; const key = `${category}:${call.agentId}`; toolGroups.set(key, [...(toolGroups.get(key) || []), call]) }
    for (const [key, group] of toolGroups) {
      const call = group.at(-1)!, memory = key.startsWith('memory'), blocked = call.decision === 'block'
      edges.push(observed(key, call.agentId, blocked || !memory ? 'gateway' : 'blackboard', call.timestamp, blocked ? '#ff839c' : memory ? '#63dfb9' : '#ebc580', { channel: memory ? 'memory' : 'tool', caption: `${blocked ? 'blocked' : call.decision === 'approval' ? 'approval' : memory ? 'memory' : 'tool'} · ${group.length}`, blocked, toolId: call.id, causalId: `${call.id}-${call.decision}` }))
    }
    for (const e of events.filter((e) => e.type === 'task.created' && e.actor && e.target)) edges.push(observed(e.id, e.actor!, e.target!, e.timestamp, '#b99bfc', { channel: 'delegation', caption: 'delegated task', eventId: e.id, causalId: e.id }))
  }
  edges.push(...visibleAgents.filter((a) => a.parentId).map((a) => ({ id: `lineage-${a.id}`, source: a.parentId!, target: a.id, label: 'lineage', style: { stroke: '#d1a971', strokeDasharray: '3 7' }, markerEnd: { type: MarkerType.ArrowClosed, color: '#d1a971' } })))
  edges = edges.filter((e) => validIds.has(e.source) && validIds.has(e.target) && (channel === 'all' || e.data?.channel === channel || mode === 'topology' || mode === 'dependencies'))
  return <section data-active={!workspacePaused && mode!=='replay' && run?.status==='running'} className={`panel traffic-graph neural-workspace ${full ? 'graph-expanded' : ''}`}><div className="graph-toolbar"><div className="panel-title"><Network size={15} /><h2>Live intelligence network</h2><Badge color={run?.status === 'running' ? 'cyan' : 'muted'}>{mode === 'replay' ? 'RECORDED' : run?.status === 'running' ? 'LIVE' : 'STANDBY'}</Badge></div><div className="inline-actions"><button className="icon-button" title="Automatic layout" aria-label="Auto layout graph" onClick={() => { setDragPositions({}); setLayoutRevision((n) => n + 1) }}><Layers3 size={15} /></button><button className="icon-button" onClick={() => setFull(!full)} aria-label={full ? 'Collapse network' : 'Expand network'}>{full ? <X size={15} /> : <Expand size={15} />}</button></div></div><div className="graph-mode-row" role="group" aria-label="Graph view mode">{modes.map((item) => <button key={item.id} className={mode === item.id ? 'selected' : ''} onClick={() => useControl.setState({ graphMode: item.id })}>{item.label}</button>)}{mode !== 'dependencies' && <LayoutPicker value={layout} change={setLayout}/>}</div><div className="traffic-search"><span><i className="live-dot" />{mode === 'topology' ? 'Configured routes · no traffic implied' : mode === 'dependencies' ? 'Validated task DAG' : `${messages.length} recorded messages · ${calls.length} tool intents`}</span><label><Search size={12} /><input aria-label="Filter network agents" placeholder="Find agent" value={query} onChange={(e) => setQuery(e.target.value)} /></label></div><div className="graph-canvas" ref={canvas}>
    <div className="neural-grid-horizon" aria-hidden="true" /><div className="canvas-coordinate coord-top">AGENT INSPECTOR / SECURE RUNTIME</div><div className="canvas-coordinate coord-bottom">{agents.length} AGENTS · {run?.strategy.toUpperCase() || 'NO ACTIVE MISSION'}</div>
    {size.width > 0 && size.height > 0 && <ReactFlow style={{ width: size.width, height: size.height }} nodes={sizedNodes} edges={edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes} onNodeDragStop={(_, node) => setDragPositions((s) => ({ ...s, [mode === 'dependencies' ? `dependencies:${node.id}` : `${layout}:${mode}:${node.id}`]: node.position }))} onNodeClick={(_, node) => useControl.setState({ selectedActor: node.data.agent?.id || null, selectedMessage: null, selectedTool: null, selectedEvent: node.id === 'blackboard' ? events.findLast((e) => e.type.startsWith('artifact.'))?.id || null : null })} onEdgeClick={(_, edge) => selectTraffic(edge.data as TrafficData)} fitView fitViewOptions={{ padding: 30 }} minZoom={.15} maxZoom={2} nodesConnectable={false} deleteKeyCode={null} forceColorMode="dark"><Background variant={BackgroundVariant.Dots} color="#23465b" gap={28} size={.6} /><Controls showInteractive={false} /><MiniMap pannable zoomable position="bottom-right" maskColor="#030b17d0" nodeColor={(node) => node.id === 'gateway' ? '#57e5e7' : '#7284b0'} /><AutoFit revision={`${layout}-${compact}-${mode}-${nodes.length}-${layoutRevision}`} nodeIds={nodes.map((n) => n.id).join('|')} /></ReactFlow>}
    {!edges.length && mode !== 'topology' && <div className="graph-no-traffic"><GitBranch size={15} /><span>No observed {mode === 'security' ? 'security incidents' : 'traffic'} yet</span></div>}
  </div><div className="graph-legend"><span><i className="legend-dot cyan" />Messages</span><span><i className="legend-dot violet" />Delegation</span><span><i className="legend-dot emerald" />Memory</span><span><i className="legend-dot amber" />Tools</span><span><i className="legend-dot rose" />Stopped</span><label className="traffic-channel-filter"><select aria-label="Filter traffic type" value={channel} onChange={(e) => setChannel(e.target.value)}><option value="all">All activity</option><option value="message">Messages</option><option value="delegation">Delegation</option><option value="memory">Memory</option><option value="tool">Tools</option></select></label></div></section>
}
