import { MarkerType, Position } from '@xyflow/react'
import type { Edge, Node } from '@xyflow/react'
import { EvidenceGraph } from './EvidenceGraph'
import type { Pick } from './ConsolePanels'
import type { View } from './contracts'
import { artifactReceipt, turnTimeline } from './intelligence'

export function TaskDependencies({run, pick}: {run: View; pick: Pick}) {
  const turns = turnTimeline(run.evidence)
  const records = new Map(run.records.map(record => [record.ref, record]))
  const writers = new Map(run.records.map(record => [record.ref, artifactReceipt(run, record)?.trace?.task]))
  const evidence = new Map(run.evidence.map(event => [event.seq, event]))
  const tasks = turns.length > 0 ? turns.map(turn => {
    const start = evidence.get(turn.sequence)!
    const reads = start.trace?.refs ?? []
    return {
      id: turn.task, label: turn.stage + ' · ' + turn.task, source: start,
      needs: reads.flatMap(ref => writers.get(ref) ? [writers.get(ref)!] : []),
      held: turn.held || [...writers].some(([ref, owner]) => owner === turn.task && records.get(ref)?.quarantined),
      state: turn.end === undefined ? 'open' : 'finished',
    }
  }) : run.records.map(record => ({
    id: record.ref, label: record.stage + ' · ' + record.ref, source: artifactReceipt(run, record),
    needs: record.deps, held: record.quarantined, state: record.verified ? 'verified output' : 'recorded output',
  }))
  if (!tasks.length) return <p className="fx-empty fx-network-empty">Task dependencies appear when workers consume an upstream artifact.</p>
  const ranks = new Map<string, number>(), rows = new Map<number, number>()
  const edges: Edge[] = []
  const nodes: Node[] = tasks.map(task => {
    const needRanks = task.needs.flatMap(id => ranks.has(id) ? [ranks.get(id)!] : [])
    const rank = Math.max(-1, ...needRanks) + 1
    const row = rows.get(rank) ?? 0
    const color = task.held ? '#ff9fb4' : '#97e0ee'
    ranks.set(task.id, rank)
    rows.set(rank, row + 1)
    for (const source of new Set(task.needs)) if (source !== task.id && ranks.has(source)) {
      edges.push({id:source + '/' + task.id, source, target:task.id, markerEnd:{type:MarkerType.ArrowClosed, color}, style:{stroke:color}})
    }
    return {id:task.id, position:{x:rank * 187, y:row * 73},
      data:{label:<><strong>{task.label}</strong><small>{task.held ? 'Held' : task.state}</small></>},
      sourcePosition:Position.Right, targetPosition:Position.Left,
      style:{width:155, background:'#0a1829', border:'1px solid ' + color, color, fontSize:11}}
  })
  return <div className="fx-task-map">
    <p>{turns.length > 0 ? 'Task links follow captured reads of upstream artifact versions.' : 'Recorded stage dependencies follow artifact versions in the original evidence.'}</p>
    <EvidenceGraph nodes={nodes} edges={edges} label="Task dependency graph" height={400} pick={id => {
      const event = tasks.find(t => t.id === id)?.source
      if (event) pick(event)
    }}/>
  </div>
}
