import { describe, expect, it } from 'vitest'
import { footprintContains } from './collision'
import type { CollisionObstacle } from './collision'
import { MAPS } from './maps'
import { createDoorSolid, createStaticSolids } from './mapGeometry'
import { buildBenchmarkPath, runBenchmark, samplePath } from './benchmark'
import type { BenchmarkHost } from './benchmark'

const RADIUS = 0.3
const EYE = 1.2

/** Il corpo della telecamera (cilindro semplificato a quota busto) non deve stare dentro un solido. */
function blocked(x: number, y: number, z: number, solids: readonly CollisionObstacle[]): boolean {
  return solids.some((solid) => y + EYE >= solid.box.min.y && y + EYE <= solid.box.max.y && footprintContains(solid, x, z, RADIUS))
}

describe('percorso del benchmark', () => {
  for (const map of MAPS) {
    it(`${map.id}: almeno 6 punti, tempi crescenti, nessun segmento dentro i solidi`, () => {
      const path = buildBenchmarkPath(map)
      expect(path.length).toBeGreaterThanOrEqual(6)
      const solids = [...createStaticSolids(map), ...map.doors.map(createDoorSolid)]
      for (let index = 1; index < path.length; index += 1) {
        const a = path[index - 1]!
        const b = path[index]!
        expect(b.t).toBeGreaterThan(a.t)
        const length = Math.hypot(b.x - a.x, b.z - a.z)
        const steps = Math.max(1, Math.ceil(length / 0.25))
        for (let step = 0; step <= steps; step += 1) {
          const f = step / steps
          const x = a.x + (b.x - a.x) * f
          const y = a.y + (b.y - a.y) * f
          const z = a.z + (b.z - a.z) * f
          expect(blocked(x, y, z, solids), `${map.id} segmento ${index} a (${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)})`).toBe(false)
          expect(Math.abs(x)).toBeLessThanOrEqual(map.arenaLimit)
          expect(Math.abs(z)).toBeLessThanOrEqual(map.arenaLimit)
        }
      }
    })
  }

  it('su METRO 7 scende nel mezzanino', () => {
    const metro = MAPS.find((map) => map.id === 'metro-07')!
    const path = buildBenchmarkPath(metro)
    expect(path.some((point) => Math.abs(point.y + 4.2) < 0.3)).toBe(true)
  })
})

describe('esecuzione del benchmark', () => {
  it('interpola il percorso e riparte dall’inizio quando finisce', () => {
    const path = [
      { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, t: 0 },
      { x: 10, y: 0, z: 0, yaw: 1, pitch: 0, t: 2 },
    ]
    expect(samplePath(path, 1)).toMatchObject({ x: 5, z: 0 })
    expect(samplePath(path, 3).x).toBeCloseTo(5, 5)
    expect(samplePath(path, 2).x).toBeCloseTo(0, 5)
    expect(samplePath([path[0]!], 5)).toMatchObject({ x: 0, z: 0 })
  })

  it('gira ogni mappa: avvio, percorso, zombie a metà, risultati e ritorno al menu', async () => {
    const calls: string[] = []
    let now = 0
    let places = 0
    let spawned = 0
    const host: BenchmarkHost = {
      startMap: (map, quality) => calls.push(`start:${map.id}:${quality}`),
      place: () => { places += 1 },
      spawn: (count) => { spawned += count },
      frameSummary: () => ({ averageFps: 60, lowFps1: 50, p95Ms: 17, maxMs: 20 }),
      resetFrames: () => calls.push('reset'),
      renderInfo: () => ({ calls: 120, triangles: 50000, pixelRatio: 0.9 }),
      stop: () => calls.push('stop'),
      nextFrame: async () => (now += 16),
      userAgent: 'test',
    }
    const maps = MAPS.filter((map) => map.id === 'station-13' || map.id === 'metro-07')
    const results = await runBenchmark(host, maps, 'medium', 2)
    expect(results.map((result) => result.mapId)).toEqual(['station-13', 'metro-07'])
    expect(calls).toEqual(['start:station-13:medium', 'reset', 'stop', 'start:metro-07:medium', 'reset', 'stop'])
    expect(spawned).toBe(48)
    expect(places).toBeGreaterThan(200)
    expect(results[0]).toMatchObject({ quality: 'medium', seconds: 2, drawCallsMax: 120, trianglesMax: 50000, userAgent: 'test' })
    expect(results[0]!.renderScaleAverage).toBeCloseTo(0.9, 5)
    expect(results[0]!.summary.p95Ms).toBe(17)
    expect(results[0]!.shaderCompileMs).toBeGreaterThan(0)
  })
})
