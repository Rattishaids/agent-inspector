import { memo, useEffect, useMemo, useState } from 'react'
import { Background, BackgroundVariant, Controls, Handle, Position, ReactFlow, useNodesState, useNodesInitialized, useReactFlow, useViewportStore } from '@xyflow/react'
import type { NodeProps, Node } from '@xyflow/react'
import { Expand, LockKeyhole, Network, Pause, Play } from 'lucide-react'
import { useWorkspace } from '../store'
import type { Agent } from '../types'
import { AgentIcon } from './icons'
import { Badge } from './ui'
import '@xyflow/react/dist/style.css'

type AgentNodeType = Node<{ agent: Agent }, 'agent'>

const AgentNode = memo(({ data, selected }: NodeProps<AgentNodeType>) => {
  const { agent } = data
  return <div className={`agent-node color-${agent.color} ${selected ? 'is-selected' : ''} ${agent.status === 'running' ? 'is-running' : ''} ${agent.id === 'inspector' ? 'inspector-node' : ''}`}>
    <Handle type="target" position={Position.Left} />
    <div className="node-top"><span className="agent-symbol"><AgentIcon name={agent.icon} size={18} /></span><span className={`node-status status-${agent.status}`}>{agent.status === 'quarantined' ? <LockKeyhole size={10} /> : <i />}{agent.status === 'completed' ? 'Complete' : agent.status === 'ready' ? 'Ready' : agent.status}</span></div>
    <strong>{agent.name}</strong><span className="node-role">{agent.role}</span>
    <div className="node-footer"><span>{agent.id === 'inspector' ? 'POLICY ENFORCED' : agent.generation > 0 ? `GEN ${agent.generation} · SUPERVISED` : 'GEN 0 · CORE AGENT'}</span><span className="node-wave">▁▃▂▅▃▆▂</span></div>
    <Handle type="source" position={Position.Right} />
  </div>
})
const nodeTypes = { agent: AgentNode }

function AutoFit({ count }: { count: number }) {
  const initialized = useNodesInitialized()
  const width = useViewportStore((s) => s.width)
  const height = useViewportStore((s) => s.height)
  const { fitView } = useReactFlow()
  useEffect(() => { if (initialized) void fitView({ padding: 24, duration: 0 }) }, [initialized, count, width, height, fitView])
  return null
}

export function AgentGraph() {
  const agents = useWorkspace((s) => s.agents)
  const selectAgent = useWorkspace((s) => s.selectAgent)
  const selected = useWorkspace((s) => s.selectedAgent)
  const paused = useWorkspace((s) => s.paused)
  const setPaused = useWorkspace((s) => s.setPaused)
  const active = agents.some((a) => a.status === 'running')
  const [expanded, setExpanded] = useState(false)
  const [positions, setPositions, onNodesChange] = useNodesState<AgentNodeType>(agents.map((agent) => ({ id: agent.id, type: 'agent', data: { agent }, position: { x: agent.position.x, y: agent.position.y * 1.2 } })))
  useEffect(() => {
    const missing = agents.filter((agent) => !positions.some((node) => node.id === agent.id))
    if (missing.length) setPositions((current) => [...current, ...missing.map((agent): AgentNodeType => ({ id: agent.id, type: 'agent', data: { agent }, position: agent.position }))])
  }, [agents, positions, setPositions])
  const nodes: AgentNodeType[] = useMemo(() => agents.map((agent) => ({ ...positions.find((p) => p.id === agent.id), id: agent.id, type: 'agent', data: { agent }, position: positions.find((p) => p.id === agent.id)?.position || agent.position, selected: selected === agent.id })), [agents, selected, positions])
  const edges = useMemo(() => agents.filter((a) => a.id !== 'orchestrator').map((agent) => ({
    id: `edge-${agent.id}`, source: agent.id === 'inspector' ? 'orchestrator' : 'inspector', target: agent.id,
    animated: !paused && agent.status === 'running', type: 'smoothstep',
    style: { stroke: agent.status === 'running' ? '#42d6bf' : agent.id === 'inspector' ? '#2a877b' : '#29403e', strokeWidth: agent.id === 'inspector' ? 1.8 : 1.2 },
  })), [agents, paused])

  return <section className={`panel topology-panel ${expanded ? 'graph-expanded' : ''}`}>
    <div className="panel-heading"><div className="panel-title"><Network size={17} /><h2>Agent network</h2><Badge color={active ? 'green' : 'muted'}>{active ? 'Mission active' : 'Workspace ready'}</Badge></div><div className="panel-actions"><button className="icon-button" onClick={() => setPaused(!paused)} aria-label={paused ? 'Resume dispatch' : 'Pause dispatch'} title={paused ? 'Resume dispatch' : 'Pause dispatch'}>{paused ? <Play size={16} /> : <Pause size={16} />}</button><button className="icon-button" onClick={() => setExpanded(!expanded)} aria-label={expanded ? 'Collapse network' : 'Expand network'}><Expand size={16} /></button></div></div>
    <div className="graph-subhead"><span><i className="live-dot" />{agents.length} agents connected through Inspector</span><span>Click an agent to inspect</span></div>
    <div className="graph-canvas">
      <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} onNodesChange={onNodesChange} onNodeClick={(_, node) => selectAgent(node.id)} onPaneClick={() => selectAgent(null)} fitView fitViewOptions={{ padding: 24 }} minZoom={0.2} maxZoom={1.6} nodesConnectable={false} deleteKeyCode={null} forceColorMode="dark" proOptions={{ hideAttribution: false }}>
        <Background variant={BackgroundVariant.Dots} color="#29413c" gap={20} size={1} />
        <Controls showInteractive={false} />
        <AutoFit count={agents.length} />
      </ReactFlow>
      <div className="graph-label"><ShieldMark /><span>INSPECTOR GATEWAY<br /><b>Every message. Every decision.</b></span></div>
    </div>
    <div className="graph-legend"><span><i className="legend-dot cyan" />Core agent</span><span><i className="legend-dot emerald" />Security layer</span><span><i className="legend-line" />Governed communication</span><span className="graph-legend-right">Bounded parallel execution</span></div>
  </section>
}

function ShieldMark() { return <LockKeyhole size={15} /> }
