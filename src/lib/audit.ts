import type { AuditEvent } from '../types'

let database: Promise<IDBDatabase> | undefined
let storageFailure: string | null = null

function db() {
  if (!database) database = new Promise((resolve, reject) => {
    const request = indexedDB.open('agent-inspector-audit', 1)
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore('events', { keyPath: 'id' })
      store.createIndex('timestamp', 'timestamp')
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  return database
}

export async function persistEvent(event: AuditEvent) {
  try {
    const database = await db()
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction('events', 'readwrite')
      transaction.objectStore('events').put(event)
      const count = transaction.objectStore('events').count()
      count.onsuccess = () => {
        let excess = count.result - 5000
        if (excess <= 0) return
        const cursor = transaction.objectStore('events').index('timestamp').openCursor()
        cursor.onsuccess = () => {
          if (cursor.result && excess-- > 0) { cursor.result.delete(); cursor.result.continue() }
        }
      }
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error)
      transaction.onabort = () => reject(transaction.error)
    })
  } catch {
    storageFailure = 'Persistent audit storage is unavailable. Events remain in memory; export before closing.'
  }
}

export async function readAudit(): Promise<AuditEvent[]> {
  try {
    const database = await db()
    return await new Promise((resolve, reject) => {
      const request = database.transaction('events').objectStore('events').index('timestamp').getAll()
      request.onsuccess = () => resolve(request.result as AuditEvent[])
      request.onerror = () => reject(request.error)
    })
  } catch {
    storageFailure = 'Persistent audit storage is unavailable. Export the in-memory audit before closing.'
    return []
  }
}

export const getAuditStorageFailure = () => storageFailure

export function downloadJson(filename: string, value: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
