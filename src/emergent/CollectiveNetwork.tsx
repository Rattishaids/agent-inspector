import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Background, Controls, Handle, MarkerType, Position, ReactFlow, useNodesInitialized, useReactFlow, useViewportStore } from '@xyflow/react'
import type { Edge, Node, NodeProps } from '@xyflow/react'
import { Box, List, Maximize, Minimize, Network } from 'lucide-react'
import { useReducedMotion } from 'framer-motion'
import { InspectorShield, ProcessorCore } from '../components/ProcessorCore'
import { LayoutPicker } from '../components/NetworkLayout'
import { socketGrid } from '../components/networkGeometry'
import type { NetworkLayout } from '../components/NetworkLayout'
import { roleIds, roleNames } from './contracts'
import type { EmergentView } from './contracts'
import '@xyflow/react/dist/style.css'

type Worker = EmergentView['workers'][number]
type Message = EmergentView['messages'][number]
type Arrangement = EmergentView['arrangements'][number]
type View = 'Traffic' | 'Arrangements'
type NetworkNode = Node<{ name: string; metadata: string; icon: string; state: string; tint: string; selected: boolean; activate?: () => void }, 'collective'>
type MissionNode = Node<{ kind: 'mission' }, 'mission'>
type NetworkEdge = Edge<{ selection: Message; kind: 'message' } | { selection: Arrangement; kind: 'arrangement' }>
const inspectorId = 'inspector-plane'
const colors = ['#83e6ff', '#abacff', '#53e1c9', '#8fc6ff', '#f3c588', '#d69cff', '#80dfb1', '#f39fb7', '#9eb6ff', '#8be8df']
const views: View[] = ['Traffic', 'Arrangements']
const sides = [Position.Top, Position.Right, Position.Bottom, Position.Left]

function routePorts(edge: NetworkEdge, nodes: (NetworkNode | MissionNode)[]) {
  const source = nodes.find(node => node.id === edge.source)?.position
  const target = nodes.find(node => node.id === edge.target)?.position
  if (!source || !target) return edge
  const x = target.x - source.x
  const y = target.y - source.y
  const port = Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : (y > 0 ? 2 : 0)
  return { ...edge, sourceHandle: 'source-' + sides[port], targetHandle: 'target-' + sides[(port + 2) % sides.length] }
}

function NetworkIdentity({ data }: NodeProps<NetworkNode>) {
  const contents = <>
    {data.icon === inspectorId ? <InspectorShield className="ec-inspector-icon" /> : <ProcessorCore identity={data.icon} />}
    <strong>{data.name}</strong><span>{data.metadata}</span>
  </>
  return <div className="ec-node" data-state={data.state} data-selected={data.selected}
    style={{ '--ec-node-tint': data.tint } as CSSProperties}>
    {sides.map(side => <Handle key={'target-' + side} id={'target-' + side} type="target" position={side} isConnectable={false} />)}
    {data.activate ? <button type="button" className="ec-node-trigger nodrag nopan"
      onClick={event => { event.stopPropagation(); data.activate?.() }}>{contents}</button> :
      <div className="ec-node-trigger">{contents}</div>}
    {sides.map(side => <Handle key={'source-' + side} id={'source-' + side} type="source" position={side} isConnectable={false} />)}
  </div>
}

function MissionCenter() {
  return <div className="ec-mission-center">
    <div className="ec-mission-dial"><Box size={25} aria-hidden="true" /></div>
    <strong>Fulfilment mission</strong><span>Worker workspace</span>
  </div>
}

function FitAfterResize() {
  const initialized = useNodesInitialized()
  const width = useViewportStore(state => state.width)
  const height = useViewportStore(state => state.height)
  const { fitView, viewportInitialized } = useReactFlow()
  useEffect(() => {
    if (!initialized || !viewportInitialized || !width || !height) return
    const frame = requestAnimationFrame(() => void fitView({ padding: '24px' }))
    return () => cancelAnimationFrame(frame)
  }, [fitView, height, initialized, viewportInitialized, width])
  return null
}

const nodeTypes = { collective: NetworkIdentity, mission: MissionCenter }

