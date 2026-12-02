/**
 * Dati dell'arredo stradale (tipi e collisioni), senza Three.js: li importano anche le definizioni
 * delle mappe. La grafica è in `streetDressing.ts`.
 */
import type { MapObstacleDefinition } from './maps'

export type StreetSurfaceKind = 'asphalt' | 'paving' | 'cobble' | 'grass'

export interface StreetSurface {
  kind: StreetSurfaceKind
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  /** Quota del piano: sopra 0,05 m i lati diventano cordolo. */
  top: number
}

/** Striscia di vernice bianca (strisce pedonali, linee di corsia). */
export interface StreetMarking {
  x: number
  z: number
  width: number
  depth: number
  y: number
}

export type StreetItemKind = 'shelter' | 'railing' | 'tree' | 'pole' | 'fountain' | 'block'

export interface StreetItem {
  id: string
  kind: StreetItemKind
  x: number
  z: number
  /** Lunghezza per ringhiere e pensiline, lato lungo per i fabbricati. */
  length?: number
  /** Profondità dei fabbricati. */
  depth?: number
  height?: number
  /** Rotazione attorno a Y: 0 = lato lungo lungo X, fronte verso +Z. */
  rotation?: number
  /** Quota del piede (marciapiede, isola). */
  y?: number
}

export interface StreetDressing {
  surfaces: readonly StreetSurface[]
  markings: readonly StreetMarking[]
  items: readonly StreetItem[]
}

export const SHELTER_DEPTH = 1.6
const TRUNK = 0.55

/** Collisioni degli arredi: solo le parti che fermano davvero il passo. */
export function streetDressingSolids(dressing: StreetDressing): MapObstacleDefinition[] {
  const solids: MapObstacleDefinition[] = []
  for (const item of dressing.items) {
    const rotation = item.rotation ?? 0
    const along = (offset: number, across: number) => ({
      x: item.x + Math.cos(rotation) * offset + Math.sin(rotation) * across,
      z: item.z - Math.sin(rotation) * offset + Math.cos(rotation) * across,
    })
    const base = { style: 'model' as const, rotation }
    if (item.kind === 'shelter') {
      const length = item.length ?? 4
      // Parete di fondo in vetro e fianco: il davanti resta aperto.
      solids.push({ ...base, id: `${item.id}-fondo`, ...along(0, -SHELTER_DEPTH / 2 + 0.06), width: length, height: 2.4, depth: 0.12 })
      solids.push({ ...base, id: `${item.id}-fianco`, ...along(-length / 2 + 0.06, 0), width: 0.12, height: 2.4, depth: SHELTER_DEPTH })
    } else if (item.kind === 'railing') {
      solids.push({ ...base, id: item.id, x: item.x, z: item.z, width: item.length ?? 2, height: item.height ?? 1.05, depth: 0.12 })
    } else if (item.kind === 'tree') {
      solids.push({ ...base, id: item.id, x: item.x, z: item.z, width: TRUNK, height: 3, depth: TRUNK, rotation: 0 })
    } else if (item.kind === 'pole') {
      solids.push({ ...base, id: item.id, x: item.x, z: item.z, width: 0.2, height: item.height ?? 3, depth: 0.2, rotation: 0 })
    } else if (item.kind === 'fountain') {
      solids.push({ ...base, id: item.id, x: item.x, z: item.z, width: 0.5, height: 1, depth: 0.5, rotation: 0 })
    } else {
      solids.push({ ...base, id: item.id, x: item.x, z: item.z, width: item.length ?? 4, height: item.height ?? 3, depth: item.depth ?? 4 })
    }
  }
  return solids
}

