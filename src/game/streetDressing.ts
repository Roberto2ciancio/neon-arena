/**
 * Arredo stradale disegnato dai dati (piazzali ricostruiti da OpenStreetMap): superfici con cordolo,
 * segnaletica orizzontale, pensiline delle fermate, ringhiere, pali, alberi e piccoli fabbricati.
 * Tutto è unito per materiale (poche draw call) e le collisioni escono come ostacoli `model`.
 */
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { SHELTER_DEPTH } from './streetDressingData'
import type { StreetDressing, StreetItem, StreetSurface, StreetSurfaceKind } from './streetDressingData'
import { getProceduralMaps } from './proceduralSurfaces'
import { getPhotographicMaterialMaps } from './textureAssets'

/** Parallelepipedo con UV in metri sul piano (le texture si ripetono senza stirarsi). */
function worldBox(width: number, height: number, depth: number, x: number, y: number, z: number, uvScale: number, rotation = 0): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(width, height, depth)
  geometry.rotateY(rotation)
  geometry.translate(x, y, z)
  const position = geometry.getAttribute('position')
  const normal = geometry.getAttribute('normal')
  const uv = geometry.getAttribute('uv')
  for (let index = 0; index < position.count; index += 1) {
    const ny = Math.abs(normal.getY(index))
    const nx = Math.abs(normal.getX(index))
    const u = ny > 0.5 ? position.getX(index) : nx > 0.5 ? position.getZ(index) : position.getX(index)
    const v = ny > 0.5 ? position.getZ(index) : position.getY(index)
    uv.setXY(index, u / uvScale, v / uvScale)
  }
  return geometry
}

function cylinder(radiusTop: number, radiusBottom: number, height: number, x: number, y: number, z: number, segments = 8): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments).translate(x, y + height / 2, z)
}

/** Sbarra inclinata fra due punti (le croci delle ringhiere). */
function beam(from: THREE.Vector3, to: THREE.Vector3, thickness: number): THREE.BufferGeometry {
  const length = from.distanceTo(to)
  const geometry = new THREE.BoxGeometry(thickness, length, thickness)
  const direction = to.clone().sub(from).normalize()
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction))
  const middle = from.clone().add(to).multiplyScalar(0.5)
  return geometry.translate(middle.x, middle.y, middle.z)
}

function placed(geometry: THREE.BufferGeometry, item: StreetItem): THREE.BufferGeometry {
  return geometry.rotateY(item.rotation ?? 0).translate(item.x, item.y ?? 0, item.z)
}

function surfaceMaterial(kind: StreetSurfaceKind): THREE.MeshStandardMaterial {
  if (kind === 'asphalt') {
    const maps = getPhotographicMaterialMaps('asphalt', 1)
    return new THREE.MeshStandardMaterial({ color: 0x8a8a88, roughness: 0.9, ...(maps ?? {}) })
  }
  if (kind === 'paving') {
    const maps = getPhotographicMaterialMaps('pavers', 1)
    return new THREE.MeshStandardMaterial({ color: 0xb4b0a8, roughness: 0.85, ...(maps ?? {}) })
  }
  if (kind === 'cobble') {
    const maps = getProceduralMaps('cobble', 1)
    return new THREE.MeshStandardMaterial({ color: 0x9a9690, roughness: 0.82, map: maps.map, normalMap: maps.normalMap, roughnessMap: maps.roughnessMap })
  }
  return new THREE.MeshStandardMaterial({ color: 0x2e3a26, roughness: 1 })
}

const UV_SCALE: Record<StreetSurfaceKind, number> = { asphalt: 3.5, paving: 2, cobble: 2.8, grass: 4 }

interface Hole { minX: number; maxX: number; minZ: number; maxZ: number }

