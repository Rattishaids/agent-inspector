export class BoundedScheduler {
  private running = 0
  private queue: Array<() => void> = []
  peakConcurrency = 0
  private concurrency: number
  private readonly maxQueue: number

  constructor(concurrency: number, maxQueue = 24) {
    if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 3) throw new Error('Concurrency must be between 1 and 3.')
    this.concurrency = concurrency
    this.maxQueue = maxQueue
  }

  setConcurrency(concurrency: number) {
    if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 3) throw new Error('Concurrency must be between 1 and 3.')
    this.concurrency = concurrency
    this.drain()
  }

  run<T>(task: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    if (signal?.aborted) return Promise.reject(new Error('Mission cancelled.'))
    if (this.queue.length >= this.maxQueue) return Promise.reject(new Error('Scheduler queue is full.'))
    return new Promise<T>((resolve, reject) => {
      const start = () => {
        signal?.removeEventListener('abort', onAbort)
        if (signal?.aborted) { reject(new Error('Mission cancelled.')); this.drain(); return }
        this.running++
        this.peakConcurrency = Math.max(this.peakConcurrency, this.running)
        Promise.resolve().then(task).then(resolve, reject).finally(() => { this.running--; this.drain() })
      }
      const onAbort = () => {
        const index = this.queue.indexOf(start)
        if (index >= 0) this.queue.splice(index, 1)
        reject(new Error('Mission cancelled.'))
      }
      signal?.addEventListener('abort', onAbort, { once: true })
      if (this.running < this.concurrency) start()
      else this.queue.push(start)
    })
  }

  private drain() {
    while (this.running < this.concurrency && this.queue.length) this.queue.shift()!()
  }
}
