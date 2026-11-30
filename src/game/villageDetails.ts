/**
 * Finiture dei borghi: falde in coppi, timpani, comignoli, persiane, zoccoli di pietra e campanile.
 * Solo grafica (le collisioni stanno in `roofs.ts` e nelle definizioni di mappa). Tutto unito per
 * materiale: una chiamata di disegno per coppi, pietra e legno, qualunque sia il numero di case.
 */
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { MapDefinition } from './maps'
import { getRoofShape, ROOF_OVERHANG, ROOF_PITCH } from './roofs'
import type { RoofPlan } from './roofs'
import { FLOOR_HEIGHT, WALL_THICKNESS } from './structures'
import type { BuildingDefinition, ExpandedStructures, Side } from './structures'

/** Metri coperti da una ripetizione della texture dei coppi. */
export const ROOF_TILE = 2.2
const PLINTH_HEIGHT = 0.7
const DOOR_HALF = 1

export interface VillageMaterials {
  tiles: THREE.Material
  stone: THREE.Material
  wood: THREE.Material
}

export function getRoofPlan(building: BuildingDefinition): RoofPlan {
  return { x: building.x, z: building.z, width: building.width, depth: building.depth, baseY: building.floors * FLOOR_HEIGHT }
}

/** UV in metri presi dalla posizione: i pezzi vicini continuano la stessa trama. */
export function applyWorldUv(geometry: THREE.BufferGeometry, tile: number): void {
  const position = geometry.getAttribute('position')
  const normal = geometry.getAttribute('normal')
  const uv = new Float32Array(position.count * 2)
  for (let index = 0; index < position.count; index += 1) {
    const nx = normal.getX(index)
    const ny = normal.getY(index)
    const nz = normal.getZ(index)
    const x = position.getX(index)
    const z = position.getZ(index)
    const flat = Math.abs(ny) > Math.max(Math.abs(nx), Math.abs(nz))
    uv[index * 2] = (flat ? x : Math.abs(nx) > Math.abs(nz) ? -Math.sign(nx) * z : Math.sign(nz) * x) / tile
    uv[index * 2 + 1] = (flat ? -z : position.getY(index)) / tile
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
}

function box(width: number, height: number, depth: number, x: number, y: number, z: number): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(width, height, depth)
  geometry.translate(x, y, z)
  return geometry
}

/** Porta nel mondo un pezzo costruito attorno all'origine con il colmo lungo x. */
function placeRoofPart(geometry: THREE.BufferGeometry, building: BuildingDefinition, alongX: boolean): THREE.BufferGeometry {
  if (!alongX) geometry.rotateY(Math.PI / 2)
  return place(geometry, building)
}

function place(geometry: THREE.BufferGeometry, footprint: { x: number; z: number; rotation?: number }): THREE.BufferGeometry {
  if (footprint.rotation) geometry.rotateY(footprint.rotation)
  geometry.translate(footprint.x, 0, footprint.z)
  return geometry
}

/** Due falde di coppi; con `wood` il tavolato che si vede dalla soffitta. */
export function createRoofSlabs(building: BuildingDefinition, part: 'tiles' | 'wood'): THREE.BufferGeometry[] {
  const shape = getRoofShape(getRoofPlan(building))
  const angle = Math.atan(ROOF_PITCH)
  const run = shape.halfSpan + ROOF_OVERHANG
  const length = (run / Math.cos(angle))
  const thickness = part === 'tiles' ? 0.12 : 0.05
  return [0, Math.PI].map((flip) => {
    const width = (shape.halfLength + ROOF_OVERHANG * (part === 'tiles' ? 1 : 0.9)) * 2
    const slab = new THREE.BoxGeometry(width, thickness, length)
    const uv = slab.getAttribute('uv')
    for (let index = 0; index < uv.count; index += 1) uv.setXY(index, uv.getX(index) * width / ROOF_TILE, uv.getY(index) * length / ROOF_TILE)
    // La faccia superiore poggia sulla retta gronda–colmo; il tavolato sta appena sotto.
    slab.translate(0, part === 'tiles' ? thickness / 2 : -thickness / 2, length / 2)
    slab.rotateX(angle)
    slab.translate(0, shape.ridgeY, 0)
    slab.rotateY(flip)
    return placeRoofPart(slab, building, shape.alongX)
  })
}

