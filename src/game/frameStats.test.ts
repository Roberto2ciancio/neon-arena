import { describe, expect, it } from 'vitest'
import { FrameStats } from './frameStats'

describe('statistiche dei frame', () => {
  it('calcola FPS medi e p95 con frame regolari', () => {
    const stats = new FrameStats()
    for (let index = 0; index < 60; index += 1) stats.push(1000 / 60)
    const summary = stats.summary()
    expect(summary.averageFps).toBeCloseTo(60, 0)
    expect(summary.p95Ms).toBeCloseTo(16.67, 1)
    expect(stats.count).toBe(60)
  })

  it('il peggior 1% dei frame dà gli FPS bassi e il massimo', () => {
    const stats = new FrameStats()
    for (let index = 0; index < 99; index += 1) stats.push(10)
    stats.push(100)
    const summary = stats.summary()
    expect(summary.maxMs).toBe(100)
    expect(summary.lowFps1).toBeCloseTo(10, 5)
  })

  it('oltre la capacità scarta i frame più vecchi', () => {
    const stats = new FrameStats(10)
    for (let index = 0; index < 10; index += 1) stats.push(100)
    for (let index = 0; index < 10; index += 1) stats.push(10)
    expect(stats.count).toBe(10)
    expect(stats.summary().maxMs).toBe(10)
  })

  it('senza frame e dopo reset restituisce zeri', () => {
    const stats = new FrameStats()
    stats.push(20)
    stats.reset()
    expect(stats.count).toBe(0)
    expect(stats.summary()).toEqual({ averageFps: 0, lowFps1: 0, p95Ms: 0, maxMs: 0 })
  })
})
