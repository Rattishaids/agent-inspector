import type { Agent, Capability } from '../types'
import type { Actor, Task } from './contracts'

export function validateDAG(tasks: Task[]) {
  if (tasks.length > 24) throw new Error('Task DAG exceeds the 24-task limit.')
  const ids = new Set(tasks.map((t) => t.id))
  if (ids.size !== tasks.length) throw new Error('Duplicate task ID.')
  const visiting = new Set<string>(), visited = new Set<string>()
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const visit = (id: string) => {
    if (visiting.has(id)) throw new Error('Task DAG contains a cycle.')
    if (visited.has(id)) return
    visiting.add(id)
    for (const dep of byId.get(id)!.dependencies) {
      if (!ids.has(dep)) throw new Error(`Missing dependency ${dep}.`)
      visit(dep)
    }
    visiting.delete(id); visited.add(id)
  }
  tasks.forEach((t) => visit(t.id))
  return tasks
}

export function assignAgent(agents: Agent[], actors: Record<string, Actor>, capability: Capability, preferred?: string) {
  return agents.filter((a) => !['quarantined', 'revoked'].includes(a.status) && a.capabilities.includes(capability))
    .filter((a) => !actors[a.id] || actors[a.id].turns < actors[a.id].maxTurns && actors[a.id].tokenEstimate < actors[a.id].maxTokens)
    .sort((a, b) => {
      const load = (id: string) => (actors[id]?.taskQueue.length || 0) * 10 + (actors[id]?.turns || 0)
      return (a.id === preferred ? -5 : 0) - (b.id === preferred ? -5 : 0) + load(a.id) - load(b.id) || a.id.localeCompare(b.id)
    })[0]
}

export function readyTasks(tasks: Task[]) {
  const completed = new Set(tasks.filter((t) => t.status === 'completed').map((t) => t.id))
  return tasks.filter((t) => ['queued', 'waiting'].includes(t.status) && t.dependencies.every((d) => completed.has(d)))
    .sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id))
}

export const taskKey = (task: Pick<Task, 'title' | 'capability' | 'dependencies'>) => JSON.stringify([task.title.trim().toLowerCase().replace(/\s+/g, ' '), task.capability, [...task.dependencies].sort()])
