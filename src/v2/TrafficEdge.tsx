import { BaseEdge, EdgeLabelRenderer, getBezierPath } from '@xyflow/react'
import type { Edge, EdgeProps } from '@xyflow/react'
import { useReducedMotion } from 'framer-motion'
import { useControl } from './store'

export type TrafficData = { channel: 'message' | 'delegation' | 'memory' | 'tool' | 'blocked'; caption: string; active?: boolean; blocked?: boolean; messageId?: string; toolId?: string; eventId?: string; incidentId?: string; causalId?: string }
export type ObservedEdge = Edge<TrafficData>
export function selectTraffic(data?: TrafficData) {
  useControl.setState({ selectedMessage: data?.messageId || null, selectedTool: data?.toolId || null, selectedEvent: data?.incidentId || data?.eventId || null, selectedActor: null })
}

export function TrafficEdge({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, style, markerEnd, data, selected }: EdgeProps<ObservedEdge>) {
  const [path, x, y] = getBezierPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, curvature: .27 })
  const reduced = useReducedMotion()
  const labelOffset = data?.caption.startsWith('reply') ? 18 : data?.caption.startsWith('question') ? -18 : data?.channel === 'memory' ? 14 : data?.channel === 'tool' ? -14 : 0
  return <>
    <BaseEdge id={id} path={path} markerEnd={markerEnd} style={{ ...style, strokeWidth: selected ? 2 : 1.1 }} interactionWidth={24} />
    {data?.active && !reduced && <g key={data.causalId} className={`traffic-particles channel-${data.channel}`} aria-hidden="true">
      {[0, .32, .64].map((delay) => <circle key={delay} r={delay === 0 ? 2.5 : 1.6} fill={String(style?.stroke || '#59e2eb')} className="directional-particle"><animateMotion dur="1.25s" begin={`${delay}s`} path={path} repeatCount="1" fill="freeze" /></circle>)}
    </g>}
    {data?.blocked && <g className="gateway-stop" transform={`translate(${targetX - 8},${targetY})`} aria-hidden="true"><circle r="6" fill="#241420" stroke="#ff819d" /><path d="M-2 -2L2 2M2 -2L-2 2" stroke="#ffadc0" strokeWidth="1.2" /></g>}
    {data && <EdgeLabelRenderer><button className={`nodrag nopan traffic-label channel-${data.channel} ${data.blocked ? 'traffic-denied' : ''}`} style={{ transform: `translate(-50%, -50%) translate(${x}px,${y + labelOffset}px)` }} onClick={(e) => { e.stopPropagation(); selectTraffic(data) }} aria-label={`Inspect ${data.caption}`}>{data.caption}</button></EdgeLabelRenderer>}
  </>
}
