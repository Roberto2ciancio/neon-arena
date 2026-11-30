/**
 * Superfici generate dal codice (nessun file da scaricare): intonaco scrostato, pietra a vista,
 * coppi e acciottolato. Da un'altezza si ricavano colore, normali e ruvidità, tutte ripetibili
 * senza giunte. `createSurfaceData` è puro; le texture si creano alla prima richiesta.
 */
import * as THREE from 'three'

export const SURFACE_KINDS = ['plaster', 'masonry', 'tiles', 'cobble'] as const
export type ProceduralSurface = (typeof SURFACE_KINDS)[number]

export interface SurfaceData {
  size: number
  color: Uint8Array
  normal: Uint8Array
  roughness: Uint8Array
}

/** Punto della superficie: altezza 0–1, colore 0–1, ruvidità 0–1. */
interface Sample { height: number; r: number; g: number; b: number; rough: number }

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value))
const smooth = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from))
  return t * t * (3 - 2 * t)
}
const wrap = (value: number, period: number) => ((value % period) + period) % period

function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1103515245)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Rumore a valori ripetibile: `period` celle sul lato della texture. */
function noise(u: number, v: number, period: number, seed: number): number {
  const x = u * period
  const y = v * period
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const fx = smooth(0, 1, x - x0)
  const fy = smooth(0, 1, y - y0)
  const at = (dx: number, dy: number) => hash(wrap(x0 + dx, period), wrap(y0 + dy, period), seed)
  const top = at(0, 0) + (at(1, 0) - at(0, 0)) * fx
  const bottom = at(0, 1) + (at(1, 1) - at(0, 1)) * fx
  return top + (bottom - top) * fy
}

function fbm(u: number, v: number, period: number, seed: number, octaves = 4): number {
  let total = 0
  let weight = 0
  let gain = 1
  for (let octave = 0; octave < octaves; octave += 1) {
    total += noise(u, v, period << octave, seed + octave) * gain
    weight += gain
    gain *= 0.5
  }
  return total / weight
}

/** Conci in filari irregolari: distanza dal giunto (0 = malta) e identità del concio. */
function course(u: number, v: number, rows: number, perRow: number, seed: number): { edge: number; id: number } {
  const row = Math.floor(v * rows)
  const columns = perRow + Math.floor(hash(row, 1, seed) * 2)
  const shifted = u * columns + hash(row, 2, seed)
  const column = Math.floor(shifted)
  // Giunti verticali spostati a caso, uguali visti dai due conci vicini.
  const joint = (index: number) => index + (hash(wrap(index, columns), row, seed + 3) - 0.5) * 0.5
  let cell = column
  if (shifted < joint(column)) cell -= 1
  else if (shifted >= joint(column + 1)) cell += 1
  const side = Math.min(shifted - joint(cell), joint(cell + 1) - shifted) / columns
  const level = v * rows - row
  return { edge: Math.min(side, Math.min(level, 1 - level) / rows), id: hash(wrap(cell, columns), row, seed + 4) }
}

/** Intonaco pulito: le cadute le mette `weathering.ts`, così non si ripetono con la trama. */
function plaster(u: number, v: number): Sample {
  const grain = fbm(u, v, 32, 11, 3)
  const stains = fbm(u, v, 4, 21)
  const trowel = fbm(u, v, 9, 31, 2)
  const tone = clamp(0.74 + (stains - 0.5) * 0.16 + (grain - 0.5) * 0.16)
  return { height: 0.5 + (grain - 0.5) * 0.16 + (trowel - 0.5) * 0.3, r: tone, g: tone, b: tone * 0.97, rough: 0.92 }
}

function masonry(u: number, v: number): Sample {
  const warpU = u + (fbm(u, v, 6, 51, 2) - 0.5) * 0.02
  const warpV = wrap(v + (fbm(u, v, 6, 61, 2) - 0.5) * 0.02, 1)
  const stone = course(warpU, warpV, 8, 5, 71)
  const grain = fbm(u, v, 24, 81)
  const block = smooth(0.003, 0.022, stone.edge)
  const tone = block * (0.36 + stone.id * 0.26) + (1 - block) * 0.24 + (grain - 0.5) * 0.22
  return { height: block * (0.6 + stone.id * 0.25) + grain * 0.14, r: tone * 1.03, g: tone, b: tone * 0.92, rough: 0.94 }
}

function tiles(u: number, v: number): Sample {
  const columns = 8
  const rows = 6
  const column = Math.floor(u * columns)
  const fx = u * columns - column
  const row = Math.floor(v * rows)
  const fy = v * rows - row
  const id = hash(wrap(column, columns), row, 91)
  // Coppo: mezzo tubo, più alto verso il bordo che copre la fila sotto (fy = 0, verso la gronda).
  const barrel = Math.sqrt(Math.max(0, 1 - (2 * fx - 1) ** 2))
  const lip = 1 - fy
  const grain = fbm(u, v, 32, 101, 3)
  const shade = (0.4 + id * 0.16) * (0.45 + barrel * 0.55) * (0.72 + 0.28 * smooth(0, 0.12, fy)) + (grain - 0.5) * 0.14
  return {
    height: barrel * 0.62 + lip * 0.3 + grain * 0.06,
    r: shade * 0.98,
    g: shade * 0.68,
    b: shade * 0.53,
    rough: 0.9,
  }
}

