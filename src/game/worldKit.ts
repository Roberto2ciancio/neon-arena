/**
 * Kit del mondo (tappa 4): pezzi modulari da città in rovina, tutti in un cubo unitario
 * (x, z ∈ [-0,5; 0,5], y ∈ [0; 1]) così da sostituire il cubo negli InstancedMesh delle mappe
 * con le stesse matrici. Le collisioni restano le scatole delle definizioni.
 */
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { MapDefinition } from './maps'
import { getMapUnderground } from './mapGeometry'
import { fromFootprint, isOutsideFootprint } from './orientation'

function seeded(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = state
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const prepared = parts.map((part) => (part.index ? part.toNonIndexed() : part))
  const merged = mergeGeometries(prepared, false)!
  for (const part of [...parts, ...prepared]) part.dispose()
  merged.computeVertexNormals()
  return merged
}

/** Barriera stradale in cemento: profilo new jersey estruso lungo x. */
export function createJerseyBarrierGeometry(): THREE.BufferGeometry {
  const profile = new THREE.Shape([
    new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0.5, 0.08), new THREE.Vector2(0.3, 0.24),
    new THREE.Vector2(0.17, 1), new THREE.Vector2(-0.17, 1), new THREE.Vector2(-0.3, 0.24), new THREE.Vector2(-0.5, 0.08),
  ])
  // Il profilo è disegnato in (z, y): estruso lungo +z e poi ruotato perché la lunghezza vada su x.
  const geometry = new THREE.ExtrudeGeometry(profile, { depth: 1, bevelEnabled: false })
  geometry.translate(0, 0, -0.5)
  geometry.rotateY(Math.PI / 2)
  geometry.computeVertexNormals()
  return geometry
}

/** Muro di cemento con la cima scheggiata (mai più di 0,1 sotto l'altezza della collisione). */
export function createDamagedWallGeometry(seed: number): THREE.BufferGeometry {
  const random = seeded(seed * 7919 + 13)
  const segments = 10
  const geometry = new THREE.BoxGeometry(1, 1, 1, segments, 1, 1)
  geometry.translate(0, 0.5, 0)
  const drops = Array.from({ length: segments + 1 }, () => (random() < 0.45 ? 0.02 + random() * 0.08 : random() * 0.02))
  const position = geometry.getAttribute('position') as THREE.BufferAttribute
  for (let index = 0; index < position.count; index += 1) {
    if (position.getY(index) < 0.99) continue
    const slot = Math.round((position.getX(index) + 0.5) * segments)
    position.setY(index, 1 - drops[slot]!)
  }
  geometry.computeVertexNormals()
  return geometry
}

/** Trama presa dall'altezza: la cima scheggiata non deforma i filari di pietra. */
export function alignWallUv(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const position = geometry.getAttribute('position')
  const normal = geometry.getAttribute('normal')
  const uv = geometry.getAttribute('uv')
  for (let index = 0; index < uv.count; index += 1) {
    if (Math.abs(normal.getY(index)) < 0.5) uv.setY(index, position.getY(index))
  }
  return geometry
}

/** Container marittimo: scocca con nervature verticali sui lati lunghi (±z) e telaio agli spigoli. */
export function createCorrugatedContainerGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  const body = new THREE.BoxGeometry(1, 0.96, 0.94)
  body.translate(0, 0.48, 0)
  parts.push(body)
  const ribs = 12
  for (let rib = 0; rib < ribs; rib += 1) {
    for (const side of [-1, 1]) {
      const geometry = new THREE.BoxGeometry(1 / (ribs * 2.4), 0.9, 0.03)
      geometry.translate(-0.5 + (rib + 0.5) / ribs, 0.48, side * 0.485)
      parts.push(geometry)
    }
  }
  // Telaio: travi sopra e sotto e montanti agli angoli.
  for (const y of [0.02, 0.98]) {
    for (const side of [-1, 1]) {
      const beam = new THREE.BoxGeometry(1, 0.04, 0.06)
      beam.translate(0, y, side * 0.47)
      parts.push(beam)
    }
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.BoxGeometry(0.03, 1, 0.06)
      post.translate(sx * 0.485, 0.5, sz * 0.47)
      parts.push(post)
    }
  }
  return merge(parts)
}