/** Triangoli di muro ai due capi del tetto. */
export function createGables(building: BuildingDefinition): THREE.BufferGeometry[] {
  const roof = getRoofShape(getRoofPlan(building))
  return [-1, 1].map((side) => {
    const profile = new THREE.Shape([new THREE.Vector2(-roof.halfSpan, 0), new THREE.Vector2(roof.halfSpan, 0), new THREE.Vector2(0, roof.ridgeY - roof.eavesY)])
    const geometry = new THREE.ExtrudeGeometry(profile, { depth: WALL_THICKNESS, bevelEnabled: false })
    geometry.rotateY(Math.PI / 2)
    geometry.translate(side > 0 ? roof.halfLength - WALL_THICKNESS : -roof.halfLength, roof.eavesY, 0)
    // ExtrudeGeometry non ha indici: servono per unirla alle scatole.
    geometry.setIndex(Array.from({ length: geometry.getAttribute('position').count }, (_, index) => index))
    return placeRoofPart(geometry, building, roof.alongX)
  })
}

function createChimney(building: BuildingDefinition): THREE.BufferGeometry[] {
  const roof = getRoofShape(getRoofPlan(building))
  const across = roof.halfSpan * 0.45
  const along = roof.halfLength * (building.x > 0 ? 0.5 : -0.5)
  const y = roof.ridgeY - across * ROOF_PITCH
  return [box(0.6, 1.5, 0.6, along, y + 0.35, across), box(0.8, 0.12, 0.8, along, y + 1.1, across)].map((geometry) => placeRoofPart(geometry, building, roof.alongX))
}

const SIDES: readonly Side[] = ['north', 'south', 'east', 'west']

/** Zoccolo di pietra sporgente, interrotto alle porte. */
export function createPlinth(building: BuildingDefinition): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = []
  for (const side of SIDES) {
    const alongX = side === 'north' || side === 'south'
    const half = (alongX ? building.width : building.depth) / 2 + (alongX ? 0.06 : 0)
    const out = ((alongX ? building.depth : building.width) / 2 + 0.03) * (side === 'south' || side === 'east' ? 1 : -1)
    const spans: [number, number][] = building.doors.includes(side) ? [[-half, -DOOR_HALF], [DOOR_HALF, half]] : [[-half, half]]
    for (const [from, to] of spans) {
      const geometry = alongX ? box(to - from, PLINTH_HEIGHT, 0.06, (from + to) / 2, PLINTH_HEIGHT / 2, out) : box(0.06, PLINTH_HEIGHT, to - from, out, PLINTH_HEIGHT / 2, (from + to) / 2)
      parts.push(place(geometry, building))
    }
  }
  return parts
}

/** Marcapiani di pietra: coprono il bordo dei solai fra un piano e l'altro. */
export function createStringCourses(building: BuildingDefinition): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = []
  for (let level = 1; level <= building.floors; level += 1) {
    const y = level * FLOOR_HEIGHT - 0.12
    for (const side of [-1, 1]) {
      parts.push(place(box(building.width + 0.16, 0.34, 0.08, 0, y, side * (building.depth / 2 + 0.04)), building))
      parts.push(place(box(0.08, 0.34, building.depth, side * (building.width / 2 + 0.04), y, 0), building))
    }
  }
  return parts
}