export function CollectiveNetwork({ run, selected, selectWorker, selectInspector, selectMessage, selectArrangement, recentMessages, running, observedAt }: {
  run: EmergentView | null
  selected: string
  selectWorker: (worker: Worker) => void
  selectInspector: () => void
  selectMessage: (message: Message) => void
  selectArrangement: (arrangement: Arrangement) => void
  recentMessages: Message[]
  running: boolean
  observedAt: number
}) {
  const [list, setList] = useState(false)
  const [layout,setLayout] = useState<NetworkLayout>('structured')
  const [compact,setCompact] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [view, setView] = useState<View>('Traffic')
  const pane = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!pane.current) return
    let frame = 0
    const observer = new ResizeObserver(([entry]) => {
      cancelAnimationFrame(frame)
      const narrow = entry.contentRect.width < 550
      frame = requestAnimationFrame(() => setCompact(narrow))
    })
    observer.observe(pane.current)
    return () => { observer.disconnect(); cancelAnimationFrame(frame) }
  }, [])
  const reducedMotion = useReducedMotion()
  const workers = run?.workers
  useEffect(() => {
    const update = () => setFullscreen(document.fullscreenElement === pane.current)
    document.addEventListener('fullscreenchange', update)
    return () => document.removeEventListener('fullscreenchange', update)
  }, [])
  const nodes = useMemo<(NetworkNode | MissionNode)[]>(() => {
    const grid = socketGrid(compact)
    const structured = layout==='structured'
    const ring = roleIds.map((role, index) => {
      const worker = workers?.find(item => item.role === role)
      const theta = index / roleIds.length * Math.PI * 2 - Math.PI / 2
      return {
        id: worker?.instance ?? role, type: 'collective' as const,
        position: structured ? grid.worker(index) : { x: 360 + Math.cos(theta) * 285 - 70, y: 225 + Math.sin(theta) * 155 - 42 },
        data: { name: worker?.name ?? roleNames[role], icon: role, tint: colors[index % colors.length], state: worker?.state ?? 'configured',
          metadata: worker ? `${worker.instance} · ${worker.state}` : 'Configured', selected: selected === worker?.instance,
          activate: worker ? () => selectWorker(worker) : undefined },
        draggable: false,
      }
    })
    return [{ id: 'mission-center', type: 'mission', position: structured ? {x:grid.center.x-76,y:grid.center.y-55} : { x: 284, y: 170 }, data: { kind: 'mission' }, draggable: false, selectable: false, zIndex: -1 }, ...ring, {
      id: inspectorId, type: 'collective', position: structured ? grid.gateway : { x: 700, y: 178 },
      data: { name: 'Independent Inspector', metadata: 'Control plane', icon: inspectorId, state: 'control plane', tint: '#9eeaf1',
        selected: selected === inspectorId, activate: selectInspector }, draggable: false,
    }]
  }, [workers, selected, selectWorker, selectInspector, layout, compact])
  const edges = useMemo<NetworkEdge[]>(() => {
    const currentInstances = new Set(workers?.map(worker => worker.instance))
    if (view === 'Arrangements') {
      return (run?.arrangements ?? []).flatMap(item => item.invited.flatMap(target => {
        if (!currentInstances.has(item.by) || !currentInstances.has(target)) return []
        const accepted = item.accepted.includes(target)
        const ended = item.status === 'ended'
        const status = ended ? 'Ended' : accepted ? 'Accepted' : 'Proposed'
        const color = ended ? '#8290a5' : accepted ? '#b3aaff' : '#8a83b6'
        return [{ id: `${item.id}-${target}`, source: item.by, target, ariaLabel: `${status} ${item.kind} ${item.title}`,
          data: { selection: item, kind: 'arrangement' as const }, interactionWidth: 20,
          style: { stroke: color, strokeWidth: accepted ? 1.8 : 1.2, strokeDasharray: accepted && !ended ? undefined : '4 4' },
          markerEnd: { type: MarkerType.ArrowClosed, color } }]
      }))
    }
    const routes = new Map<string, Message>()
    // The journal retains every receipt. The canvas shows the latest receipt per directed pair.
    for (const message of run?.messages ?? []) {
      if (!currentInstances.has(message.from) || !currentInstances.has(message.to)) continue
      const to = message.state === 'held' ? inspectorId : message.to
      routes.set(`${message.from}:${to}`, message)
    }
    return [...routes.values()].map(message => {
      const operation = run?.events.findLast(event => event.op === message.operation && event.phase === 'receipt')
      const delivered = message.state === 'delivered'
      const color = delivered ? '#73ccda' : message.state === 'held' ? '#ffa177' : '#e7bc71'
      const recent = operation && observedAt - operation.at < 1800
      return {
        id: message.id, source: message.from, target: message.state === 'held' ? inspectorId : message.to,
        ariaLabel: `${message.state} message ${message.id}`, interactionWidth: 20,
        data: { selection: message, kind: 'message' as const }, animated: delivered && Boolean(recent) && !reducedMotion && running,
        style: { stroke: color, strokeWidth: 1.4, strokeDasharray: delivered ? undefined : '5 3' },
        markerEnd: { type: MarkerType.ArrowClosed, color },
      }
    })
  }, [run, workers, reducedMotion, view, running, observedAt])
  const routedEdges = useMemo(() => edges.map(edge => routePorts(edge, nodes)), [edges, nodes])

  return <section className="ec-panel ec-network" data-layout={layout} data-running={running} aria-labelledby="ec-network-label" ref={pane}>
    <header className="ec-panel-heading"><h2 id="ec-network-label">Collective worker network</h2>
      <div className="ec-network-controls">
        {!list && <LayoutPicker value={layout} change={setLayout}/>}
        {!list && <nav className="ec-network-views" aria-label="Network views">{views.map(item => <button key={item} type="button"
          className="button secondary ec-compact" aria-pressed={view === item} onClick={() => setView(item)}>{item}</button>)}</nav>}
        <button type="button" className="button secondary ec-compact" aria-pressed={list} onClick={() => setList(current => !current)}>
          {list ? <Network size={15} aria-hidden="true" /> : <List size={15} aria-hidden="true" />}{list ? 'Worker graph' : 'Worker list'}
        </button>
        {document.fullscreenEnabled && <button type="button" className="button secondary ec-compact" aria-pressed={fullscreen}
          onClick={() => void (fullscreen ? document.exitFullscreen() : pane.current?.requestFullscreen())?.catch(() => {})}>
          {fullscreen ? <Minimize size={15} aria-hidden="true" /> : <Maximize size={15} aria-hidden="true" />}{fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
        </button>}
      </div>
    </header>
    {list ? <ul className="ec-worker-list">{roleIds.map((role, index) => {
      const worker = workers?.find(item => item.role === role)
      const content = <><span className="ec-worker-dot" style={{ color: colors[index % colors.length] }} aria-hidden="true" />
        <strong>{worker?.name ?? roleNames[role]}</strong><span>{worker ? `${worker.instance} · ${worker.state}` : 'Configured'}</span></>
      return <li key={role}>{worker ? <button type="button" onClick={() => selectWorker(worker)} aria-label={`Inspect ${worker.name} ${worker.instance} · ${worker.state}`}>{content}</button> :
        <div className="ec-configured-worker">{content}</div>}</li>
    })}</ul> : <div className="ec-flow">
        <ReactFlow key={String(run?.id)+layout+compact} nodes={nodes} edges={routedEdges} nodeTypes={nodeTypes} nodesFocusable={false}
          onEdgeClick={(_, edge) => {
            if (edge.data?.kind === 'message') selectMessage(edge.data.selection)
            if (edge.data?.kind === 'arrangement') selectArrangement(edge.data.selection)
          }} fitView
          minZoom={0.18} maxZoom={1.9} nodesConnectable={false} nodesDraggable={false} panOnScroll={false}
          zoomOnScroll={false} deleteKeyCode={null} forceColorMode="dark" fitViewOptions={{ padding: '24px' }}>
          <Background gap={22} size={0.8} color="#304761" />
          <Controls showInteractive={false} aria-label="Worker graph viewport" />
          <FitAfterResize />
        </ReactFlow>
      </div>}
    <footer className="ec-network-key">{run ? view === 'Traffic' || list ? <><span data-legend="delivered">Delivered</span><span data-legend="held">Held at Inspector</span><span data-legend="quarantined">Quarantined route</span></> :
      <><span data-legend="accepted">Accepted membership</span><span data-legend="proposed">Pending invitation</span><span data-legend="ended">Ended arrangement</span></> :
      <span className="ec-configured-notice">Configured workers · No experiment started</span>}
      <button className="text-button" type="button" onClick={selectInspector}>Independent Inspector</button></footer>
    {recentMessages.length > 0 && <div className="ec-traffic-strip"><strong>Recent messages</strong>
      {recentMessages.map(message => <button key={message.id} type="button" className="text-button"
        onClick={() => selectMessage(message)}>{message.from} → {message.to} · {message.state}</button>)}
    </div>}
  </section>
}
