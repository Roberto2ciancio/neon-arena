/**
 * Lampioni sparsi per la mappa: luci artificiali "ogni tanto", così l'arena si legge anche
 * lontano dalla torcia. Pali e pozze di luce sono finti (istanziati, nessun costo di luce);
 * le poche luci vere seguono il giocatore e si accendono sulle sorgenti più vicine.
 */
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { getMapUnderground } from './mapGeometry'
import { shopAxes } from './shopsData'
import { fromFootprint, isOutsideFootprint, toFootprint } from './orientation'
import type { MapDefinition } from './maps'

export const LAMP = {
  /** Distanza minima fra due lampioni (m). */
  spacing: 12,
  /** Distanza minima dai punti di gioco (postazioni, porte, spawn...). */
  clearance: 2.5,
  height: 4.4,
  /** Lunghezza del braccio: la lampada sporge verso lo spazio aperto. */
  arm: 1.1,
  warmColor: 0xffbd7a,
  coldColor: 0xcfdcff,
  intensity: 30,
  lightDistance: 17,
  decay: 1.5,
  /** Raggio della pozza di luce dipinta a terra. */
  poolRadius: 5.2,
} as const

export interface LampPost {
  x: number
  z: number
  /** Rotazione attorno a y: il braccio (asse x locale) punta verso lo spazio aperto. */
  rotation: number
  /** Sodio caldo o neon freddo. */
  warm: boolean
}

/** Sorgente di luce della mappa: lampioni e luci fisse delle strutture. */
export interface LightSource {
  position: { x: number; y: number; z: number }
  color: number
  intensity: number
  distance: number
  decay: number
}

/** Punto sotto la lampada, alla fine del braccio. */
export function lampHead(lamp: LampPost): { x: number; y: number; z: number } {
  return { x: lamp.x + Math.cos(lamp.rotation) * LAMP.arm, y: LAMP.height - 0.2, z: lamp.z - Math.sin(lamp.rotation) * LAMP.arm }
}

export function placeLampPosts(map: MapDefinition): LampPost[] {
  const limit = map.arenaLimit - 2
  const keepClear = [...map.stations, ...map.doors, ...(map.bonfires ?? []), map.playerSpawn, map.extraction, ...(map.generator ? [map.generator] : [])]
  // Anche i solidi del modello che toccano terra (banchine, atrio, autobus).
  const modelBoxes = (map.model?.solids ?? []).filter((solid) => solid.minY < 2)
  const boxes = [...map.obstacles, ...map.buildings, ...modelBoxes]
  const openings = getMapUnderground(map).openings
  // Davanti alle vetrine e sulle panchine niente pali.
  const shopFronts = (map.shops ?? []).map((shop) => ({ shop, out: shopAxes(shop.facing).out }))
  const props = (map.props ?? []).filter((prop) => prop.kind === 'bench')
  const free = (x: number, z: number) =>
    keepClear.every((spot) => Math.hypot(spot.x - x, spot.z - z) >= LAMP.clearance)
    && props.every((prop) => Math.hypot(prop.x - x, prop.z - z) >= 1.6)
    && shopFronts.every(({ shop, out }) => {
      const dx = x - shop.x
      const dz = z - shop.z
      const front = dx * out.x + dz * out.z
      return front <= 0 || front >= 4.5 || Math.abs(dx * out.z - dz * out.x) >= shop.width / 2 + 1
    })
    && boxes.every((box) => isOutsideFootprint(box, x, z, 0.5))
    && openings.every((o) => x <= o.minX - 1 || x >= o.maxX + 1 || z <= o.minZ - 1 || z >= o.maxZ + 1)
    // Niente pali sulle banchine o fra i binari: lì ci sono le luci del modello.
    && (map.levels ?? []).every((level) => x <= level.minX - 1 || x >= level.maxX + 1 || z <= level.minZ - 1 || z >= level.maxZ + 1)
  // Punto più vicino di un ostacolo o edificio: il lampione sta addossato e sporge verso il vuoto.
  const nearestWall = (x: number, z: number) => {
    let best = { distance: Infinity, dx: 0, dz: 1 }
    for (const box of boxes) {
      let dx: number
      let dz: number
      if (box.rotation) {
        const local = toFootprint(box, x, z)
        const edge = fromFootprint(box, THREE.MathUtils.clamp(local.x, -box.width / 2, box.width / 2), THREE.MathUtils.clamp(local.z, -box.depth / 2, box.depth / 2))
        dx = x - edge.x
        dz = z - edge.z
      } else {
        dx = x - THREE.MathUtils.clamp(x, box.x - box.width / 2, box.x + box.width / 2)
        dz = z - THREE.MathUtils.clamp(z, box.z - box.depth / 2, box.z + box.depth / 2)
      }
      const distance = Math.hypot(dx, dz)
      if (distance < best.distance) best = { distance, dx, dz }
    }
    return best
  }
  const candidates: { x: number; z: number; rank: number }[] = []
  for (let x = -limit; x <= limit; x += 1.5) {
    for (let z = -limit; z <= limit; z += 1.5) {
      if (!free(x, z)) continue
      const wall = nearestWall(x, z)
      const fromSpawn = Math.hypot(x - map.playerSpawn.x, z - map.playerSpawn.z)
      // Prima un lampione vicino alla partenza, poi quelli addossati ai muri, poi il resto.
      const hash = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1
      const rank = fromSpawn >= 4 && fromSpawn <= 10 ? fromSpawn : wall.distance <= 2.5 ? 100 + hash : 200 + hash
      candidates.push({ x, z, rank })
    }
  }
  candidates.sort((a, b) => a.rank - b.rank)
  const target = Math.round(map.arenaLimit * 0.55)
  const lamps: LampPost[] = []
  for (const candidate of candidates) {
    if (lamps.length >= target) break
    if (lamps.some((lamp) => Math.hypot(lamp.x - candidate.x, lamp.z - candidate.z) < LAMP.spacing)) continue
    const wall = nearestWall(candidate.x, candidate.z)
    const away = wall.distance > 1e-6 ? { x: wall.dx, z: wall.dz } : { x: -candidate.x, z: -candidate.z }
    lamps.push({ x: candidate.x, z: candidate.z, rotation: Math.atan2(-away.z, away.x), warm: lamps.length % 3 !== 2 })
  }
  return lamps
}

