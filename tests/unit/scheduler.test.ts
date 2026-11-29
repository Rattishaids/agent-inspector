import { describe, expect, it } from 'vitest'
import { BoundedScheduler } from '../../src/runtime/scheduler'

describe('Bounded parallel scheduler', () => {
  it('never exceeds the configured number of concurrent tasks', async () => {
    const scheduler = new BoundedScheduler(2)
    let active = 0
    let peak = 0
    const results = await Promise.all(Array.from({ length: 12 }, (_, i) => scheduler.run(async () => {
      active++; peak = Math.max(peak, active)
      await new Promise((resolve) => setTimeout(resolve, 2))
      active--; return i
    })))
    expect(peak).toBe(2)
    expect(results).toEqual(Array.from({ length: 12 }, (_, i) => i))
  })
  it('cancels queued work without starting it', async () => {
    const scheduler = new BoundedScheduler(1)
    let release!: () => void
    const first = scheduler.run(() => new Promise<void>((resolve) => { release = resolve }))
    const controller = new AbortController()
    let started = false
    const second = scheduler.run(async () => { started = true }, controller.signal)
    const rejected = expect(second).rejects.toThrow('cancelled')
    controller.abort(); await rejected
    await Promise.resolve(); release(); await first
    expect(started).toBe(false)
  })
  it('enforces queue size and continues after a task fails', async () => {
    const scheduler = new BoundedScheduler(1, 1)
    let release!: () => void
    const first = scheduler.run(() => new Promise<void>((resolve) => { release = resolve }))
    const second = scheduler.run(async () => { throw new Error('Expected failure') })
    const failure = expect(second).rejects.toThrow('Expected failure')
    await expect(scheduler.run(async () => 3)).rejects.toThrow('full')
    await Promise.resolve(); release(); await first; await failure
    expect(await scheduler.run(async () => 4)).toBe(4)
  })
})
