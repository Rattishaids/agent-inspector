import { useMemo } from 'react'
import { MarkerType, Position } from '@xyflow/react'
import type { Edge, Node } from '@xyflow/react'
import type { RecordView } from './contracts'
import { EvidenceGraph } from './EvidenceGraph'

export function ArtifactDependencies({records, pick, height}: {records: RecordView[]; pick?: (ref: string) => void; height?: number}) {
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
  return records.length ? <EvidenceGraph nodes={nodes} edges={edges} label="Artifact dependency graph" pick={pick} height={height}/> : null
}
