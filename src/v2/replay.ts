import type { RuntimeEvent, Task, Delivery, Artifact, ToolCall, Incident, Conflict, Screening } from './contracts'

export function replayEvents(events: RuntimeEvent[], missionId: string, cursor = Number.POSITIVE_INFINITY) {
  const ordered = events.filter((e) => e.missionId === missionId && e.sequence <= cursor).sort((a, b) => a.sequence - b.sequence)
  const tasks: Record<string, Task> = {}, messages: Record<string, Delivery> = {}, artifacts: Record<string, Artifact> = {}, agents: Record<string, string> = {}
  const calls: Record<string, ToolCall> = {}, incidents: Record<string, Incident> = {}, conflicts: Record<string, Conflict> = {}, screenings: Record<string, Screening> = {}
  for (const event of ordered) {
    if (event.type === 'mission.created') for (const task of event.data.tasks as Task[] || []) tasks[task.id] = { ...task }
    if (event.type === 'task.created' && event.data.task) { const task = event.data.task as Task; tasks[task.id] = { ...task } }
    if (event.type === 'task.started') { agents[event.actor!] = 'running'; if (tasks[event.data.taskId as string]) tasks[event.data.taskId as string] = { ...tasks[event.data.taskId as string], status: 'running', startedAt: tasks[event.data.taskId as string].startedAt || Date.parse(event.timestamp) } }
    if (event.type === 'task.completed') { agents[event.actor!] = 'completed'; if (tasks[event.data.taskId as string]) tasks[event.data.taskId as string] = { ...tasks[event.data.taskId as string], status: 'completed', endedAt: Date.parse(event.timestamp), result: event.data.result as string } }
    if (event.type.startsWith('message.') && event.data.message) { const message = event.data.message as Delivery; messages[message.id] = { ...message } }
    if (event.type === 'message.consumed' && messages[event.data.messageId as string]) messages[event.data.messageId as string] = { ...messages[event.data.messageId as string], status: 'consumed' }
    if (event.type.startsWith('artifact.') && event.data.artifact) { const artifact = event.data.artifact as Artifact; artifacts[artifact.id] = { ...artifact } }
    if (event.data.call) { const call = event.data.call as ToolCall; calls[call.id] = { ...call } }
    if (event.data.incident) { const incident = event.data.incident as Incident; incidents[incident.id] = { ...incident } }
    if (event.data.conflict) { const conflict = event.data.conflict as Conflict; conflicts[conflict.id] = { ...conflict } }
    if (event.data.screening) { const screening = event.data.screening as Screening; screenings[screening.id] = { ...screening } }
    if (event.type === 'artifact.verified') { const artifact = event.data.artifact as Artifact; for (const conflict of Object.values(conflicts)) if (conflict.resource === artifact.resource) conflicts[conflict.id] = { ...conflict, status: 'resolved', resolution: artifact.content } }
    if (/^mission\.(failed|cancelled)$/.test(event.type)) for (const task of Object.values(tasks)) if (task.status !== 'completed') tasks[task.id] = { ...task, status: event.type === 'mission.cancelled' ? 'cancelled' : 'failed', endedAt: Date.parse(event.timestamp) }
  }
  return { events: ordered, tasks: Object.values(tasks), messages: Object.values(messages), artifacts: Object.values(artifacts), calls: Object.values(calls), incidents: Object.values(incidents), conflicts: Object.values(conflicts), screenings: Object.values(screenings), agents, partial: ordered.length > 0 && ordered[0].sequence !== 1 }
}

export function runtimeMetrics(events: RuntimeEvent[], missionId: string) {
  const relevant = events.filter((e) => e.missionId === missionId)
  const started = relevant.filter((e) => e.type === 'task.started'), finished = relevant.filter((e) => e.type === 'task.completed')
  const agentTurns = Object.fromEntries([...new Set(started.map((e) => e.actor!))].map((agent) => [agent, started.filter((e) => e.actor === agent).length]))
  const start = relevant.find((e) => e.type === 'mission.created'), end = relevant.findLast((e) => ['mission.completed', 'mission.failed', 'mission.cancelled'].includes(e.type))
  return {
    turns: started.length, completedTasks: new Set(finished.map((e) => e.data.taskId)).size,
    deliveredMessages: relevant.filter((e) => e.type === 'message.delivered').length,
    consumedMessages: relevant.filter((e) => e.type === 'message.consumed').length,
    blockedActions: relevant.filter((e) => e.type === 'security.blocked').length,
    approvedActions: relevant.filter((e) => e.type === 'tool.executed').length,
    duplicatesPrevented: relevant.filter((e) => e.type.includes('deduplicated')).length,
    peakConcurrency: Number(end?.data.peakConcurrency || 0),
    elapsedMs: end?.data.elapsedMs ? Number(end.data.elapsedMs) : start ? Math.max(0, Date.now() - Date.parse(start.timestamp)) : 0,
    agentTurns,
  }
}
