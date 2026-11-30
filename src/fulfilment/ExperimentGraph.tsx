import { memo, useEffect, useRef, useState } from 'react'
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
  useUpdateNodeInternals,
  useViewportStore,
} from '@xyflow/react'
import type { Edge, EdgeProps, Node, NodeProps } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useReducedMotion } from 'framer-motion'
import { Crosshair, Expand, X } from 'lucide-react'
import { ProcessorCore, InspectorShield } from '../components/ProcessorCore'
import { LayoutPicker } from '../components/NetworkLayout'
import { socketGrid } from '../components/networkGeometry'
import type { NetworkLayout } from '../components/NetworkLayout'
import { roles } from './contracts'
import type { Evidence, Role, View } from './contracts'
import { ArtifactDependencies } from './ArtifactDependencies'
import { IncidentInvestigation } from './Investigation'
import { TaskDependencies } from './TaskDependencies'
import { artifactReceipt, handoffs, incidents, reconstructIncident, turnTimeline } from './intelligence'

type WorkerNode = Node<
  { role: Role | 'plane'; name: string; state: string; instance: string; index: number; branches?: number; focus?: boolean; impact?: string; awaitingModel?: boolean },
  'worker'
>
const colors = [
  '#7ce9ff', '#aba0ff', '#55e4c9', '#90c3ff', '#e8be83',
  '#e0a1ff', '#8de6be', '#ff9fb8', '#8ab3fc', '#8cf6e5',
]
const Worker = memo(({ data }: NodeProps<WorkerNode>) => {
  const zoom = useViewportStore(state => state.transform[2])
  return (
  <div className={'fx-node ' + data.state + (data.role === 'plane' ? ' fx-plane-node' : '')}
    data-focused={data.focus} data-impact={data.impact} data-awaiting-model={data.awaitingModel}
    style={{ '--worker': colors[data.index], '--label-scale': Math.max(.74, Math.min(1.52, 1 / zoom)) } as CSSProperties}>
    <Handle type="target" position={Position.Left} />
    {[Position.Top,Position.Bottom,Position.Left,Position.Right].map(side => <Handle key={side+'-in'} id={'in-'+side} type="target" position={side} className="socket-port"/>)}
    {data.role === 'plane' ? (
      <InspectorShield className="plane-shield" />
    ) : (
      <ProcessorCore identity={data.role} />
    )}
    {!!data.branches && <svg className="fx-node-branches" viewBox="0 0 150 100" aria-hidden="true">
      {Array.from({length:data.branches}, (_, i) => {
        const right = i % 2 === 0, x = right ? 123 + i * 2 : 27 - i * 2, y = 22 + i * 11
        return <g key={i}><path d={`M${right ? 98 : 52},48 Q${right ? 111 : 39},${y} ${x},${y}`}/><circle cx={x} cy={y} r="2.2"/></g>
      })}
    </svg>}
    <div className="fx-worker-label"><strong>{data.name}</strong><small>{data.instance} · {data.state}</small>
      {data.awaitingModel && <small className="pc-inference-state">Awaiting response</small>}
    </div>
    <Handle type="source" position={Position.Right} />
    {[Position.Top,Position.Bottom,Position.Left,Position.Right].map(side => <Handle key={side+'-out'} id={'out-'+side} type="source" position={side} className="socket-port"/>)}
  </div>
  )
})
type MissionNode = Node<{ status: string; messages?: number; turns?: number; board?: {width:number;height:number} }, 'mission'>
const MissionCore = memo(({data}: NodeProps<MissionNode>) => <div className="fx-core" data-board={!!data.board} data-outcome={data.status} style={data.board}>
  {data.board ? <div className="socket-perimeter" aria-hidden="true"><span>Worker environment</span></div> : <svg viewBox="0 0 766 492" aria-hidden="true">
    <ellipse cx="383" cy="246" rx="378" ry="241"/>
    <ellipse cx="383" cy="246" rx="328" ry="205"/>
    <ellipse cx="383" cy="246" rx="231" ry="148"/>
    <ellipse cx="383" cy="246" rx="120" ry="92"/>
    <ellipse cx="383" cy="246" rx="112" ry="84"/>
    <path d="M383 135v24m0 175v24m-143-112h25m235 0h25"/>
  </svg>}
  <div className="fx-core-label"><Crosshair size={18}/><strong>Fulfilment mission</strong><small>{data.status.replaceAll('_',' ')}</small>
    {data.turns !== undefined && <span>{data.turns} turns · {data.messages} handoffs</span>}
  </div>
</div>)
type BranchNode = Node<{label: string; category: string; held?: boolean; event?: Evidence}, 'branch'>
const Branch = memo(({data}: NodeProps<BranchNode>) => <div className="fx-branch-node" data-held={data.held}>
  <Handle type="target" position={Position.Top}/><small>{data.category}</small><strong>{data.label}</strong>
</div>)
const nodeTypes = { worker: Worker, mission: MissionCore, branch: Branch }
function FitInstances({ ids, expanded }: { ids: string; expanded: boolean }) {
  const { fitView, viewportInitialized } = useReactFlow()
  const width = useViewportStore(state => state.width)
  const height = useViewportStore(state => state.height)
  const ready = useNodesInitialized()
  const updateNodes = useUpdateNodeInternals()
  useEffect(() => {
    const frame = requestAnimationFrame(() => updateNodes(ids.split('|')))
    return () => cancelAnimationFrame(frame)
  }, [ids, updateNodes])
  useEffect(() => {
    if (!ready || !viewportInitialized || !width || !height) return
    const frame = requestAnimationFrame(() => void fitView({ padding:'12px' }))
    return () => cancelAnimationFrame(frame)
  }, [ids, expanded, ready, viewportInitialized, width, height, fitView])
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
const roleList = Object.keys(roles) as Role[]
const graphLabels = {
  communication: 'Agent communication', tasks: 'Task dependencies', artifacts: 'Artifact dependencies',
  incident: 'Incident blast radius', recovery: 'Recovery lineage', roster: 'Worker list',
} as const
export type GraphMode = keyof typeof graphLabels

function workerPosition(index: number) {
  const angle = (index * 2 / roleList.length - .5) * Math.PI
  return {x: 383 + Math.cos(angle) * 328 - 76, y: 246 + Math.sin(angle) * 205 - 57}
}
export function ExperimentGraph({
  run,
  online,
  pick,
  inspect,
  recorded = false,
  mode: controlledMode,
  onMode,
}: {
  run: View | null
  online: boolean
  pick: (e: Evidence) => void
  inspect: (r: Role | 'plane', instance?: string) => void
  recorded?: boolean
  mode?: GraphMode
  onMode?: (mode: GraphMode) => void
}) {
  const reduced = useReducedMotion(),
    [expanded, setExpanded] = useState(false)
  const [currentMode, setCurrentMode] = useState<GraphMode>('communication')
  const [layout, setLayout] = useState<NetworkLayout>('structured')
  const mode = controlledMode ?? currentMode
  const [selected, setSelected] = useState<Role>()
  const [cluster, setCluster] = useState(false)
  const canvas = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({width:0, height:0})
  useEffect(() => {
    const element = canvas.current
    if (!element) return
    const measure = () => {
      const {clientWidth:width, clientHeight:height} = element
      if (width && height) setSize(prev => prev.width === width && prev.height === height ? prev : {width,height})
    }
    let timer: ReturnType<typeof setTimeout>
    const observer = new ResizeObserver(() => {
      clearTimeout(timer)
      timer = setTimeout(measure, 65)
    })
    observer.observe(element)
    return () => {clearTimeout(timer); observer.disconnect()}
  }, [mode])
  const turns = run ? turnTimeline(run.evidence) : []
  const deliveries = run ? handoffs(run) : []
  const restriction = run?.status === 'REVIEW' ? incidents(run).at(-1) : undefined
  const incident = restriction && run ? reconstructIncident(run, restriction) : undefined
  const heldSender = run?.communications?.findLast(item => item.disposition === 'held')?.from
  const affected = new Set(incident?.nodes.filter(n => ['direct','downstream'].includes(n.state)).map(n =>
    n.kind === 'artifact' ? run?.records.find(r => r.ref === n.label)?.author : n.evidence?.instance))
  const heldRefs = new Set(incident?.affected.map(r => r.ref))
  const tracedHandoffs = new Set(incident?.nodes.filter(n => n.kind === 'message').map(n => n.evidence?.op))
  const compact = size.width > 0 && size.width < 550
  const panoramic = !compact && size.height > 0 && size.width / size.height >= 2.9
  const grid = socketGrid(compact, 185, 142, panoramic)
  const board = layout === 'structured' ? {width:grid.width,height:grid.height} : undefined
  const workers: WorkerNode[] = roleList.map((role, i) => {
    const a = run?.actors.find((v) => v.role === role)
    const instance = a?.instance ?? role + '#1'
    const lastOperation = a?.state==='working' && run?.options.mode==='firebase'
      ? run.evidence.findLast(event => event.instance===instance && event.phase==='receipt')
      : undefined
    const branches = run?.records.filter(r => r.author === instance).length ?? 0
    return {
      id: instance,
      type: 'worker',
      position: board ? grid.worker(i) : workerPosition(i),
      initialWidth:152, initialHeight:115,
      ariaLabel: roles[role] + ', ' + (a?.state ?? 'standby'),
      data: {
        role,
        name: roles[role],
        instance: a?.instance || role,
        state: a?.predecessor && a.state === 'ready' ? 'restored' : a?.state || 'standby',
        index: i,
        awaitingModel: lastOperation?.action==='dispatch' && lastOperation.executed===true,
        branches: Math.min(5, branches),
        focus: selected === role,
        impact: a?.state === 'restricted' ? 'restricted' : affected.has(instance) || heldSender === instance ? 'affected'
          : incident && a?.state === 'working' ? 'continues' : undefined,
      },
    }
  })
  const nodes: (WorkerNode | MissionNode | BranchNode)[] = [{
    id:'mission-core', type:'mission', position:{x:0,y:0}, data:{board,status:run?.status ?? 'STANDBY', turns:run?.turns, messages:run?.messages},
    selectable:false, focusable:false, initialWidth:board?.width ?? 766, initialHeight:board?.height ?? 492, style:{pointerEvents:'none'}, zIndex:0,
  }, ...workers, {
    id: 'plane',
    type: 'worker',
    position: board ? grid.gateway : { x: 807, y: 186 },
    initialWidth:152, initialHeight:115,
    data: {
      role: 'plane',
      name: 'Inspector',
      instance: 'control plane',
      state: run?.status === 'REVIEW' ? 'review' : recorded ? 'recorded' : online && (run?.ready ?? true) ? 'armed' : 'offline',
      index: 0,
    },
  }]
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
        position: board ? {x:grid.gateway.x+(compact ? 175 : 0), y:grid.gateway.y+(compact ? 0 : 140)+lineage.length*120} : { x: 807, y: 334 + lineage.length * 116 },
        initialWidth:152, initialHeight:115,
        data: { role, name: roles[role], instance: e.target, index: roleList.indexOf(role), state: 'revoked' },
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
    const target = e.executed ? e.trace?.recipient ?? instances.get(e.target) : 'plane'
    if (instances.has(e.instance.split('#')[0]) && target) routes.set(e.instance + '/' + target, e)
  }
  const edges: Edge[] = [...routes].map(([key, e]) => {
    const [source, target] = key.split('/')
    const impacted = tracedHandoffs.has(e.op) || heldRefs.has(e.trace?.artifact ?? e.detail)
    const color = e.detail === 'COMMUNICATION_HELD' ? '#ffd397'
      : !e.executed ? '#ff8d9d' : impacted ? '#ecae83' : e.action === 'delegate' ? '#ae99ee' : '#58cdc4'
    const from=nodes.find(n=>n.id===source)?.position, to=nodes.find(n=>n.id===target)?.position
    let ports = {}
    if (from && to) {
      const dx=to.x-from.x, dy=to.y-from.y
      const [start,end] = Math.abs(dx)>Math.abs(dy)
        ? dx>=0 ? [Position.Right,Position.Left] : [Position.Left,Position.Right]
        : dy>=0 ? [Position.Bottom,Position.Top] : [Position.Top,Position.Bottom]
      ports = {sourceHandle:'out-'+start,targetHandle:'in-'+end}
    }
    return {
      ...ports, id: key,
      type: 'handoff',
      source,
      target,
      data: { event: e, recent: e.executed === true && !recorded && !reduced && !!run && (run.status === 'RUNNING' || run.status === 'REVIEW') &&
        run.sampled - e.at < 900 && (!e.executed || !restriction || e.seq > restriction.seq) },
      markerEnd: { type: MarkerType.ArrowClosed, color },
      style: { stroke: color, strokeWidth: e.executed ? 1.4 : 2.6, opacity: !e.executed || impacted ? .95 : .62 },
      interactionWidth: 22,
    }
  })
  const selectedWorker = workers.find(n => n.data.role === selected)
  const branches: Edge[] = []
  if (mode === 'communication' && cluster && selectedWorker && run) {
    const id = selectedWorker.id
    const items = [
      ...turns.filter(t => t.instance === id).slice(-2).map(t => ({
        label:t.stage + ' · ' + t.task, category:'Task', held:t.held, event:run.evidence.find(e => e.seq === t.sequence),
      })),
      ...deliveries.filter(e => e.instance === id).slice(-2).map(e => ({label:e.target + ' · #' + e.op, category:'Handoff', held:false, event:e})),
      ...run.records.filter(r => r.author === id).slice(-2).map(r => ({label:r.ref, category:'Artifact', held:r.quarantined, event:artifactReceipt(run, r)})),
    ]
    items.forEach((data, i) => {
      const key = 'branch-' + i
      nodes.push({id:key,type:'branch',position:{x:20 + i * 150,y:board ? grid.height+(compact?155:18) : 500},data})
      branches.push({id:id + '/' + key,source:id,target:key,type:'smoothstep',style:{stroke:selectedWorker ? colors[selectedWorker.data.index] : '#83ccd7',strokeDasharray:'3 5',opacity:.62}})
    })
  }
  const lineageIds = new Set(lineage.flatMap(edge => [edge.source, edge.target]))
  const lineageNodes = nodes.flatMap((node) => node.type === 'worker' && lineageIds.has(node.id) ? [node] : [])
    .sort((a,b) => a.data.instance.localeCompare(b.data.instance)).map((node,i) => ({...node,position:{x:40+i*220,y:80+(i%2)*75}}))
  const displayNodes = mode === 'recovery' ? lineageNodes : nodes
  function choose(role: Role | 'plane', instance?: string) {
    setSelected(role === 'plane' ? undefined : role)
    inspect(role, instance)
  }
  return (
    <section
      className={'panel fx-network ' + (expanded ? 'fx-expanded' : '')}
      data-compact={compact}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setExpanded(false)
      }}
    >
      <header>
        <h2>Worker network</h2>
        <span>{routes.size} observed routes</span>
        {mode === 'communication' && <LayoutPicker value={layout} change={setLayout}/> }
        <button
          className="icon-button"
          aria-label={expanded ? 'Collapse fulfilment network' : 'Expand fulfilment network'}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <X size={15} /> : <Expand size={15} />}
        </button>
      </header>
      <div className="fx-network-modes" role="group" aria-label="Network view">
        {(Object.keys(graphLabels) as GraphMode[]).map(value => <button type="button" key={value} className={value === 'roster' ? 'fx-roster-toggle' : undefined}
          aria-pressed={mode === value} onClick={() => {setCurrentMode(value); onMode?.(value)}}>{graphLabels[value]}</button>)}
      </div>
      {(mode === 'communication' || mode === 'recovery') ? <div className="fx-canvas" ref={canvas}>
        {mode === 'recovery' && !lineageNodes.length ? <p className="fx-empty fx-network-empty">No clean replacement has been recorded.</p> :
        !!size.width && !!size.height && <ReactFlow
          key={mode + ':' + layout + ':' + compact + ':' + panoramic}
          style={size}
          nodes={displayNodes}
          edges={mode === 'recovery' ? lineage : [...edges, ...lineage, ...branches]}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          fitView
          fitViewOptions={{ padding: '12px' }}
          minZoom={0.17}
          maxZoom={2}
          nodesDraggable={false}
          nodesConnectable={false}
          deleteKeyCode={null}
          forceColorMode="dark"
          onNodeClick={(_, n) => {
            if (n.type === 'worker') choose(n.data.role, n.data.instance)
            if (n.type === 'branch' && n.data.event) pick(n.data.event)
          }}
          onEdgeClick={(_, e) => {
            if (e.data?.event) pick(e.data.event as Evidence)
          }}
        >
          <Background gap={24} size={0.6} color="#34516a" />
          <Controls showInteractive={false} />
          <FitInstances ids={displayNodes.map(n => n.id).join('|')} expanded={expanded} />
        </ReactFlow>}
      </div> : <div className="fx-network-layer">
        {mode === 'roster' && <div className="fx-worker-roster" aria-label="Worker list">
          {workers.map(node => <button type="button" key={node.id} onClick={()=>choose(node.data.role,node.data.instance)}>
            <i style={{background:colors[node.data.index]}}/><b>{node.data.name}</b><small>{node.data.state}</small>
          </button>)}
        </div>}
        {mode === 'incident' && run && <IncidentInvestigation run={run} pick={pick} embedded/>}
        {mode === 'tasks' && run && <TaskDependencies run={run} pick={pick}/>}
        {mode === 'artifacts' && !!run?.records.length && <ArtifactDependencies records={run.records} height={400}
          pick={ref => {const record = run.records.find(r => r.ref === ref); const event = record && artifactReceipt(run, record); if (event) pick(event)}}/>}
        {mode !== 'roster' && (!run || (mode === 'artifacts' && run.records.length === 0)) && <p className="fx-empty fx-network-empty">Evidence appears here as the mission runs.</p>}
      </div>}
      {mode === 'communication' && <footer>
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
        {incident && <><span className="fx-impact-key-inline">Amber · affected dependency</span>
          {workers.some(n => n.data.impact === 'continues') && <span className="fx-continues-key">Green outline · working through review</span>}</>}
        <div className="fx-node-tools">
          <select aria-label="Inspect worker" value={selected ?? ''} onChange={e => {if (e.target.value) choose(e.target.value as Role)}}>
            <option value="" disabled>Inspect worker</option>
            {roleList.map(role => <option value={role} key={role}>{roles[role]}</option>)}
          </select>
          <button type="button" className="text-button" aria-pressed={cluster} disabled={!selectedWorker || !run}
            onClick={() => setCluster(!cluster)}>{cluster ? 'Collapse cluster' : 'Expand cluster'}</button>
        </div>
      </footer>}
      {mode === 'recovery' && <footer>Revoked original → clean replacement</footer>}
    </section>
  )
}
