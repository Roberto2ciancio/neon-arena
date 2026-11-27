import { describe, expect, it } from 'vitest'
import { DynamicResolution } from './dynamicResolution'

/** Simula `seconds` secondi di frame da `frameMs` a partire da `start` ms; restituisce i cambi e l'ora finale. */
function run(resolution: DynamicResolution, frameMs: number, seconds: number, start = 0): { changes: number[]; end: number } {
  const changes: number[] = []
  let now = start
  const end = start + seconds * 1000
  while (now < end) {
    now += frameMs
    const next = resolution.sample(frameMs, now)
    if (next !== null) changes.push(next)
  }
  return { changes, end: now }
}

describe('risoluzione dinamica', () => {
  it('parte dal massimo limitato dal devicePixelRatio', () => {
    expect(new DynamicResolution({ min: 0.7, max: 1.5 }, 1.25).pixelRatio).toBe(1.25)
    expect(new DynamicResolution({ min: 0.7, max: 1 }, 2).pixelRatio).toBe(1)
  })

  it('con frame lenti per un secondo scende di un passo da 0,05', () => {
    const resolution = new DynamicResolution({ min: 0.7, max: 1 }, 1)
    const { changes } = run(resolution, 25, 1.05)
    expect(changes).toEqual([0.95])
  })

  it('non scende mai sotto il minimo', () => {
    const resolution = new DynamicResolution({ min: 0.7, max: 1 }, 1)
    run(resolution, 40, 30)
    expect(resolution.pixelRatio).toBeCloseTo(0.7, 5)
  })

  it('con frame veloci per due secondi risale di un passo, mai oltre il massimo', () => {
    const resolution = new DynamicResolution({ min: 0.7, max: 1 }, 1)
    const slow = run(resolution, 25, 3.2)
    expect(resolution.pixelRatio).toBeCloseTo(0.85, 5)
    const fast = run(resolution, 12, 2.1, slow.end)
    expect(fast.changes).toHaveLength(1)
    expect(fast.changes[0]).toBeCloseTo(0.9, 5)
    run(resolution, 12, 60, fast.end)
    expect(resolution.pixelRatio).toBeCloseTo(1, 5)
  })

  it('fra 15 e 18 ms non cambia (isteresi)', () => {
    const resolution = new DynamicResolution({ min: 0.7, max: 1 }, 1)
    run(resolution, 25, 1.05)
    const { changes } = run(resolution, 16.5, 10, 1050)
    expect(changes).toEqual([])
  })

  it('ignora un frame isolato oltre 250 ms (ritorno da scheda in secondo piano o pausa)', () => {
    const resolution = new DynamicResolution({ min: 0.7, max: 1 }, 1)
    let now = 0
    for (let round = 0; round < 10; round += 1) {
      for (let frame = 0; frame < 60; frame += 1) {
        now += 16
        expect(resolution.sample(16, now)).toBeNull()
      }
      now += 5000
      expect(resolution.sample(5000, now)).toBeNull()
    }
    expect(resolution.pixelRatio).toBe(1)
  })

  it('una serie di frame lentissimi conta: su un PC molto lento la risoluzione scende', () => {
    const resolution = new DynamicResolution({ min: 0.7, max: 1 }, 1)
    run(resolution, 400, 30)
    expect(resolution.pixelRatio).toBeCloseTo(0.7, 5)
  })

  it('dopo un cambio attende un secondo prima del successivo', () => {
    const resolution = new DynamicResolution({ min: 0.5, max: 1 }, 1)
    const { changes } = run(resolution, 60, 2.2)
    expect(changes).toHaveLength(2)
  })

  it('reset riporta al massimo del nuovo intervallo', () => {
    const resolution = new DynamicResolution({ min: 0.7, max: 1 }, 1.5)
    run(resolution, 30, 5)
    resolution.reset({ min: 0.85, max: 1.5 })
    expect(resolution.pixelRatio).toBe(1.5)
    resolution.reset()
    expect(resolution.pixelRatio).toBe(1.5)
  })
})