/**
 * Posa un pezzo del kit sopra la scatola di una definizione: i pezzi sono lunghi lungo x,
 * quindi una scatola più profonda che larga ruota di 90° invece di stirare il profilo.
 */
export function kitTransform(target: THREE.Object3D, box: { x: number; z: number; width: number; height: number; depth: number; rotation?: number }): void {
  const alongZ = box.depth > box.width
  target.position.set(box.x, 0, box.z)
  target.rotation.set(0, (alongZ ? Math.PI / 2 : 0) + (box.rotation ?? 0), 0)
  target.scale.set(alongZ ? box.depth : box.width, box.height, alongZ ? box.width : box.depth)
}

export const DEBRIS_KINDS = ['rubble', 'slab', 'bags', 'tire'] as const
export type DebrisKind = (typeof DEBRIS_KINDS)[number]

export interface DebrisPlacement {
  kind: DebrisKind
  x: number
  z: number
  rotation: number
  scale: number
}

/** Distanza minima dai punti di gioco (postazioni, porte, spawn, estrazione, generatore). */
const DEBRIS_CLEARANCE = 1.5

/**
 * Detriti decorativi (nessuna collisione): macerie e lastre lungo i muri degli edifici e degli
 * ostacoli, sacchi e pneumatici sparsi. Deterministico per mappa e seme.
 */
export function placeDebris(map: MapDefinition, seed: number): DebrisPlacement[] {
  const random = seeded(seed * 104729 + map.arenaLimit * 31 + map.id.length)
  const limit = map.arenaLimit - 0.5
  const keepClear = [...map.stations, ...map.doors, ...(map.bonfires ?? []), map.playerSpawn, map.extraction, ...(map.generator ? [map.generator] : [])]
  const boxes = [...map.obstacles, ...map.buildings]
  const openings = getMapUnderground(map).openings
  const target = Math.round(map.arenaLimit * 2.8)
  const placed: DebrisPlacement[] = []
  const free = (x: number, z: number) =>
    Math.abs(x) < limit && Math.abs(z) < limit
    && keepClear.every((spot) => Math.hypot(spot.x - x, spot.z - z) >= DEBRIS_CLEARANCE)
    && boxes.every((box) => isOutsideFootprint(box, x, z, 0.3))
    && openings.every((o) => x <= o.minX - 0.8 || x >= o.maxX + 0.8 || z <= o.minZ - 0.8 || z >= o.maxZ + 0.8)
    && placed.every((piece) => Math.hypot(piece.x - x, piece.z - z) >= 0.9)
  const tryPlace = (kind: DebrisKind, x: number, z: number) => {
    if (placed.length >= target || !free(x, z)) return
    placed.push({ kind, x, z, rotation: random() * Math.PI * 2, scale: 0.7 + random() * 0.6 })
  }
  // Ai piedi dei muri: macerie e lastre cadute dagli edifici e dai muri.
  const walls = [...map.buildings, ...map.obstacles.filter((obstacle) => obstacle.style === 'wall' || obstacle.style === 'container')]
  for (let attempt = 0; attempt < target * 6 && placed.length < target * 0.6; attempt += 1) {
    const box = walls[Math.floor(random() * walls.length)]
    if (!box) break
    const side = Math.floor(random() * 4)
    const along = random() - 0.5
    const out = 0.7 + random() * 1.2
    const x = side < 2 ? box.x + along * box.width : box.x + (side === 2 ? 1 : -1) * (box.width / 2 + out)
    const z = side < 2 ? box.z + (side === 0 ? 1 : -1) * (box.depth / 2 + out) : box.z + along * box.depth
    const spot = box.rotation ? fromFootprint(box, x - box.x, z - box.z) : { x, z }
    tryPlace(random() < 0.62 ? 'rubble' : 'slab', spot.x, spot.z)
  }
  // Sparsi: sacchi della spazzatura, pneumatici, qualche maceria.
  for (let attempt = 0; attempt < target * 8 && placed.length < target; attempt += 1) {
    const roll = random()
    tryPlace(roll < 0.4 ? 'bags' : roll < 0.7 ? 'tire' : roll < 0.85 ? 'rubble' : 'slab', (random() * 2 - 1) * limit, (random() * 2 - 1) * limit)
  }
  return placed
}

