/**
 * Mappe costruite da un modello 3D (GLB): la grafica si scarica solo quando la mappa viene scelta,
 * le collisioni arrivano già come dati (`MapDefinition.model.solids`), quindi navigazione e test
 * non aspettano il caricamento. Il modello viene unito per materiale (una chiamata di disegno per
 * materiale) e il suo terreno viene forato sopra le scale del sottosuolo.
 */
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { markSharedAssetResources } from './assetResources'
import { collapseStaticModel } from './environmentAssets'
import type { MapDefinition } from './maps'
import type { Rect } from './underground'

/** Sotto questa quota un triangolo piatto è terreno e può essere forato. */
const GROUND_MAX_Y = 0.3

const sources = new Map<string, THREE.Group>()
const pending = new Map<string, Promise<void>>()
const listeners = new Set<(url: string) => void>()

export function isMapModelReady(map: Pick<MapDefinition, 'model'>): boolean {
  return !map.model || sources.has(map.model.url)
}

/** Scarica e prepara il modello della mappa (una volta sola). Le mappe senza modello finiscono subito. */
export function loadMapModel(map: Pick<MapDefinition, 'model'>): Promise<void> {
  const url = map.model?.url
  if (!url || sources.has(url)) return Promise.resolve()
  let request = pending.get(url)
  if (!request) {
    request = new GLTFLoader().loadAsync(url).then((gltf) => {
      const group = collapseStaticModel(gltf.scene)
      markSharedAssetResources(group)
      sources.set(url, group)
      for (const listener of listeners) listener(url)
    }).finally(() => pending.delete(url))
    pending.set(url, request)
  }
  return request
}

/** Avvisa quando un modello è pronto (per aggiungerlo a una partita già iniziata). */
export function onMapModelLoaded(listener: (url: string) => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/**
 * Copia del modello per una partita: geometrie condivise, materiali propri (la partita li può
 * eliminare o sostituire con le varianti di qualità). Null se il modello non è ancora arrivato.
 */
export function createMapModel(map: Pick<MapDefinition, 'model'>, openings: readonly Rect[]): THREE.Group | null {
  const source = map.model ? sources.get(map.model.url) : undefined
  if (!source) return null
  const group = new THREE.Group()
  group.name = 'map-model'
  for (const child of source.children) {
    if (!(child instanceof THREE.Mesh)) continue
    let geometry = child.geometry as THREE.BufferGeometry
    if (openings.length > 0 && overlapsOpenings(geometry, openings)) {
      geometry = cutOpenings(geometry, openings)
      // Copia locale di questa mappa: va liberata con la partita, non condivisa.
    }
    const material = (child.material as THREE.Material).clone()
    const mesh = new THREE.Mesh(geometry, material)
    mesh.castShadow = true
    mesh.receiveShadow = true
    group.add(mesh)
  }
  return group
}

function overlapsOpenings(geometry: THREE.BufferGeometry, openings: readonly Rect[]): boolean {
  geometry.computeBoundingBox()
  const box = geometry.boundingBox!
  return box.min.y < GROUND_MAX_Y && openings.some((o) => box.min.x < o.maxX && box.max.x > o.minX && box.min.z < o.maxZ && box.max.z > o.minZ)
}

type Vertex = number[]

/** Divide un poligono convesso con la retta `coord(axis) = value`: parte sotto e parte sopra. */
function split(polygon: Vertex[], axis: number, value: number): [Vertex[], Vertex[]] {
  const below: Vertex[] = []
  const above: Vertex[] = []
  for (let index = 0; index < polygon.length; index += 1) {
    const a = polygon[index]!
    const b = polygon[(index + 1) % polygon.length]!
    const da = a[axis]! - value
    const db = b[axis]! - value
    if (da <= 0) below.push(a)
    if (da >= 0) above.push(a)
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
      const t = da / (da - db)
      const point = a.map((component, k) => component + (b[k]! - component) * t)
      below.push(point)
      above.push(point)
    }
  }
  return [below, above]
}

/**
 * Toglie dal terreno (triangoli sotto `GROUND_MAX_Y`) le parti dentro i rettangoli delle aperture.
 * I triangoli a cavallo vengono tagliati lungo i bordi; posizioni, normali e UV si interpolano.
 */
export function cutOpenings(source: THREE.BufferGeometry, openings: readonly Rect[]): THREE.BufferGeometry {
  const geometry = source.index ? source.toNonIndexed() : source
  const position = geometry.getAttribute('position')
  const normal = geometry.getAttribute('normal')
  const uv = geometry.getAttribute('uv')
  const out: number[][] = [[], [], []]
  const vertex = (index: number): Vertex => [
    position.getX(index), position.getY(index), position.getZ(index),
    normal ? normal.getX(index) : 0, normal ? normal.getY(index) : 1, normal ? normal.getZ(index) : 0,
    uv ? uv.getX(index) : 0, uv ? uv.getY(index) : 0,
  ]
  const emit = (polygon: Vertex[]) => {
    for (let k = 1; k + 1 < polygon.length; k += 1) {
      for (const point of [polygon[0]!, polygon[k]!, polygon[k + 1]!]) {
        out[0]!.push(point[0]!, point[1]!, point[2]!)
        out[1]!.push(point[3]!, point[4]!, point[5]!)
        out[2]!.push(point[6]!, point[7]!)
      }
    }
  }
  for (let index = 0; index < position.count; index += 3) {
    let pieces: Vertex[][] = [[vertex(index), vertex(index + 1), vertex(index + 2)]]
    const flatGround = pieces[0]!.every((point) => point[1]! < GROUND_MAX_Y)
    if (flatGround) {
      for (const o of openings) {
        const next: Vertex[][] = []
        for (const piece of pieces) {
          const xs = piece.map((point) => point[0]!)
          const zs = piece.map((point) => point[2]!)
          if (Math.max(...xs) <= o.minX || Math.min(...xs) >= o.maxX || Math.max(...zs) <= o.minZ || Math.min(...zs) >= o.maxZ) {
            next.push(piece)
            continue
          }
          // Quattro tagli: restano i pezzi fuori dal rettangolo, quello dentro si scarta.
          const [left, rest1] = split(piece, 0, o.minX)
          const [middle, right] = split(rest1, 0, o.maxX)
          const [front, rest2] = split(middle, 2, o.minZ)
          const [, back] = split(rest2, 2, o.maxZ)
          for (const part of [left, right, front, back]) if (part.length >= 3) next.push(part)
        }
        pieces = next
      }
    }
    for (const piece of pieces) emit(piece)
  }
  const result = new THREE.BufferGeometry()
  result.setAttribute('position', new THREE.Float32BufferAttribute(out[0]!, 3))
  result.setAttribute('normal', new THREE.Float32BufferAttribute(out[1]!, 3))
  result.setAttribute('uv', new THREE.Float32BufferAttribute(out[2]!, 2))
  if (geometry !== source) geometry.dispose()
  return result
}
