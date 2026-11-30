import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { createSolid, raycastObstacles, resolveCircleCollisions } from './collision'
import type { CollisionObstacle } from './collision'
import { GroundPaths } from './groundPaths'
import { advanceWaypoints, NavigationGraph } from './navigation'
import { createTurn, fromFootprint, isOutsideFootprint, localX, localZ, toFootprint, worldX, worldZ } from './orientation'
import { createDoorSolid, createStaticSolids, getMapStructures } from './mapGeometry'
import { BORGO_CAVA, buildingDoor } from './maps'
import type { MapDefinition } from './maps'
import { expandStructures, GROUND_AREA } from './structures'
import { findMantleLedge, getCeilingHeight, getGroundHeight, moveBody, STAND_HEIGHT, stepBouncingProjectile } from './world'

const YAW = 0.6
const turn = createTurn(0, 0, YAW)!
const random = (() => { let state = 4711; return () => (state = (state * 16807) % 2147483647) / 2147483647 })()
const spin = (v: THREE.Vector3) => new THREE.Vector3(worldX(turn, v.x, v.z), v.y, worldZ(turn, v.x, v.z))

/** Lo stesso mondo, dritto e ruotato. */
const straight: CollisionObstacle[] = []
const turned: CollisionObstacle[] = []
for (let index = 0; index < 60; index += 1) {
  const x = (random() - 0.5) * 34
  const z = (random() - 0.5) * 34
  const y = random() < 0.3 ? 2.4 : 0
  const rect = [x, y, z, x + 0.3 + random() * 4, y + 0.3 + random() * 3, z + 0.3 + random() * 4] as const
  straight.push(createSolid(`s${index}`, ...rect))
  turned.push(createSolid(`s${index}`, ...rect, turn))
}

describe('rotazioni', () => {
  it('andata e ritorno, stesso verso di Object3D.rotation.y', () => {
    const object = new THREE.Object3D()
    object.rotation.y = YAW
    object.updateMatrixWorld()
    const expected = new THREE.Vector3(3, 0, 2).applyMatrix4(object.matrixWorld)
    expect(worldX(turn, 3, 2)).toBeCloseTo(expected.x, 9)
    expect(worldZ(turn, 3, 2)).toBeCloseTo(expected.z, 9)
    expect(localX(turn, expected.x, expected.z)).toBeCloseTo(3, 9)
    expect(localZ(turn, expected.x, expected.z)).toBeCloseTo(2, 9)
    const plan = { x: 4, z: -2, width: 2, depth: 6, rotation: YAW }
    const world = fromFootprint(plan, 0.9, 2.9)
    expect(toFootprint(plan, world.x, world.z).z).toBeCloseTo(2.9, 9)
    expect(isOutsideFootprint(plan, world.x, world.z, 0)).toBe(false)
    expect(isOutsideFootprint({ ...plan, rotation: 0 }, world.x, world.z, 0)).toBe(true)
    expect(createTurn(1, 2, 0)).toBeUndefined()
  })

  it('i corpi si muovono nel mondo ruotato come in quello dritto', () => {
    for (let run = 0; run < 60; run += 1) {
      const start = new THREE.Vector3((random() - 0.5) * 30, random() < 0.5 ? 0 : 4, (random() - 0.5) * 30)
      const a = { position: start.clone(), velocityY: 0, grounded: false }
      const b = { position: spin(start), velocityY: 0, grounded: false }
      const angle = random() * Math.PI * 2
      const step = new THREE.Vector3(Math.cos(angle) * 0.14, 0, Math.sin(angle) * 0.14)
      for (let frame = 0; frame < 40; frame += 1) {
        moveBody(a, step, 1 / 30, 0.42, STAND_HEIGHT, straight, 900)
        moveBody(b, spin(step), 1 / 30, 0.42, STAND_HEIGHT, turned, 900)
      }
      expect(b.position.distanceTo(spin(a.position)), `corsa ${run}`).toBeLessThan(1e-6)
      expect(b.grounded).toBe(a.grounded)
    }
  })

  it('raggi, pavimenti, soffitti, bordi e cerchi coincidono', () => {
    for (let run = 0; run < 400; run += 1) {
      const point = new THREE.Vector3((random() - 0.5) * 34, random() * 4, (random() - 0.5) * 34)
      const direction = new THREE.Vector3(random() - 0.5, (random() - 0.5) * 0.4, random() - 0.5).normalize()
      const there = spin(point)
      const ray = raycastObstacles(point, direction, 20, straight)
      const spun = raycastObstacles(there, spin(direction), 20, turned)
      if (ray === null) expect(spun).toBeNull()
      else expect(spun).toBeCloseTo(ray, 6)
      expect(getGroundHeight(there.x, there.z, there.y, 0.42, turned)).toBe(getGroundHeight(point.x, point.z, point.y, 0.42, straight))
      expect(getCeilingHeight(there.x, there.z, there.y, 0.42, turned)).toBe(getCeilingHeight(point.x, point.z, point.y, 0.42, straight))
      const circle = resolveCircleCollisions(point.clone(), 0.5, straight)
      expect(resolveCircleCollisions(there.clone(), 0.5, turned).distanceTo(spin(circle))).toBeLessThan(1e-6)
    }
    const low = createSolid('cassa', 1, 0, -1, 3, 1, 1, turn)
    expect(findMantleLedge(spin(new THREE.Vector3(0.4, 0, 0)), spin(new THREE.Vector3(1, 0, 0)), 0.42, 0, [low])).toBe(1)
  })

  it('una granata rimbalza via da una parete ruotata senza attraversarla', () => {
    const wall = [createSolid('muro', 2, 0, -20, 2.4, 6, 20, turn)]
    const position = spin(new THREE.Vector3(0, 1, 0))
    const velocity = spin(new THREE.Vector3(9, 2, 4))
    for (let frame = 0; frame < 90; frame += 1) stepBouncingProjectile(position, velocity, 1 / 60, wall)
    expect(localX(turn, position.x, position.z)).toBeLessThan(2)
  })
})

