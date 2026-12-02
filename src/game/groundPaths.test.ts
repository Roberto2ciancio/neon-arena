import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import type { CollisionObstacle } from './collision'
import { GroundPaths } from './groundPaths'
import { createDoorSolid, createNavigation, createStaticSolids, getMapStructures, getMapUnderground } from './mapGeometry'
import { MAPS } from './maps'
import { markSolidsChanged } from './solidGrid'
import { advanceWaypoints } from './navigation'
import { GROUND_AREA } from './structures'
import { moveBody, setTerrainPits, STAND_HEIGHT, steerBody } from './world'

const solid = (id: string, x0: number, z0: number, x1: number, z1: number, y0 = 0, y1 = 3): CollisionObstacle => ({ id, box: new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)) })
const at = (x: number, z: number, y = 0) => ({ x, y, z })

/** Cammina seguendo i punti suggeriti, passo corto, senza altre correzioni. */
function walk(paths: GroundPaths, solids: CollisionObstacle[], from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }, radius = 0.5): number {
  const body = { position: new THREE.Vector3(from.x, from.y, from.z), velocityY: 0, grounded: true }
  const out = { x: 0, z: 0 }
  for (let frame = 0; frame < 900; frame += 1) {
    paths.beginFrame(solids)
    const target = paths.next(body.position, to, radius, out) ? out : to
    const direction = new THREE.Vector3(target.x - body.position.x, 0, target.z - body.position.z).normalize()
    moveBody(body, direction.multiplyScalar(4 / 30), 1 / 30, radius, STAND_HEIGHT, solids, 20)
    if (Math.hypot(body.position.x - to.x, body.position.z - to.z) < 1) return frame
  }
  return -1
}

describe('percorsi a terra', () => {
  const out = { x: 0, z: 0 }

  it('a linea libera si va dritti', () => {
    const paths = new GroundPaths([], 20)
    paths.beginFrame([solid('lontano', 10, 10, 12, 12)])
    expect(paths.next(at(0, -8), at(0, 8), 0.5, out)).toBe(false)
  })

  it('aggira un muro lungo e una sacca a U', () => {
    const wall = [solid('muro', -8, -0.2, 8, 0.2)]
    expect(walk(new GroundPaths([], 20), wall, at(0, -6), at(0, 6))).toBeGreaterThan(0)
    const pocket = [...wall, solid('lato-a', -8, -8, -7.6, 0), solid('lato-b', 7.6, -8, 8, 0)]
    expect(walk(new GroundPaths([], 20), pocket, at(0, -2), at(0, 6))).toBeGreaterThan(0)
  })

  it('gradini, solai alti e ostacoli bassi non bloccano', () => {
    const paths = new GroundPaths([], 20)
    paths.beginFrame([solid('cordolo', -8, -0.2, 8, 0.2, 0, 0.3), solid('trave', -8, 1, 8, 2, 2.5, 3)])
    expect(paths.next(at(0, -6), at(0, 6), 0.5, out)).toBe(false)
  })

  it('un ostacolo aggiunto o tolto (porta, torretta) si vede dal frame dopo', () => {
    const solids = [solid('muro', -20, -0.2, -1, 0.2), solid('muro-b', 1, -0.2, 8, 0.2)]
    const paths = new GroundPaths([], 20)
    paths.beginFrame(solids)
    expect(paths.next(at(0, -6), at(0, 6), 0.5, out)).toBe(false)
    solids.push(solid('porta', -1, -0.2, 1, 0.2))
    paths.beginFrame(solids)
    expect(paths.next(at(0, -6), at(0, 6), 0.5, out)).toBe(true)
    solids.pop()
    paths.beginFrame(solids)
    expect(paths.next(at(0, -6), at(0, 6), 0.5, out)).toBe(false)
  })

  it('una sostituzione a parità di numero si vede dopo markSolidsChanged', () => {
    const solids = [solid('muro', -8, -0.2, 8, 0.2)]
    const paths = new GroundPaths([], 20)
    paths.beginFrame(solids)
    expect(paths.next(at(0, -6), at(0, 6), 0.5, out)).toBe(true)
    solids[0] = solid('altrove', 10, 10, 12, 12)
    markSolidsChanged(solids)
    paths.beginFrame(solids)
    expect(paths.next(at(0, -6), at(0, 6), 0.5, out)).toBe(false)
  })

  it('un bersaglio che si sposta poco non fa ricalcolare il campo a chi è lontano', () => {
    const solids = [solid('muro', -16, -0.2, 16, 0.2)]
    const paths = new GroundPaths([], 20)
    let z = 12
    for (let frame = 0; frame < 60; frame += 1) {
      paths.beginFrame(solids)
      paths.next(at(0, -12), at(0, z), 0.5, out)
      z += 0.05
    }
    expect(paths.computed).toBeLessThanOrEqual(4)
    expect(paths.computed).toBeGreaterThan(0)
  })

  it('un boss non prova a infilarsi dove passa uno zombie comune', () => {
    const solids = [solid('muro', -20, -0.2, -0.8, 0.2), solid('muro-b', 0.8, -0.2, 8, 0.2)]
    const paths = new GroundPaths([], 20)
    paths.beginFrame(solids, 4)
    expect(paths.next(at(0, -6), at(0, 6), 0.5, out)).toBe(false)
    expect(paths.next(at(0, -6), at(0, 6), 1.15, out)).toBe(true)
    expect(walk(new GroundPaths([], 20), solids, at(0, -6), at(0, 6), 1.15)).toBeGreaterThan(0)
  })

  it('bersaglio murato o quota diversa: nessun suggerimento, mai un errore', () => {
    const ring = [solid('n', 4, 4, 8, 4.4), solid('s', 4, 7.6, 8, 8), solid('o', 4, 4, 4.4, 8), solid('e', 7.6, 4, 8, 8)]
    const paths = new GroundPaths([], 20)
    paths.beginFrame(ring)
    expect(paths.next(at(-6, 6), at(6, 6), 0.5, out)).toBe(false)
    expect(paths.next(at(-6, 6, 3), at(12, 6), 0.5, out)).toBe(false)
    expect(paths.next(at(-900, 6), at(900, 6), 0.5, out)).toBeTypeOf('boolean')
  })

  it('al massimo i campi del bilancio per frame; chi va allo stesso bersaglio lo condivide', () => {
    const solids = [solid('muro', -8, -0.2, 8, 0.2)]
    const paths = new GroundPaths([], 20)
    paths.beginFrame(solids, 1)
    expect(paths.next(at(0, -6), at(0, 6), 0.5, out)).toBe(true)
    expect(paths.next(at(2, -6), at(0, 6), 0.5, out)).toBe(true)
    expect(paths.next(at(0, 6), at(0, -8), 0.5, out)).toBe(false)
    paths.beginFrame(solids, 1)
    expect(paths.next(at(0, 6), at(0, -8), 0.5, out)).toBe(true)
  })
})