/** Persiane accanto alle finestre: alcune mancano, altre sono rimaste storte. */
export function createShutters(building: BuildingDefinition, structures: ExpandedStructures): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = []
  structures.windows.filter((window) => window.buildingId === building.id).forEach((window, index) => {
    const alongX = window.axis === 'x'
    const along = alongX ? window.x - building.x : window.z - building.z
    const across = alongX ? window.z - building.z : window.x - building.x
    const side: Side = alongX ? (across > 0 ? 'south' : 'north') : (across > 0 ? 'east' : 'west')
    const half = (alongX ? building.width : building.depth) / 2
    const face = (alongX ? building.depth : building.width) / 2 + 0.05
    for (const direction of [-1, 1]) {
      const center = along + direction * (window.width / 2 + 0.35)
      const chance = Math.abs(Math.sin(index * 12.9898 + direction * 78.233 + building.x) * 43758.5453) % 1
      const overDoor = window.y < FLOOR_HEIGHT && building.doors.includes(side) && Math.abs(center) < DOOR_HALF + 0.4
      if (chance < 0.18 || overDoor || Math.abs(center) > half - 0.35) continue
      const panel = new THREE.BoxGeometry(0.62, window.height, 0.05)
      const slats = Array.from({ length: 7 }, (_, slat) => box(0.5, 0.03, 0.03, 0, -window.height / 2 + (slat + 1) * window.height / 8, 0.035))
      const shutter = mergeGeometries([panel, ...slats])!
      if (chance > 0.84) shutter.rotateZ(direction * 0.13)
      if (side === 'north') shutter.rotateY(Math.PI)
      if (side === 'east') shutter.rotateY(Math.PI / 2)
      if (side === 'west') shutter.rotateY(-Math.PI / 2)
      const out = Math.sign(across) * face
      shutter.translate(alongX ? center : out, window.y, alongX ? out : center)
      parts.push(place(shutter, building))
    }
  })
  return parts
}

/** Campanile: canna di pietra, cella aperta con la campana, cuspide di coppi. */
function createBelfry(definition: { x: number; z: number; width: number; height: number; depth: number; rotation?: number }): Record<keyof VillageMaterials, THREE.BufferGeometry[]> {
  const { width, depth, height } = definition
  const shaft = height - 4.4
  const stone = [box(width, shaft, depth, 0, shaft / 2, 0), box(width + 0.3, 0.25, depth + 0.3, 0, shaft, 0), box(width + 0.3, 0.3, depth + 0.3, 0, shaft + 2.6, 0)]
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) stone.push(box(0.6, 2.5, 0.6, sx * (width / 2 - 0.3), shaft + 1.25, sz * (depth / 2 - 0.3)))
  const spire = new THREE.ConeGeometry((width + 0.5) * Math.SQRT1_2, 1.7, 4)
  spire.rotateY(Math.PI / 4)
  spire.translate(0, shaft + 2.75 + 0.85, 0)
  const bell = new THREE.CylinderGeometry(0.2, 0.5, 0.8, 10)
  bell.translate(0, shaft + 1.5, 0)
  const result = { stone, tiles: [spire], wood: [bell, box(width, 0.16, 0.16, 0, shaft + 2.1, 0)] }
  for (const parts of Object.values(result)) for (const part of parts) place(part, definition)
  return result
}

/** Aggiunge le finiture alla mappa; nessun effetto sulle mappe senza tetti a falde. */
export function addVillageDetails(group: THREE.Group, map: MapDefinition, structures: ExpandedStructures, materials: VillageMaterials): void {
  const parts: Record<keyof VillageMaterials, THREE.BufferGeometry[]> = { tiles: [], stone: [], wood: [] }
  for (const building of map.buildings) {
    if (building.roof === 'gable') {
      parts.tiles.push(...createRoofSlabs(building, 'tiles'))
      parts.wood.push(...createRoofSlabs(building, 'wood'))
      parts.stone.push(...createChimney(building), ...createStringCourses(building))
    }
    if (building.style === 'plaster') {
      parts.stone.push(...createPlinth(building))
      // Le finestre sono nel sistema dritto dell'edificio: la rotazione la mette `place`.
      parts.wood.push(...createShutters(building, structures))
    }
  }
  for (const obstacle of map.obstacles) {
    if (obstacle.style !== 'belfry') continue
    const belfry = createBelfry(obstacle)
    for (const key of ['tiles', 'stone', 'wood'] as const) parts[key].push(...belfry[key])
  }
  for (const key of ['tiles', 'stone', 'wood'] as const) {
    if (parts[key].length === 0) continue
    if (key === 'stone') for (const geometry of parts.stone) applyWorldUv(geometry, 2.4)
    const merged = mergeGeometries(parts[key], false)
    for (const geometry of parts[key]) geometry.dispose()
    if (!merged) continue
    const mesh = new THREE.Mesh(merged, materials[key])
    mesh.castShadow = key !== 'wood'
    mesh.receiveShadow = true
    mesh.name = `village-${key}`
    group.add(mesh)
  }
}
