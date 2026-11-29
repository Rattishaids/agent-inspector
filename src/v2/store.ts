import { create } from 'zustand'
import { useWorkspace } from '../store'
import { redact, redactValue } from './policy'
import type { Actor, Approval, Artifact, Conflict, Delivery, Incident, MissionRun, RuntimeEvent, Screening, Task, ToolCall } from './contracts'
import type { AuditEvent } from '../types'
import { replayEvents } from './replay'

export type GraphMode = 'topology' | 'traffic' | 'dependencies' | 'security' | 'replay'
interface ControlState {
  missions: MissionRun[]; selectedMissionId: string | null; tasks: Record<string, Task[]>; actors: Record<string, Record<string, Actor>>
  artifacts: Record<string, Record<string, Artifact>>; conflicts: Record<string, Conflict[]>; messages: Delivery[]; calls: ToolCall[]
  approvals: Approval[]; incidents: Incident[]; screenings: Screening[]; events: RuntimeEvent[]; sequences: Record<string, number>
  graphMode: GraphMode; selectedActor: string | null; selectedEvent: string | null; selectedMessage: string | null; selectedTool: string | null; replayCursor: number | null
  event: (input: Omit<RuntimeEvent, 'id' | 'sequence' | 'timestamp'>) => RuntimeEvent
  hydrate: (audit: AuditEvent[]) => void
}
export const useControl = create<ControlState>((set, get) => ({
  missions: [], selectedMissionId: null, tasks: {}, actors: {}, artifacts: {}, conflicts: {}, messages: [], calls: [], approvals: [], incidents: [], screenings: [], events: [], sequences: {},
  graphMode: 'topology', selectedActor: null, selectedEvent: null, selectedMessage: null, selectedTool: null, replayCursor: null,
  event: (input) => {
    const event: RuntimeEvent = { ...input, summary: redact(input.summary), data: redactValue(input.data) as Record<string, unknown>, id: crypto.randomUUID(), timestamp: new Date().toISOString(), sequence: (get().sequences[input.missionId] || 0) + 1 }
    set((s) => ({ events: [...s.events, event].slice(-2000), sequences: { ...s.sequences, [event.missionId]: event.sequence } }))
    useWorkspace.getState().addEvent({
      kind: /tool|approval/.test(event.type) ? 'tool' : /blocked|incident|message/.test(event.type) ? 'gateway' : /budget/.test(event.type) ? 'budget' : /agent/.test(event.type) ? 'lifecycle' : 'mission',
      title: event.type.replaceAll('.', ' · '), detail: event.summary,
      severity: /blocked|failed/.test(event.type) ? 'warning' : /completed|verified|executed/.test(event.type) ? 'success' : 'info',
      simulation: event.origin === 'fixture' || get().missions.find((m) => m.id === event.missionId)?.mode === 'simulation', agentId: event.actor,
      runtime: { missionId: event.missionId, sequence: event.sequence, type: event.type, actor: event.actor, target: event.target, data: { ...event.data, _origin: event.origin, _causalId: event.causalId } },
    })
    return event
  },
  hydrate: (audit) => {
    const restored: RuntimeEvent[] = audit.filter((e) => e.runtime).map((e) => ({ id: e.id, timestamp: e.timestamp, missionId: e.runtime!.missionId, sequence: e.runtime!.sequence, type: e.runtime!.type, actor: e.runtime!.actor, target: e.runtime!.target, summary: e.detail, origin: e.runtime!.data._origin as RuntimeEvent['origin'] || 'runtime', data: e.runtime!.data, causalId: e.runtime!.data._causalId as string | undefined }))
    set((s) => ({ events: [...new Map([...restored, ...s.events].map((e) => [`${e.missionId}:${e.sequence}`, e])).values()].sort((a, b) => a.timestamp.localeCompare(b.timestamp)).slice(-2000) }))
    const snapshots = get().events.filter((e) => e.type === 'mission.created' && e.data.mission)
    for (const snapshot of snapshots) {
      const mission = snapshot.data.mission as MissionRun
      if (get().missions.some((m) => m.id === mission.id)) continue
      const replay = replayEvents(get().events, mission.id)
      const last = replay.events.findLast((e) => /^mission\.(completed|failed|cancelled)$/.test(e.type))
      const status = last ? last.type.split('.')[1] as MissionRun['status'] : 'failed'
      const recovered: MissionRun = { ...mission, status, endedAt: last ? Date.parse(last.timestamp) : Date.parse(replay.events.at(-1)?.timestamp || snapshot.timestamp), peakConcurrency: Number(last?.data.peakConcurrency || 0), turns: replay.events.filter((e) => e.type === 'task.started').length }
      const actors = Object.fromEntries((snapshot.data.agents as Array<{ id: string }> || []).map((a) => [a.id, { agentId: a.id, inbox: [], taskQueue: [], workingMemory: [], turns: replay.events.filter((e) => e.type === 'task.started' && e.actor === a.id).length, messages: replay.messages.filter((m) => m.sender === a.id).length, tokenEstimate: 0, maxTurns: 4, maxTokens: 16000 }]))
      set((s) => ({ missions: [...s.missions, recovered].sort((a, b) => b.startedAt - a.startedAt).slice(0, 30), selectedMissionId: s.selectedMissionId || mission.id, tasks: { ...s.tasks, [mission.id]: replay.tasks }, actors: { ...s.actors, [mission.id]: actors }, artifacts: { ...s.artifacts, [mission.id]: Object.fromEntries(replay.artifacts.map((a) => [a.id, a])) }, conflicts: { ...s.conflicts, [mission.id]: replay.conflicts }, calls: [...s.calls, ...replay.calls].slice(-500), incidents: [...s.incidents, ...replay.incidents].slice(-500), screenings: [...s.screenings, ...replay.screenings].slice(-300), messages: [...s.messages, ...replay.messages].slice(-500), sequences: { ...s.sequences, [mission.id]: replay.events.at(-1)?.sequence || 0 } }))
      if (!useWorkspace.getState().missions.some((m) => m.id === mission.id)) useWorkspace.getState().addMission({ id: mission.id, title: mission.title, prompt: '[Restored redacted mission trace]', mode: mission.mode, status: status === 'completed' ? 'completed' : status === 'cancelled' ? 'cancelled' : 'failed', createdAt: new Date(mission.startedAt).toISOString(), completedTasks: replay.tasks.filter((t) => t.status === 'completed').length, totalTasks: replay.tasks.length, agentIds: Object.keys(actors), results: Object.fromEntries(replay.tasks.filter((t) => t.result).map((t) => [t.agentId, t.result!])) })
    }
  },
}))

export function patchRun(id: string, patch: Partial<MissionRun>) {
  useControl.setState((s) => ({ missions: s.missions.map((m) => m.id === id ? { ...m, ...patch } : m) }))
}
export function patchTask(missionId: string, taskId: string, patch: Partial<Task>) {
  useControl.setState((s) => ({ tasks: { ...s.tasks, [missionId]: s.tasks[missionId].map((t) => t.id === taskId ? { ...t, ...patch } : t) } }))
}
export function patchActor(missionId: string, agentId: string, patch: Partial<Actor>) {
  useControl.setState((s) => ({ actors: { ...s.actors, [missionId]: { ...s.actors[missionId], [agentId]: { ...s.actors[missionId][agentId], ...patch } } } }))
}