function cobble(u: number, v: number): Sample {
  const cells = 13
  const x = u * cells
  const y = v * cells
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  let first = 9
  let second = 9
  let id = 0
  for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
    const cx = wrap(x0 + dx, cells)
    const cy = wrap(y0 + dy, cells)
    const px = x0 + dx + 0.5 + (hash(cx, cy, 121) - 0.5) * 0.62
    const py = y0 + dy + 0.5 + (hash(cx, cy, 131) - 0.5) * 0.62
    const distance = Math.hypot(px - x, py - y)
    if (distance < first) { second = first; first = distance; id = hash(cx, cy, 141) } else if (distance < second) second = distance
  }
  const grain = fbm(u, v, 32, 151, 3)
  const stone = smooth(0.04, 0.26, second - first)
  const mud = fbm(u, v, 6, 161) * 0.35
  const tone = (0.17 + stone * (0.22 + id * 0.2)) * (1 - mud * 0.42) + (grain - 0.5) * 0.12
  return { height: stone * (0.75 - mud * 0.25) + grain * 0.1, r: tone * (1 + mud * 0.08), g: tone * 0.98, b: tone * (0.94 - mud * 0.12), rough: 0.96 - stone * 0.2 - mud * 0.05 }
}

const SAMPLERS: Record<ProceduralSurface, (u: number, v: number) => Sample> = { plaster, masonry, tiles, cobble }
/** Quanto rilievo hanno le normali. */
const RELIEF: Record<ProceduralSurface, number> = { plaster: 5, masonry: 7, tiles: 9, cobble: 8 }

export function createSurfaceData(kind: ProceduralSurface, size: number): SurfaceData {
  const sample = SAMPLERS[kind]
  const heights = new Float32Array(size * size)
  const color = new Uint8Array(size * size * 4)
  const normal = new Uint8Array(size * size * 4)
  const roughness = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
    const point = sample(x / size, y / size)
    const index = y * size + x
    heights[index] = point.height
    color[index * 4] = clamp(point.r) * 255
    color[index * 4 + 1] = clamp(point.g) * 255
    color[index * 4 + 2] = clamp(point.b) * 255
    color[index * 4 + 3] = 255
    roughness.fill(clamp(point.rough) * 255, index * 4, index * 4 + 3)
    roughness[index * 4 + 3] = 255
  }
  const relief = RELIEF[kind] * (size / 512)
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
    const at = (dx: number, dy: number) => heights[wrap(y + dy, size) * size + wrap(x + dx, size)]!
    const nx = (at(-1, 0) - at(1, 0)) * relief
    const ny = (at(0, -1) - at(0, 1)) * relief
    const length = Math.hypot(nx, ny, 1)
    const index = (y * size + x) * 4
    normal[index] = (nx / length / 2 + 0.5) * 255
    normal[index + 1] = (ny / length / 2 + 0.5) * 255
    normal[index + 2] = (1 / length / 2 + 0.5) * 255
    normal[index + 3] = 255
  }
  return { size, color, normal, roughness }
}

interface SurfaceMaps { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture }

const SIZE = 512
const cache = new Map<ProceduralSurface, SurfaceMaps>()

/** Texture della superficie; `repeat` diverso da 1 crea copie che condividono la stessa immagine. */
export function getProceduralMaps(kind: ProceduralSurface, repeat = 1): SurfaceMaps {
  let maps = cache.get(kind)
  if (!maps) {
    const data = createSurfaceData(kind, SIZE)
    const texture = (pixels: Uint8Array, srgb = false) => {
      const created = new THREE.DataTexture(pixels as Uint8Array<ArrayBuffer>, data.size, data.size)
      if (srgb) created.colorSpace = THREE.SRGBColorSpace
      created.wrapS = THREE.RepeatWrapping
      created.wrapT = THREE.RepeatWrapping
      created.minFilter = THREE.LinearMipmapLinearFilter
      created.magFilter = THREE.LinearFilter
      created.generateMipmaps = true
      created.anisotropy = 8
      created.needsUpdate = true
      return created
    }
    maps = { map: texture(data.color, true), normalMap: texture(data.normal), roughnessMap: texture(data.roughness) }
    cache.set(kind, maps)
  }
  if (repeat === 1) return maps
  const scaled = (source: THREE.Texture) => {
    const clone = source.clone()
    clone.repeat.set(repeat, repeat)
    clone.needsUpdate = true
    return clone
  }
  return { map: scaled(maps.map), normalMap: scaled(maps.normalMap), roughnessMap: scaled(maps.roughnessMap) }
}
