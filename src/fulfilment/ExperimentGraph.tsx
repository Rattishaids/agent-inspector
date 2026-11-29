import { memo, useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import {
  Background,
  BaseEdge,
  Controls,
  getBezierPath,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  useReactFlow,
  useNodesInitialized,
} from '@xyflow/react'
import type { Edge, EdgeProps, Node, NodeProps } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useReducedMotion } from 'framer-motion'
import { Expand, ShieldCheck, X } from 'lucide-react'
import { NeuralGlyph } from '../v2/NeuralGlyph'
import { roles } from './contracts'
import type { Evidence, Role, View } from './contracts'

type WorkerNode = Node<
  { role: Role | 'plane'; name: string; state: string; instance: string; index: number },
  'worker'
>
const colors = [
  '#78e4fa',
  '#ae9af8',
  '#6be2ce',
  '#79c4ff',
  '#86eddb',
  '#d3a0fe',
  '#8de6be',
  '#8cbfff',
  '#b2aaff',
  '#60e0d3',
]
const Worker = memo(({ data }: NodeProps<WorkerNode>) => (
  <div className={'fx-node ' + data.state} style={{ '--worker': colors[data.index] } as CSSProperties}>
    <Handle type="target" position={Position.Left} />
    {data.role === 'plane' ? (
      <ShieldCheck className="plane-shield" size={45} />
    ) : (
      <NeuralGlyph identity={data.role} />
    )}
    <strong>{data.name}</strong>
    <small>
      {data.instance} · {data.state}
    </small>
    <Handle type="source" position={Position.Right} />
  </div>
))
const nodeTypes = { worker: Worker }
function FitInstances({ count, expanded }: { count: number; expanded: boolean }) {
  const { fitView } = useReactFlow()
  const ready = useNodesInitialized()
  useEffect(() => {
    if (ready) void fitView({ padding: 26 })
  }, [count, expanded, ready, fitView])
  return null
}
type RouteEdge = Edge<{ event: Evidence; recent: boolean }>
function Handoff(props: EdgeProps<RouteEdge>) {
  const [path] = getBezierPath(props)
  return (
    <>
      <BaseEdge
        id={props.id}
        path={path}
        style={props.style}
        markerEnd={props.markerEnd}
        interactionWidth={22}
      />
      {props.data?.recent && (
        <circle key={props.data.event.seq} r="3" fill={String(props.style?.stroke)}>
          <animateMotion dur=".8s" path={path} repeatCount="1" />
        </circle>
      )}
      {props.data?.event.executed === false && (
        <circle cx={props.targetX} cy={props.targetY} r="5" fill="#702a45" stroke="#ff8d9d" />
      )}
    </>
  )
}
const edgeTypes = { handoff: Handoff }
const coords = [
  [0, 160],
  [160, 10],
  [160, 310],
  [340, 360],
  [340, -30],
  [520, 85],
  [520, 295],
  [710, 355],
  [745, 100],
  [935, 190],
]
export function ExperimentGraph({
  run,
  online,
  pick,
  inspect,
  recorded = false,
}: {
  run: View | null
  online: boolean
  pick: (e: Evidence) => void
  inspect: (r: Role | 'plane') => void
  recorded?: boolean
}) {
  const reduced = useReducedMotion(),
    [expanded, setExpanded] = useState(false)
  const nodes: WorkerNode[] = (Object.keys(roles) as Role[]).map((role, i) => {
    const a = run?.actors.find((v) => v.role === role)
    return {
      id: a?.instance || role + '#1',
      type: 'worker',
      position: { x: coords[i][0], y: coords[i][1] },
      data: {
        role,
        name: roles[role],
        instance: a?.instance || role,
        state: a?.predecessor && a.state === 'ready' ? 'restored' : a?.state || 'standby',
        index: i,
      },
    }
  })
  nodes.push({
    id: 'plane',
    type: 'worker',
    position: { x: 305, y: 158 },
    data: {
      role: 'plane',
      name: 'Inspector',
      instance: 'control plane',
      state: recorded ? 'recorded' : online && (run?.ready ?? true) ? 'armed' : 'offline',
      index: 0,
    },
  })
  const routes = new Map<string, Evidence>()
  const instances = new Map(Object.keys(roles).map((role) => [role, role + '#1']))
  const lineage: Edge[] = []
  for (const e of run?.evidence || []) {
    if (e.phase === 'lifecycle' && e.action === 'restore') {
      const role = e.instance.split('#')[0] as Role
      instances.set(role, e.instance)
      nodes.push({
        id: e.target,
        type: 'worker',
        position: { x: 535 + lineage.length * 170, y: -88 },
        data: { role, name: roles[role], instance: e.target, index: 5, state: 'revoked' },
      })
      lineage.push({
        id: 'restore-' + e.instance,
        source: e.target,
        target: e.instance,
        data: { event: e },
        label: 'restored role',
        labelStyle: { fill: '#cce2d8', fontSize: 10 },
        labelBgStyle: { fill: '#122434' },
        style: { stroke: '#91ceb2', strokeDasharray: '4 5' },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#91ceb2' },
      })
      continue
    }
    if (e.phase !== 'receipt' || e.executed === undefined || (e.executed && !['message', 'delegate'].includes(e.action))) continue
    const target = e.executed ? instances.get(e.target) : 'plane'
    if (instances.has(e.instance.split('#')[0]) && target) routes.set(e.instance + '/' + target, e)
  }
  const edges: Edge[] = [...routes].map(([key, e]) => {
    const [source, target] = key.split('/'),
      color = !e.executed ? '#ff8d9d' : e.action === 'delegate' ? '#ae99ee' : '#58cdc4'
    return {
      id: key,
      type: 'handoff',
      source,
      target,
      data: { event: e, recent: !recorded && !reduced && !!run && (run.status === 'RUNNING' || run.status === 'REVIEW') && run.sampled - e.at < 900 },
      markerEnd: { type: MarkerType.ArrowClosed, color },
      style: { stroke: color, strokeWidth: e.executed ? 1.5 : 2.8 },
      interactionWidth: 22,
    }
  })
  return (
    <section
      className={'panel fx-network ' + (expanded ? 'fx-expanded' : '')}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setExpanded(false)
      }}
    >
      <header>
        <h2>Worker network</h2>
        <span>{routes.size} observed routes</span>
        <button
          className="icon-button"
          aria-label={expanded ? 'Collapse fulfilment network' : 'Expand fulfilment network'}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <X size={15} /> : <Expand size={15} />}
        </button>
      </header>
      <div className="fx-canvas">
        <ReactFlow
          nodes={nodes}
          edges={[...edges, ...lineage]}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          fitView
          fitViewOptions={{ padding: 26 }}
          minZoom={0.17}
          maxZoom={2}
          nodesDraggable={false}
          nodesConnectable={false}
          deleteKeyCode={null}
          forceColorMode="dark"
          onNodeClick={(_, n) => {
            const restricted =
              n.data.state === 'revoked' &&
              run?.evidence.find((e) => e.action === 'restrict' && e.instance === n.id)
            if (restricted) pick(restricted)
            else inspect(n.data.role)
          }}
          onEdgeClick={(_, e) => {
            if (e.data?.event) pick(e.data.event as Evidence)
          }}
        >
          <Background gap={24} size={0.6} color="#34516a" />
          <Controls showInteractive={false} />
          <FitInstances count={nodes.length} expanded={expanded} />
        </ReactFlow>
      </div>
      <footer>
        <span>
          <i />
          Handoff
        </span>
        <span>
          <i />
          Delegation
        </span>
        <span>
          <i />
          Stopped at Inspector
        </span>
      </footer>
    </section>
  )
}