/** Geometria di un tipo di detrito, alta al massimo 0,4 m: si attraversa, non deve sembrare un muro. */
export function createDebrisGeometry(kind: DebrisKind): THREE.BufferGeometry {
  const random = seeded(DEBRIS_KINDS.indexOf(kind) + 101)
  const parts: THREE.BufferGeometry[] = []
  if (kind === 'rubble') {
    for (let chunk = 0; chunk < 7; chunk += 1) {
      const size = 0.12 + random() * 0.16
      const piece = new THREE.DodecahedronGeometry(size, 0)
      piece.scale(1, 0.6 + random() * 0.4, 1 + random() * 0.5)
      piece.rotateY(random() * Math.PI)
      const radius = random() * 0.45
      const angle = random() * Math.PI * 2
      piece.translate(Math.cos(angle) * radius, size * 0.45 + (chunk < 2 ? 0.08 : 0), Math.sin(angle) * radius)
      parts.push(piece)
    }
  } else if (kind === 'slab') {
    const slab = new THREE.BoxGeometry(1.2, 0.1, 0.8)
    slab.rotateZ(0.2)
    slab.translate(0, 0.17, 0)
    parts.push(slab)
    const chip = new THREE.DodecahedronGeometry(0.14, 0)
    chip.translate(0.55, 0.08, 0.2)
    parts.push(chip)
  } else if (kind === 'bags') {
    for (let bag = 0; bag < 3; bag += 1) {
      const sack = new THREE.IcosahedronGeometry(0.26, 1)
      sack.scale(1, 0.7, 0.85)
      sack.translate((bag - 1) * 0.38 + random() * 0.1, 0.17, (random() - 0.5) * 0.3)
      parts.push(sack)
    }
  } else {
    const tire = new THREE.TorusGeometry(0.3, 0.11, 6, 14)
    tire.rotateX(Math.PI / 2)
    tire.translate(0, 0.11, 0)
    parts.push(tire)
  }
  return merge(parts)
}

/** Tenda militare da campo: pareti basse e tetto a capanna, colmo lungo x. */
export function createTentGeometry(): THREE.BufferGeometry {
  const profile = new THREE.Shape([
    new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0.5, 0.55), new THREE.Vector2(0, 1), new THREE.Vector2(-0.5, 0.55),
  ])
  const geometry = new THREE.ExtrudeGeometry(profile, { depth: 1, bevelEnabled: false })
  geometry.translate(0, 0, -0.5)
  geometry.rotateY(Math.PI / 2)
  geometry.computeVertexNormals()
  return geometry
}

/** Muretto di sacchi di sabbia: tre file sfalsate lungo x. */
export function createSandbagGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  const perRow = 6
  for (let row = 0; row < 3; row += 1) {
    const count = row % 2 === 0 ? perRow : perRow - 1
    for (let bag = 0; bag < count; bag += 1) {
      const sack = new THREE.SphereGeometry(0.5, 6, 3)
      sack.scale(1 / perRow, 1 / 3, 0.9)
      const offset = row % 2 === 0 ? 0 : 0.5
      sack.translate(-0.5 + (bag + 0.5 + offset) / perRow, (row + 0.5) / 3, 0)
      parts.push(sack)
    }
  }
  return merge(parts)
}

