import { isOutsideFootprint } from './orientation'
import { describe, expect, it } from 'vitest'
import { animateFlames, BONFIRE, bonfireLightSources, createBonfireBaseGeometry, createFlameGeometry } from './bonfires'
import { getMapUnderground } from './mapGeometry'
import { MAPS } from './maps'
import { placeLampPosts } from './lampPosts'
import { placeDebris } from './worldKit'
import * as THREE from 'three'

describe('falò', () => {
  const maps = MAPS.filter((map) => (map.bonfires?.length ?? 0) > 0)

  it('Borgo Cava ne ha almeno quattro', () => {
    expect(MAPS.find((map) => map.id === 'borgo-cava')?.bonfires?.length ?? 0).toBeGreaterThanOrEqual(4)
  })

  it('mai su punti di gioco, muri, scale, detriti o lampioni', () => {
    for (const map of maps) {
      const spots = [...map.stations, ...map.doors, map.playerSpawn, map.extraction, ...(map.generator ? [map.generator] : [])]
      for (const fire of map.bonfires!) {
        for (const spot of spots) expect(Math.hypot(spot.x - fire.x, spot.z - fire.z)).toBeGreaterThanOrEqual(2)
        for (const box of [...map.obstacles, ...map.buildings]) {
          expect(!isOutsideFootprint(box, fire.x, fire.z, 0.8), box.id).toBe(false)
        }
        for (const o of getMapUnderground(map).openings) expect(fire.x > o.minX - 1 && fire.x < o.maxX + 1 && fire.z > o.minZ - 1 && fire.z < o.maxZ + 1).toBe(false)
        for (const piece of placeDebris(map, 1)) expect(Math.hypot(piece.x - fire.x, piece.z - fire.z)).toBeGreaterThanOrEqual(1.5)
        for (const lamp of placeLampPosts(map)) expect(Math.hypot(lamp.x - fire.x, lamp.z - fire.z)).toBeGreaterThanOrEqual(2.5)
      }
    }
  })

  it('sono sorgenti calde per le luci che seguono il giocatore', () => {
    const [source] = bonfireLightSources([{ x: 3, z: -2 }])
    expect(source!.position).toMatchObject({ x: 3, z: -2 })
    expect(source!.position.y).toBeGreaterThan(0.5)
    expect(source!.color).toBe(BONFIRE.color)
    expect(source!.intensity).toBeGreaterThan(0)
  })

  it('geometrie leggere, basse e con la fiamma che parte da terra', () => {
    for (const [geometry, height] of [[createBonfireBaseGeometry(), 0.6], [createFlameGeometry(), 1.5]] as const) {
      geometry.computeBoundingBox()
      expect(geometry.boundingBox!.min.y).toBeGreaterThanOrEqual(-0.01)
      expect(geometry.boundingBox!.max.y).toBeLessThanOrEqual(height)
      expect(geometry.getAttribute('position').count / 3).toBeLessThan(600)
    }
  })

  it('le fiamme tremolano restando vicine alla loro misura', () => {
    const flames = new THREE.Object3D()
    const heights = [0, 0.1, 0.2, 0.3].map((time) => { animateFlames(flames, time); return flames.scale.y })
    expect(new Set(heights).size).toBe(4)
    for (const height of heights) { expect(height).toBeGreaterThan(0.7); expect(height).toBeLessThan(1.3) }
    expect(() => animateFlames(null, 1)).not.toThrow()
  })
})