/** Rettangolo meno i buchi (aperture delle scale del sottosuolo): pezzi rettangolari che restano. */
export function subtractHoles(surface: StreetSurface, holes: readonly Hole[]): StreetSurface[] {
  let pieces: StreetSurface[] = [surface]
  for (const hole of holes) {
    const next: StreetSurface[] = []
    for (const piece of pieces) {
      if (hole.minX >= piece.maxX || hole.maxX <= piece.minX || hole.minZ >= piece.maxZ || hole.maxZ <= piece.minZ) {
        next.push(piece)
        continue
      }
      if (hole.minZ > piece.minZ) next.push({ ...piece, maxZ: hole.minZ })
      if (hole.maxZ < piece.maxZ) next.push({ ...piece, minZ: hole.maxZ })
      const minZ = Math.max(piece.minZ, hole.minZ)
      const maxZ = Math.min(piece.maxZ, hole.maxZ)
      if (hole.minX > piece.minX) next.push({ ...piece, minZ, maxZ, maxX: hole.minX })
      if (hole.maxX < piece.maxX) next.push({ ...piece, minZ, maxZ, minX: hole.maxX })
    }
    pieces = next
  }
  return pieces
}

export function buildStreetDressing(dressing: StreetDressing, holes: readonly Hole[] = []): THREE.Group {
  const group = new THREE.Group()
  group.name = 'street-dressing'
  const parts = new Map<string, THREE.BufferGeometry[]>()
  const add = (key: string, geometry: THREE.BufferGeometry) => {
    const list = parts.get(key) ?? []
    // Le geometrie unite devono avere gli stessi attributi: niente indici misti.
    list.push(geometry.index ? geometry.toNonIndexed() : geometry)
    parts.set(key, list)
  }

  for (const surface of dressing.surfaces.flatMap((candidate) => subtractHoles(candidate, holes))) {
    const width = surface.maxX - surface.minX
    const depth = surface.maxZ - surface.minZ
    const x = (surface.minX + surface.maxX) / 2
    const z = (surface.minZ + surface.maxZ) / 2
    const height = Math.max(0.02, surface.top)
    add(`surface:${surface.kind}`, worldBox(width, height, depth, x, height / 2, z, UV_SCALE[surface.kind]))
    // Cordolo in travertino sul bordo dei piani rialzati.
    if (surface.top > 0.05) {
      for (const side of [-1, 1]) {
        add('curb', worldBox(width + 0.3, height + 0.02, 0.15, x, (height + 0.02) / 2, z + side * (depth / 2), 1))
        add('curb', worldBox(0.15, height + 0.02, depth, x + side * (width / 2), (height + 0.02) / 2, z, 1))
      }
    }
  }
  for (const marking of dressing.markings) add('paint', worldBox(marking.width, 0.01, marking.depth, marking.x, marking.y + 0.006, marking.z, 1))

  for (const item of dressing.items) {
    const y = item.y ?? 0
    if (item.kind === 'shelter') {
      const length = item.length ?? 4
      const back = -SHELTER_DEPTH / 2 + 0.06
      add('metal', placed(new THREE.BoxGeometry(length + 0.2, 0.12, SHELTER_DEPTH + 0.2).translate(0, 2.55, 0), item))
      for (const sx of [-1, 1]) add('metal', placed(new THREE.BoxGeometry(0.08, 2.5, 0.08).translate(sx * (length / 2 - 0.05), 1.25, back), item))
      add('glass', placed(new THREE.BoxGeometry(length - 0.1, 1.9, 0.04).translate(0, 1.25, back), item))
      add('glass', placed(new THREE.BoxGeometry(0.04, 1.9, SHELTER_DEPTH - 0.2).translate(-length / 2 + 0.06, 1.25, 0), item))
      add('wood', placed(new THREE.BoxGeometry(length * 0.6, 0.06, 0.4).translate(0, 0.48, back + 0.3), item))
      // Palina gialla della fermata con la tabella blu.
      add('yellow', placed(new THREE.CylinderGeometry(0.05, 0.06, 3, 8).translate(length / 2 + 0.6, 1.5, SHELTER_DEPTH / 2), item))
      add('sign', placed(new THREE.BoxGeometry(0.7, 0.9, 0.05).translate(length / 2 + 0.6, 2.7, SHELTER_DEPTH / 2), item))
    } else if (item.kind === 'railing') {
      const length = item.length ?? 2
      const height = item.height ?? 1.05
      const sections = Math.max(1, Math.round(length / 1.6))
      const rotation = item.rotation ?? 0
      const pieces: THREE.BufferGeometry[] = []
      for (let index = 0; index <= sections; index += 1) {
        const x = -length / 2 + (length * index) / sections
        pieces.push(new THREE.BoxGeometry(0.07, height, 0.07).translate(x, height / 2, 0))
        if (index < sections) {
          const next = -length / 2 + (length * (index + 1)) / sections
          pieces.push(beam(new THREE.Vector3(x, 0.12, 0), new THREE.Vector3(next, height - 0.05, 0), 0.035))
          pieces.push(beam(new THREE.Vector3(x, height - 0.05, 0), new THREE.Vector3(next, 0.12, 0), 0.035))
        }
      }
      pieces.push(new THREE.BoxGeometry(length, 0.05, 0.05).translate(0, height, 0))
      pieces.push(new THREE.BoxGeometry(length, 0.04, 0.04).translate(0, 0.1, 0))
      for (const piece of pieces) add('black', piece.rotateY(rotation).translate(item.x, y, item.z))
    } else if (item.kind === 'tree') {
      const height = item.height ?? 9
      add('trunk', cylinder(0.2, 0.3, height * 0.62, item.x, y, item.z, 7))
      // Pino domestico: chioma larga e schiacciata in cima.
      const crown = new THREE.IcosahedronGeometry(1, 1).scale(height * 0.42, height * 0.17, height * 0.42).translate(item.x, y + height * 0.72, item.z)
      add('crown', crown)
    } else if (item.kind === 'pole') {
      add('yellow', cylinder(0.05, 0.06, item.height ?? 3, item.x, y, item.z))
    } else if (item.kind === 'fountain') {
      // Fontanella romana in ghisa.
      add('black', cylinder(0.16, 0.22, 0.95, item.x, y, item.z, 10))
      add('black', new THREE.BoxGeometry(0.3, 0.1, 0.3).translate(item.x, y + 0.98, item.z))
    } else {
      const length = item.length ?? 4
      const depth = item.depth ?? 4
      const height = item.height ?? 3
      add('plaster', worldBox(length, height, depth, 0, height / 2, 0, 3, 0).rotateY(item.rotation ?? 0).translate(item.x, y, item.z))
      add('metal', new THREE.BoxGeometry(length + 0.3, 0.15, depth + 0.3).rotateY(item.rotation ?? 0).translate(item.x, y + height + 0.07, item.z))
    }
  }

  const materials: Record<string, () => THREE.Material> = {
    'surface:asphalt': () => surfaceMaterial('asphalt'),
    'surface:paving': () => surfaceMaterial('paving'),
    'surface:cobble': () => surfaceMaterial('cobble'),
    'surface:grass': () => surfaceMaterial('grass'),
    curb: () => new THREE.MeshStandardMaterial({ color: 0xcfc8b8, roughness: 0.8 }),
    paint: () => new THREE.MeshStandardMaterial({ color: 0xd8d8d2, roughness: 0.7 }),
    metal: () => new THREE.MeshStandardMaterial({ color: 0x5d646a, metalness: 0.6, roughness: 0.45 }),
    glass: () => new THREE.MeshStandardMaterial({ color: 0x1b2730, metalness: 0.7, roughness: 0.12 }),
    wood: () => new THREE.MeshStandardMaterial({ color: 0x6e4a2c, roughness: 0.8 }),
    yellow: () => new THREE.MeshStandardMaterial({ color: 0xd8a51c, roughness: 0.6 }),
    sign: () => new THREE.MeshStandardMaterial({ color: 0x1d3f7a, roughness: 0.5 }),
    black: () => new THREE.MeshStandardMaterial({ color: 0x15171a, metalness: 0.5, roughness: 0.55 }),
    trunk: () => new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 0.95 }),
    crown: () => new THREE.MeshStandardMaterial({ color: 0x2d4a2c, roughness: 0.95, flatShading: true }),
    plaster: () => new THREE.MeshStandardMaterial({ color: 0xb9ab92, roughness: 0.9 }),
  }
  for (const [key, list] of parts) {
    const geometry = mergeGeometries(list, false)
    if (!geometry) continue
    const mesh = new THREE.Mesh(geometry, materials[key]!())
    mesh.name = `street-${key}`
    mesh.castShadow = !key.startsWith('surface') && key !== 'paint' && key !== 'curb'
    mesh.receiveShadow = true
    group.add(mesh)
  }
  return group
}