describe('edificio ruotato', () => {
  const house = { id: 'casa', kind: 'building' as const, x: 3, z: -2, width: 11, depth: 11, floors: 2, doors: ['south', 'east'] as const, style: 'brick' as const, rotation: YAW }
  const map: MapDefinition = { ...BORGO_CAVA, id: 'prova-ruotata', buildings: [house], obstacles: [], underground: [], doors: [buildingDoor('porta', house, 'east', 5)], arenaLimit: 30 }

  it('si entra dalla porta e si arriva al tetto', () => {
    const solids = [...createStaticSolids(map), ...map.doors.map(createDoorSolid)]
    const structures = getMapStructures(map)
    const graph = new NavigationGraph(structures.areas, structures.links)
    const paths = new GroundPaths(structures.areas, 30)
    const roof = structures.areas.find((area) => area.id === 'casa-2')!
    const spot = fromFootprint(house, 0, 2)
    const goal = { x: spot.x, y: roof.y, z: spot.z }
    expect(graph.areaOf(goal)).toBe('casa-2')
    const body = { position: new THREE.Vector3(-20, 0, -18), velocityY: 0, grounded: true }
    expect(graph.areaOf(body.position)).toBe(GROUND_AREA)
    const out = { x: 0, z: 0 }
    let waypoints = graph.findPath(body.position, goal, () => false)
    expect(waypoints.length).toBeGreaterThan(0)
    for (let frame = 0; frame < 2400; frame += 1) {
      if (frame % 15 === 0 && !(graph.isOnStairs(body.position) && waypoints.length > 0)) waypoints = graph.findPath(body.position, goal, () => false)
      advanceWaypoints(body.position, waypoints)
      paths.beginFrame(solids)
      const target = paths.next(body.position, waypoints[0] ?? goal, 0.42, out) ? out : waypoints[0] ?? goal
      const step = new THREE.Vector3(target.x - body.position.x, 0, target.z - body.position.z).normalize().multiplyScalar(4 / 30)
      moveBody(body, step, 1 / 30, 0.42, STAND_HEIGHT, solids, 30)
      if (Math.hypot(body.position.x - goal.x, body.position.z - goal.z) < 1 && Math.abs(body.position.y - goal.y) < 0.2) return
    }
    expect.fail(`fermo in ${body.position.toArray().map((v) => v.toFixed(1)).join(',')}`)
  })

  it('la porta chiusa tappa il varco ruotato', () => {
    const solids = createStaticSolids(map)
    const inside = fromFootprint(house, 0, 0)
    const outside = fromFootprint(house, 12, 0)
    const direction = new THREE.Vector3(inside.x - outside.x, 0, inside.z - outside.z).normalize()
    const origin = new THREE.Vector3(outside.x, 1, outside.z)
    expect(raycastObstacles(origin, direction, 10, solids)).toBeNull()
    expect(raycastObstacles(origin, direction, 10, [...solids, createDoorSolid(map.doors[0]!)])).toBeCloseTo(12 - 5.5 - 0.18, 5)
  })

  it('senza rotazione i dati espansi non cambiano', () => {
    const { rotation: _, ...plain } = house
    const flat = expandStructures([plain])
    expect(flat).toEqual(expandStructures([{ ...plain, rotation: 0 }]))
    expect(JSON.stringify(flat)).not.toContain('turn')
  })
})
