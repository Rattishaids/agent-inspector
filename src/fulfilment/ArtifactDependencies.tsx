import { useEffect, useMemo, useRef, useState } from 'react'
import { Background, Controls, MarkerType, Position, ReactFlow } from '@xyflow/react'
import type { Edge, Node } from '@xyflow/react'
import type { RecordView } from './contracts'

export function ArtifactDependencies({records}: {records: RecordView[]}) {
  const container = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const hasRecords = records.length > 0
  useEffect(() => {
    const element = container.current
    if (!element) return
    let frame = 0
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => setWidth(element.clientWidth))
    })
    observer.observe(element)
    return () => { observer.disconnect(); cancelAnimationFrame(frame) }
  }, [hasRecords])
  const {nodes,edges} = useMemo(()=>{
    const ranks = new Map<string, number>()
    const rows = new Map<number, number>()
    const nodes:Node[]=[]
    const edges:Edge[]=[]
    for (const record of records) {
      const rank = Math.max(-1, ...record.deps.map(dep=>ranks.get(dep)??0)) + 1
      const row = rows.get(rank)??0
      const color = record.quarantined ? '#fc9ab0' : '#8ee5db'
      ranks.set(record.ref,rank)
      rows.set(rank,row+1)
      nodes.push({id:record.ref,position:{x:rank*165,y:row*70},data:{label:record.ref+' · '+(record.quarantined?'held':'verified')},
        sourcePosition:Position.Right,targetPosition:Position.Left,
        style:{width:146,border:'1px solid '+color,background:'#0c1c30',color,fontSize:10}})
      for (const dep of record.deps) {
        if (!ranks.has(dep)) continue
        edges.push({id:dep+'/'+record.ref,source:dep,target:record.ref,style:{stroke:color},markerEnd:{type:MarkerType.ArrowClosed,color}})
      }
    }
    return { nodes,edges }
  },[records])
  if (!hasRecords) return null
  return <div ref={container} className="fx-dependencies" aria-label="Artifact dependency graph">
    {width > 0 && <ReactFlow key={records.length+'-'+width} style={{width,height:350}} nodes={nodes} edges={edges} fitView fitViewOptions={{padding:20}}
      nodesDraggable={false} nodesConnectable={false} minZoom={.12} maxZoom={1.4} deleteKeyCode={null} forceColorMode="dark">
      <Background gap={20} size={.7} color="#244a65"/><Controls showInteractive={false}/>
    </ReactFlow>}
  </div>
}
