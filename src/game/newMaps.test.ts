import { isOutsideFootprint } from './orientation'
import { describe, expect, it } from 'vitest'
import { createNavigation, getMapUnderground } from './mapGeometry'
import { MAPS } from './maps'
import type { MapDefinition } from './maps'
import { getColorGrade } from './colorGrading'
import { getLoreForMap } from './lore'
import { GROUND_AREA } from './structures'

/** Mappe della tappa 4: progettate per l'horror, con sotterraneo, porte e missione principale. */
const NEW_MAP_IDS = ['ospedale-sr', 'borgo-cava', 'ostia-lido']

function newMaps(): MapDefinition[] {
  return NEW_MAP_IDS.map((id) => {
    const map = MAPS.find((candidate) => candidate.id === id)
    expect(map, `${id} non è in MAPS`).toBeDefined()
    return map!
  })
}

describe('mappe nuove della tappa 4', () => {
  it('sono registrate con correzione colore, lore e missione principale', () => {
    for (const map of newMaps()) {
      expect(getColorGrade(map.id)).toBeDefined()
      expect(getLoreForMap(map.id)).toHaveLength(3)
      expect(map.quest?.length ?? 0).toBeGreaterThanOrEqual(3)
      expect(map.doors.length).toBeGreaterThanOrEqual(3)
      expect(map.underground?.length ?? 0).toBeGreaterThanOrEqual(1)
      expect(map.props?.length ?? 0).toBeGreaterThanOrEqual(12)
    }
  })

  it('a porte chiuse si raggiunge ogni postazione non premium e ogni piano senza porta', () => {
    for (const map of newMaps()) {
      const navigation = createNavigation(map)
      const start = { x: map.playerSpawn.x, y: 0, z: map.playerSpawn.z }
      for (const station of map.stations.filter((candidate) => !candidate.premium)) {
        const target = { x: station.x, y: station.y, z: station.z }
        expect(navigation.areaHeightOf(target), `${station.id} non poggia su un piano`).toBeCloseTo(station.y, 1)
        const reachable = navigation.areaOf(target) === GROUND_AREA || navigation.findPath(start, target, () => false).length > 0
        expect(reachable, `${station.id} irraggiungibile a porte chiuse`).toBe(true)
      }
    }
  })

  it('i punti della missione stanno su un piano raggiungibile', () => {
    for (const map of newMaps()) {
      const navigation = createNavigation(map)
      const start = { x: map.playerSpawn.x, y: 0, z: map.playerSpawn.z }
      for (const point of map.quest ?? []) {
        expect(navigation.areaHeightOf(point), point.id).toBeCloseTo(point.y, 1)
        expect(navigation.areaOf(point) === GROUND_AREA || navigation.findPath(start, point).length > 0, point.id).toBe(true)
      }
    }
  })

  it('gli oggetti di scena non coprono postazioni, porte, scale ed estrazione', () => {
    for (const map of newMaps()) {
      const openings = getMapUnderground(map).openings
      const spots = [...map.stations, ...map.doors, map.extraction, map.playerSpawn, ...(map.generator ? [map.generator] : [])]
      for (const prop of map.props ?? []) {
        for (const spot of spots) expect(Math.hypot(prop.x - spot.x, prop.z - spot.z), `${prop.kind} su ${'id' in spot ? spot.id : 'punto'}`).toBeGreaterThanOrEqual(1.4)
        for (const box of map.obstacles) expect(!isOutsideFootprint(box, prop.x, prop.z, 0.2) && (prop.y ?? 0) >= 0 && (prop.y ?? 0) < box.height, `${prop.kind} dentro ${box.id}`).toBe(false)
        for (const o of openings) expect(prop.x > o.minX - 0.5 && prop.x < o.maxX + 0.5 && prop.z > o.minZ - 0.5 && prop.z < o.maxZ + 0.5).toBe(false)
      }
    }
  })
})