/** Blocco di marmo da cava: base squadrata e cima irregolare. */
export function createStoneBlockGeometry(): THREE.BufferGeometry {
  const random = seeded(4021)
  const geometry = new THREE.BoxGeometry(1, 1, 1, 4, 3, 3)
  geometry.translate(0, 0.5, 0)
  const position = geometry.getAttribute('position') as THREE.BufferAttribute
  // Un solo spostamento per punto: le facce condividono gli spigoli e non devono aprirsi.
  const jitter = new Map<string, [number, number, number]>()
  for (let index = 0; index < position.count; index += 1) {
    const point = [position.getX(index), position.getY(index), position.getZ(index)] as const
    const key = point.map((value) => value.toFixed(3)).join()
    let shift = jitter.get(key)
    if (!shift) {
      shift = [0.96 + random() * 0.04, point[1] > 0.99 ? -random() * 0.04 : 0, 0.96 + random() * 0.04]
      jitter.set(key, shift)
    }
    position.setXYZ(index, point[0] * shift[0], point[1] + shift[1], point[2] * shift[2])
  }
  geometry.computeVertexNormals()
  return geometry
}

export const PROP_KINDS = ['gurney', 'wheelchair', 'iv-stand', 'bed', 'cart', 'cross', 'bench', 'woodpile', 'cable-cabin'] as const
export type PropKind = (typeof PROP_KINDS)[number]

function box(width: number, height: number, depth: number, x: number, y: number, z: number): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(width, height, depth)
  geometry.translate(x, y, z)
  return geometry
}

function rod(radius: number, length: number, x: number, y: number, z: number, axis: 'x' | 'y' | 'z' = 'y'): THREE.BufferGeometry {
  const geometry = new THREE.CylinderGeometry(radius, radius, length, 6)
  if (axis === 'x') geometry.rotateZ(Math.PI / 2)
  if (axis === 'z') geometry.rotateX(Math.PI / 2)
  geometry.translate(x, y, z)
  return geometry
}