describe('percorsi su tutte le mappe, porte chiuse', () => {
  for (const map of MAPS) {
    it(`${map.name}: dal bordo si arriva a postazioni, partenza ed estrazione`, { timeout: 60000 }, () => {
      const graph = createNavigation(map)
      const solids = [...createStaticSolids(map), ...map.doors.map(createDoorSolid)]
      setTerrainPits(solids, getMapUnderground(map).pits)
      const paths = new GroundPaths(getMapStructures(map).areas, map.arenaLimit)
      const goals = [...map.stations.filter((station) => !station.premium), { id: 'partenza', ...map.playerSpawn, y: 0 }, { id: 'estrazione', ...map.extraction, y: 0 }]
      const failed: string[] = []
      let total = 0
      const out = { x: 0, z: 0 }
      for (let start = 0; start < 16; start += 1) for (const goal of goals) {
        const angle = (start / 16) * Math.PI * 2
        const radius = map.arenaLimit - 2
        const body = { position: new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius), velocityY: 0, grounded: true }
        // Una partenza dentro un edificio chiuso non esiste in partita.
        const startArea = graph.areaOf(body.position)
        if (startArea !== GROUND_AREA && !map.levels?.some((level) => level.id === startArea && Math.abs(level.y) < 0.1)) continue
        // Stanza chiusa a chiave: in partita lo zombie ne abbatte la porta.
        if (graph.areaOf(goal) !== GROUND_AREA && graph.findPath(body.position, goal, () => false).length === 0) continue
        let waypoints = graph.findPath(body.position, goal, () => false)
        let replan = 0
        let arrived = false
        for (let frame = 0; frame < 30 * 60 && !arrived; frame += 1) {
          replan -= 1 / 30
          if (replan <= 0 && !(graph.isOnStairs(body.position) && waypoints.length > 0)) {
            waypoints = graph.findPath(body.position, goal, () => false)
            replan = 0.5
          }
          advanceWaypoints(body.position, waypoints)
          const target = waypoints[0] ?? goal
          paths.beginFrame(solids)
          const detour = paths.next(body.position, target, 0.42, out)
          const direction = new THREE.Vector3((detour ? out.x : target.x) - body.position.x, 0, (detour ? out.z : target.z) - body.position.z)
          const step = detour ? direction.normalize() : steerBody(body.position, direction, 0.42, STAND_HEIGHT, solids)
          moveBody(body, step.multiplyScalar(4 / 30), 1 / 30, 0.42, STAND_HEIGHT, solids, map.arenaLimit)
          arrived = Math.hypot(goal.x - body.position.x, goal.z - body.position.z) < 1.6 && Math.abs(goal.y - body.position.y) < 1
        }
        total += 1
        if (!arrived) failed.push(`${goal.id}<-${start}@${body.position.toArray().map((value) => value.toFixed(1)).join(',')}`)
      }
      expect(total).toBeGreaterThan(150)
      expect(failed.length / total, failed.join(' ')).toBeLessThanOrEqual(0.03)
    })
  }
})
