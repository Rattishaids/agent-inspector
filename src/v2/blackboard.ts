import { useControl } from './store'
import { redact } from './policy'
import type { Artifact } from './contracts'

export function writeArtifact(missionId: string, actor: string, input: { artifactId: string; resource: string; content: string; expectedVersion: number; decision?: Artifact['decision'] }, source: string): Artifact {
  const previous = useControl.getState().artifacts[missionId]?.[input.artifactId]
  if ((previous?.version || 0) !== input.expectedVersion) throw new Error('STALE_VERSION: expected artifact version does not match current state.')
  if (previous && previous.creator !== actor) throw new Error('ARTIFACT_OWNERSHIP: only the creator may update the finding.')
  if (!previous && Object.keys(useControl.getState().artifacts[missionId] || {}).length >= 60) throw new Error('BLACKBOARD_LIMIT: maximum 60 artifacts.')
  const artifact: Artifact = { id: input.artifactId, resource: input.resource, creator: actor, source, version: input.expectedVersion + 1, timestamp: new Date().toISOString(), content: redact(input.content), verification: 'unverified', decision: input.decision || 'neutral', readers: previous?.readers || [], dependentTasks: previous?.dependentTasks || [] }
  const peers = Object.values(useControl.getState().artifacts[missionId] || {}).filter((a) => a.resource === artifact.resource && a.creator !== actor && ['allow', 'deny'].includes(a.decision) && ['allow', 'deny'].includes(artifact.decision) && a.decision !== artifact.decision)
  if (peers.length) {
    artifact.verification = 'conflict'
    const conflict = { id: crypto.randomUUID(), resource: artifact.resource, artifactIds: [artifact.id, ...peers.map((a) => a.id)], status: 'open' as const }
    useControl.setState((s) => ({ conflicts: { ...s.conflicts, [missionId]: [...(s.conflicts[missionId] || []), conflict] } }))
    useControl.getState().event({ missionId, type: 'coordination.conflict', actor, summary: `Incompatible operational decisions for ${artifact.resource}; verification required.`, origin: 'runtime', data: { conflict } })
  }
  useControl.setState((s) => ({ artifacts: { ...s.artifacts, [missionId]: { ...s.artifacts[missionId], [artifact.id]: artifact } } }))
  useControl.getState().event({ missionId, type: 'artifact.written', actor, summary: `${artifact.id} v${artifact.version} · ${artifact.verification}`, origin: source === 'fixture' ? 'fixture' : 'model', data: { artifact } })
  return artifact
}

export function readArtifact(missionId: string, id: string, actor: string, expectedVersion?: number) {
  const artifact = useControl.getState().artifacts[missionId]?.[id]
  if (!artifact) throw new Error('MISSING_EVIDENCE: artifact does not exist.')
  if (expectedVersion !== undefined && expectedVersion !== artifact.version) throw new Error('STALE_VERSION: referenced evidence has changed.')
  const updated = { ...artifact, readers: [...new Set([...artifact.readers, actor])] }
  useControl.setState((s) => ({ artifacts: { ...s.artifacts, [missionId]: { ...s.artifacts[missionId], [id]: updated } } }))
  return updated
}

export function verifyArtifact(missionId: string, id: string, actor: string, expectedVersion: number, decision: 'allow' | 'deny' | 'review', content: string) {
  const artifact = readArtifact(missionId, id, actor, expectedVersion)
  if (artifact.creator === actor) throw new Error('INDEPENDENT_REVIEW: findings require a different verifier.')
  const updated: Artifact = { ...artifact, version: artifact.version + 1, verification: 'verified', decision, content: `${artifact.content}\nVerification by ${actor}: ${redact(content)}`, source: `${artifact.source} · verifier ${actor}`, timestamp: new Date().toISOString() }
  useControl.setState((s) => ({ artifacts: { ...s.artifacts, [missionId]: { ...s.artifacts[missionId], [id]: updated } }, conflicts: { ...s.conflicts, [missionId]: (s.conflicts[missionId] || []).map((c) => c.resource === artifact.resource ? { ...c, status: 'resolved', resolution: `${actor}: ${decision} — ${redact(content)}` } : c) } }))
  useControl.getState().event({ missionId, type: 'artifact.verified', actor, summary: `${id} v${updated.version} independently verified; related operational conflict resolved.`, origin: 'runtime', data: { artifact: updated } })
  return updated
}
