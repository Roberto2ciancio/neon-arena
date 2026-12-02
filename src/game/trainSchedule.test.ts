import { describe, expect, it } from 'vitest'
import { OSTIA_LIDO } from './maps'
import { insideTrain, isLethal, trainStateAt, trainTimings } from './trainSchedule'
import type { TrainLine } from './trainSchedule'

const line: TrainLine = {
  tracks: [{ id: 'a', z: -16, direction: -1 }, { id: 'b', z: -28, direction: 1 }],
  length: 108, width: 2.83, period: 150, firstAt: 40, dwell: 20, entrySpeed: 15, departAcceleration: 0.9, reach: 154,
}

describe('orario dei treni', () => {
  it('prima del primo arrivo non c’è nessun treno', () => {
    expect(trainStateAt(line, 39.9)).toBeNull()
  })

  it('entra dal lato giusto, frena fino a fermarsi al centro e sosta a porte aperte', () => {
    const timings = trainTimings(line)
    const start = trainStateAt(line, 40)!
    expect(start.phase).toBe('arriving')
    // Binario a, verso −X: compare dal lato +X.
    expect(start.center).toBeCloseTo(154, 5)
    expect(start.speed).toBeCloseTo(-15, 5)
    const almost = trainStateAt(line, 40 + timings.arrive - 0.01)!
    expect(Math.abs(almost.center)).toBeLessThan(0.01)
    const stop = trainStateAt(line, 40 + timings.arrive + 10)!
    expect(stop.phase).toBe('dwelling')
    expect(stop.center).toBe(0)
    expect(stop.doors).toBe(1)
    expect(trainStateAt(line, 40 + timings.arrive + 0.5)!.doors).toBe(0)
  })

  it('riparte nello stesso verso, sparisce oltre il confine e il seguente usa l’altro binario', () => {
    const timings = trainTimings(line)
    const leaving = trainStateAt(line, 40 + timings.arrive + timings.dwell + 5)!
    expect(leaving.phase).toBe('departing')
    expect(leaving.center).toBeLessThan(0)
    expect(trainStateAt(line, 40 + timings.total + 0.1)).toBeNull()
    const next = trainStateAt(line, 40 + line.period + 1)!
    expect(next.track.id).toBe('b')
    expect(next.center).toBeLessThan(-130)
    expect(timings.total).toBeLessThan(line.period)
  })

  it('travolge chi è sul binario solo mentre il treno corre', () => {
    const moving = trainStateAt(line, 45)!
    expect(isLethal(moving)).toBe(true)
    expect(insideTrain(line, moving, moving.center + 50, 0, -16.5)).toBe(true)
    expect(insideTrain(line, moving, moving.center, 0.75, -10)).toBe(false)
    const timings = trainTimings(line)
    expect(isLethal(trainStateAt(line, 40 + timings.arrive + 5)!)).toBe(false)
  })
})

describe('treni di Ostia Lido', () => {
  it('corrono sui binari fra le banchine, oltre il confine, e la sosta sta dentro l’area', () => {
    const trains = OSTIA_LIDO.trains!
    expect(trains.tracks.map((track) => track.z).sort((a, b) => a - b)).toEqual([-28.125, -16])
    expect(trains.reach - trains.length / 2).toBeGreaterThan(OSTIA_LIDO.arenaLimit)
    expect(trains.length / 2).toBeLessThan(OSTIA_LIDO.arenaLimit)
    expect(trainTimings(trains).total).toBeLessThan(trains.period)
  })
})