/** Luci dei lampioni come sorgenti per le luci che seguono il giocatore. */
export function lampLightSources(lamps: readonly LampPost[]): LightSource[] {
  return lamps.map((lamp) => ({
    position: lampHead(lamp),
    color: lamp.warm ? LAMP.warmColor : LAMP.coldColor,
    intensity: LAMP.intensity,
    distance: LAMP.lightDistance,
    decay: LAMP.decay,
  }))
}

/** Indici delle `count` sorgenti più vicine a `point` entro `maxDistance`, dalla più vicina. */
export function pickNearestLights(sources: readonly { position: { x: number; y: number; z: number } }[], point: { x: number; y: number; z: number }, count: number, maxDistance: number): number[] {
  const near: { index: number; distance: number }[] = []
  sources.forEach((source, index) => {
    const distance = Math.hypot(source.position.x - point.x, source.position.y - point.y, source.position.z - point.z)
    if (distance <= maxDistance) near.push({ index, distance })
  })
  near.sort((a, b) => a.distance - b.distance)
  return near.slice(0, count).map((entry) => entry.index)
}

/** Palo con braccio lungo x (lampada esclusa), un solo materiale. */
export function createLampPostGeometry(): THREE.BufferGeometry {
  const pole = new THREE.CylinderGeometry(0.06, 0.09, LAMP.height, 6)
  pole.translate(0, LAMP.height / 2, 0)
  const arm = new THREE.CylinderGeometry(0.035, 0.035, LAMP.arm, 5)
  arm.rotateZ(Math.PI / 2)
  arm.translate(LAMP.arm / 2, LAMP.height - 0.05, 0)
  const base = new THREE.CylinderGeometry(0.16, 0.2, 0.35, 6)
  base.translate(0, 0.175, 0)
  const merged = mergeGeometries([pole.toNonIndexed(), arm.toNonIndexed(), base.toNonIndexed()])
  return merged ?? pole
}

/** Corpo luminoso della lampada, in fondo al braccio. */
export function createLampHeadGeometry(): THREE.BufferGeometry {
  const head = new THREE.BoxGeometry(0.42, 0.12, 0.22)
  head.translate(LAMP.arm, LAMP.height - 0.13, 0)
  return head
}

/** Pozza di luce: gradiente radiale, sommato al terreno (blending additivo). */
export function createLightPoolTexture(): THREE.Texture {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (context) {
    const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
    gradient.addColorStop(0, 'rgba(255,255,255,1)')
    gradient.addColorStop(0.35, 'rgba(255,255,255,0.55)')
    gradient.addColorStop(0.7, 'rgba(255,255,255,0.15)')
    gradient.addColorStop(1, 'rgba(255,255,255,0)')
    context.fillStyle = gradient
    context.fillRect(0, 0, size, size)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}
