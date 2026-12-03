import { isOutsideFootprint } from './orientation'
import { describe, expect, it } from 'vitest'
import { MAPS } from './maps'
import { getMapUnderground } from './mapGeometry'
import { LAMP, pickNearestLights, placeLampPosts } from './lampPosts'

const distance = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z)

describe('lampioni', () => {
  it('ogni mappa ha lampioni distanziati, compreso uno vicino alla partenza', () => {
    for (const map of MAPS) {
      const lamps = placeLampPosts(map)
      expect(lamps.length, map.id).toBeGreaterThanOrEqual(Math.round(map.arenaLimit * 0.3))
      expect(lamps.length, map.id).toBeLessThanOrEqual(Math.round(map.arenaLimit * 0.8))
      for (let a = 0; a < lamps.length; a += 1) {
        for (let b = a + 1; b < lamps.length; b += 1) expect(distance(lamps[a]!, lamps[b]!)).toBeGreaterThanOrEqual(LAMP.spacing - 1e-6)
      }
      expect(Math.min(...lamps.map((lamp) => distance(lamp, map.playerSpawn))), `${map.id}: partenza al buio`).toBeLessThan(14)
    }
  })

  it('mai su postazioni, porte, spawn, estrazione, generatore, ostacoli, edifici o scale', () => {
    for (const map of MAPS) {
      const keepClear = [...map.stations, ...map.doors, map.playerSpawn, map.extraction, ...(map.generator ? [map.generator] : [])]
      const openings = getMapUnderground(map).openings
      for (const lamp of placeLampPosts(map)) {
        expect(Math.abs(lamp.x)).toBeLessThan(map.arenaLimit - 1.5)
        expect(Math.abs(lamp.z)).toBeLessThan(map.arenaLimit - 1.5)
        for (const spot of keepClear) expect(distance(lamp, spot), `${map.id}: lampione su ${'id' in spot ? spot.id : 'punto'}`).toBeGreaterThanOrEqual(LAMP.clearance)
        for (const box of [...map.obstacles, ...map.buildings]) {
          const inside = !isOutsideFootprint(box, lamp.x, lamp.z, 0.5)
          expect(inside, `${map.id}: lampione dentro ${box.id}`).toBe(false)
        }
        for (const o of openings) expect(lamp.x > o.minX - 1 && lamp.x < o.maxX + 1 && lamp.z > o.minZ - 1 && lamp.z < o.maxZ + 1).toBe(false)
      }
    }
  })

  it('è deterministico e alterna luce calda e fredda', () => {
    const lamps = placeLampPosts(MAPS[0])
    expect(placeLampPosts(MAPS[0])).toEqual(lamps)
    expect(new Set(lamps.map((lamp) => lamp.warm))).toEqual(new Set([true, false]))
  })
})

describe('luci che seguono il giocatore', () => {
  const sources = [
    { position: { x: 0, y: 4, z: 0 } },
    { position: { x: 10, y: 4, z: 0 } },
    { position: { x: 3, y: 4, z: 0 } },
    { position: { x: 60, y: 4, z: 0 } },
  ]

  it('sceglie le sorgenti più vicine in ordine, entro la distanza massima', () => {
    expect(pickNearestLights(sources, { x: 1, y: 1.7, z: 0 }, 2, 40)).toEqual([0, 2])
    expect(pickNearestLights(sources, { x: 9, y: 1.7, z: 0 }, 3, 40)).toEqual([1, 2, 0])
    expect(pickNearestLights(sources, { x: 58, y: 1.7, z: 0 }, 2, 10)).toEqual([3])
    expect(pickNearestLights(sources, { x: 0, y: 1.7, z: 0 }, 0, 40)).toEqual([])
  })
})

describe('lampioni e botteghe', () => {
  it('nessun lampione davanti alla vetrina di un negozio', () => {
    for (const map of Object.values(MAPS)) {
      for (const shop of map.shops ?? []) {
        const out = shop.facing === 'east' ? { x: 1, z: 0 } : shop.facing === 'west' ? { x: -1, z: 0 } : shop.facing === 'south' ? { x: 0, z: 1 } : { x: 0, z: -1 }
        for (const lamp of placeLampPosts(map)) {
          const dx = lamp.x - shop.x
          const dz = lamp.z - shop.z
          const front = dx * out.x + dz * out.z
          const along = Math.abs(dx * out.z - dz * out.x)
          expect(front > 0 && front < 4 && along < shop.width / 2 + 0.8, `${map.id}: lampione ${lamp.x},${lamp.z} davanti a ${shop.id}`).toBe(false)
        }
      }
    }
  })
})
