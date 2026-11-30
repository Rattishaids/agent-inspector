import { useEffect, useRef, useState } from 'react'
import { Background, Controls, ReactFlow } from '@xyflow/react'
import type { Edge, Node } from '@xyflow/react'

export function EvidenceGraph({ nodes, edges, label, pick, height = 350 }:{
  nodes: Node[]; edges: Edge[]; label: string; pick?: (id: string) => void; height?: number
}) {
  const container = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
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
  }, [])
  return <div ref={container} className="fx-dependencies" style={{height}} aria-label={label} role="region">
    {width > 0 && <ReactFlow key={nodes.map(n => n.id).join('|') + width} style={{width,height}} nodes={nodes} edges={edges}
      fitView fitViewOptions={{padding:20}} nodesDraggable={false} nodesConnectable={false} minZoom={.08} maxZoom={1.6}
      deleteKeyCode={null} forceColorMode="dark" onNodeClick={(_,node)=>pick?.(node.id)}>
      <Background gap={20} size={.7} color="#244a65"/><Controls showInteractive={false}/>
    </ReactFlow>}
  </div>
}
