import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { createSolid } from './collision'
import { createStaticSolids, getMapStructures } from './mapGeometry'
import { BORGO_CAVA } from './maps'
import { fromFootprint } from './orientation'
import { ATTIC_WALL, getRoofBoxes, getRoofShape } from './roofs'
import { expandStructures } from './structures'
import { getGroundHeight, hasHeadroom, moveBody, STAND_HEIGHT } from './world'

const plan = { x: 2, z: -3, width: 10, depth: 8, baseY: 3.2 }

describe('tetti a falde', () => {
  it('il colmo corre sul lato lungo e le falde coprono tutta la pianta', () => {
    const shape = getRoofShape(plan)
    expect(shape.alongX).toBe(true)
    expect(shape.ridgeY).toBeGreaterThan(shape.eavesY + 1)
    const solids = getRoofBoxes(plan).map((box, index) => createSolid(`r${index}`, ...box.min, ...box.max))
    for (let x = -4.9; x < 5; x += 0.7) for (let z = -3.9; z < 4; z += 0.6) {
      const top = getGroundHeight(plan.x + x, plan.z + z, 50, 0.1, solids)
      expect(top).toBeGreaterThan(shape.eavesY)
      expect(top).toBeLessThanOrEqual(shape.ridgeY + 1e-9)
    }
  })

  it('in soffitta si sta in piedi anche contro i muri', () => {
    const solids = getRoofBoxes(plan).map((box, index) => createSolid(`r${index}`, ...box.min, ...box.max))
    for (const z of [-3.2, 0, 3.2]) expect(hasHeadroom(new THREE.Vector3(plan.x, plan.baseY, plan.z + z), 0.42, STAND_HEIGHT, solids)).toBe(true)
    expect(ATTIC_WALL).toBeGreaterThan(STAND_HEIGHT)
  })

  it('chi atterra su una falda scivola giù fino a terra, su tutti i tetti di Borgo', () => {
    const solids = createStaticSolids(BORGO_CAVA)
    const gables = BORGO_CAVA.buildings.filter((building) => building.roof === 'gable')
    expect(gables.length).toBeGreaterThanOrEqual(5)
    for (const building of gables) for (const [x, z] of [[0, 1], [0, -1], [1.5, 2], [-2, -2]] as const) {
      const spot = fromFootprint(building, x, z)
      const body = { position: new THREE.Vector3(spot.x, 20, spot.z), velocityY: 0, grounded: false }
      for (let frame = 0; frame < 300; frame += 1) moveBody(body, new THREE.Vector3(), 1 / 30, 0.42, STAND_HEIGHT, solids, 39)
      expect(body.position.y, `${building.id} ${x},${z}`).toBeLessThan(building.floors * 3.2 + ATTIC_WALL - 0.5)
    }
  })

  it('piani e collegamenti restano quelli del tetto piano', () => {
    for (const building of BORGO_CAVA.buildings.filter((candidate) => candidate.roof === 'gable')) {
      const flat = expandStructures([{ ...building, roof: undefined }])
      const gable = expandStructures([building])
      expect(gable.areas).toEqual(flat.areas)
      expect(gable.links).toEqual(flat.links)
    }
    expect(getMapStructures(BORGO_CAVA).boxes.some((box) => box.kind === 'roof')).toBe(true)
  })
})