/** Oggetti di scena di ospedale e borgo, a misura reale (lunghezza lungo x), un solo materiale ciascuno. */
export function createPropGeometry(kind: PropKind): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  if (kind === 'gurney') {
    parts.push(box(1.95, 0.12, 0.62, 0, 0.82, 0))
    parts.push(box(0.5, 0.08, 0.6, -0.78, 0.95, 0))
    for (const x of [-0.85, 0.85]) for (const z of [-0.26, 0.26]) {
      parts.push(rod(0.02, 0.7, x, 0.42, z))
      parts.push(rod(0.05, 0.04, x, 0.05, z, 'z'))
    }
    parts.push(rod(0.015, 1.7, 0, 0.3, 0.26, 'x'), rod(0.015, 1.7, 0, 0.3, -0.26, 'x'))
  } else if (kind === 'wheelchair') {
    parts.push(box(0.45, 0.06, 0.45, 0, 0.5, 0))
    parts.push(box(0.06, 0.45, 0.45, -0.22, 0.75, 0))
    for (const z of [-0.27, 0.27]) {
      const wheel = new THREE.TorusGeometry(0.3, 0.025, 4, 14)
      wheel.translate(-0.05, 0.33, z)
      parts.push(wheel)
      parts.push(rod(0.04, 0.03, 0.28, 0.05, z, 'z'))
      parts.push(rod(0.015, 0.5, 0.2, 0.28, z))
    }
  } else if (kind === 'iv-stand') {
    parts.push(rod(0.015, 1.75, 0, 0.9, 0))
    for (let leg = 0; leg < 5; leg += 1) {
      const angle = (leg / 5) * Math.PI * 2
      const geometry = new THREE.BoxGeometry(0.3, 0.025, 0.03)
      geometry.translate(0.15, 0.05, 0)
      geometry.rotateY(angle)
      parts.push(geometry)
    }
    parts.push(rod(0.01, 0.35, 0, 1.75, 0, 'x'))
    parts.push(box(0.1, 0.18, 0.04, 0.14, 1.58, 0))
  } else if (kind === 'cart') {
    // Carrello da cava: cassone su quattro ruote di ferro.
    parts.push(box(1.5, 0.08, 0.8, 0, 0.42, 0))
    for (const z of [-0.42, 0.42]) parts.push(box(1.6, 0.6, 0.06, 0, 0.74, z))
    for (const x of [-0.77, 0.77]) parts.push(box(0.06, 0.6, 0.84, x, 0.74, 0))
    for (const x of [-0.5, 0.5]) for (const z of [-0.36, 0.36]) {
      const wheel = new THREE.CylinderGeometry(0.2, 0.2, 0.07, 12)
      wheel.rotateX(Math.PI / 2)
      wheel.translate(x, 0.2, z)
      parts.push(wheel)
    }
    parts.push(rod(0.03, 0.5, 1.0, 0.36, 0, 'x'))
  } else if (kind === 'cross') {
    parts.push(box(0.62, 0.16, 0.4, 0, 0.08, 0), box(0.12, 1.15, 0.1, 0, 0.7, 0), box(0.62, 0.12, 0.1, 0, 0.95, 0))
    parts.push(box(0.4, 0.28, 0.06, 0, 0.3, 0.07))
  } else if (kind === 'bench') {
    for (const z of [-0.14, 0.02, 0.18]) parts.push(box(1.7, 0.05, 0.13, 0, 0.45, z))
    for (const y of [0.64, 0.82]) parts.push(box(1.7, 0.12, 0.04, 0, y, -0.24))
    for (const x of [-0.72, 0.72]) parts.push(box(0.07, 0.45, 0.4, x, 0.225, 0.02), box(0.07, 0.48, 0.06, x, 0.66, -0.24))
  } else if (kind === 'woodpile') {
    for (let row = 0; row < 4; row += 1) for (let log = 0; log < 7 - row; log += 1) {
      const trunk = new THREE.CylinderGeometry(0.115, 0.125, 0.9, 7)
      trunk.rotateX(Math.PI / 2)
      trunk.rotateZ(row + log)
      trunk.translate((log - (6 - row) / 2) * 0.25, 0.126 + row * 0.215, ((row * 3 + log * 5) % 4) * 0.02)
      parts.push(trunk)
    }
  } else if (kind === 'cable-cabin') {
    // Cabina con pareti piene in basso e montanti ai vetri, appesa al cavo portante (lungo x).
    parts.push(box(2.2, 0.1, 1.5, 0, 0.05, 0), box(2.2, 0.12, 1.5, 0, 2.2, 0))
    for (const z of [-0.72, 0.72]) parts.push(box(2.2, 0.95, 0.06, 0, 0.55, z))
    for (const x of [-1.07, 1.07]) parts.push(box(0.06, 0.95, 1.5, x, 0.55, 0))
    for (const x of [-1.06, 0, 1.06]) for (const z of [-0.71, 0.71]) parts.push(box(0.08, 1.2, 0.08, x, 1.6, z))
    parts.push(box(0.12, 1.1, 0.12, 0, 2.8, 0), box(0.9, 0.16, 0.16, 0, 3.35, 0), rod(0.035, 13, 0, 3.45, 0, 'x'))
  } else {
    parts.push(box(2.05, 0.18, 0.95, 0, 0.55, 0))
    parts.push(box(1.95, 0.14, 0.88, 0, 0.71, 0))
    parts.push(box(0.05, 0.55, 0.95, -1.0, 0.9, 0))
    parts.push(box(0.05, 0.35, 0.95, 1.0, 0.8, 0))
    for (const x of [-0.95, 0.95]) for (const z of [-0.42, 0.42]) parts.push(rod(0.025, 0.46, x, 0.23, z))
    parts.push(box(1.2, 0.04, 0.03, 0.1, 0.92, 0.47))
  }
  return merge(parts)
}
