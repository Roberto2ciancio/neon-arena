import * as THREE from 'three'
import { footprintContains } from './collision'
import type { CollisionObstacle } from './collision'
import type { FrameSummary } from './frameStats'
import type { GraphicsQuality } from './graphics'
import type { MapDefinition } from './maps'
import { createDoorSolid, createNavigation, createStaticSolids } from './mapGeometry'
import type { Point3 } from './navigation'

export interface BenchmarkPoint {
  x: number
  y: number
  z: number
  yaw: number
  pitch: number
  /** Secondi dall'inizio del percorso. */
  t: number
}

/** Passo di una camminata svelta: abbastanza per vedere molta mappa in 30 s. */
const SPEED = 4.5
const BODY_RADIUS = 0.3
const BODY_HEIGHT = 1.2
const MAX_TARGETS = 14

function isClear(a: Point3, b: Point3, solids: readonly CollisionObstacle[], limit: number): boolean {
  const length = Math.hypot(b.x - a.x, b.z - a.z)
  const steps = Math.max(1, Math.ceil(length / 0.25))
  const point = new THREE.Vector3()
  for (let step = 0; step <= steps; step += 1) {
    const f = step / steps
    point.set(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f + BODY_HEIGHT, a.z + (b.z - a.z) * f)
    if (Math.abs(point.x) > limit || Math.abs(point.z) > limit) return false
    for (const solid of solids) {
      const { box } = solid
      if (point.x >= box.min.x - BODY_RADIUS && point.x <= box.max.x + BODY_RADIUS
        && point.z >= box.min.z - BODY_RADIUS && point.z <= box.max.z + BODY_RADIUS
        && point.y >= box.min.y && point.y <= box.max.y
        && footprintContains(solid, point.x, point.z, BODY_RADIUS)) return false
    }
  }
  return true
}

/**
 * Giro della mappa a piedi per il benchmark: dallo spawn alle postazioni e all'estrazione,
 * scegliendo ogni volta la meta più vicina raggiungibile con la navigazione (porte chiuse)
 * senza attraversare solidi. Il risultato è deterministico per mappa.
 */
export function buildBenchmarkPath(map: MapDefinition): BenchmarkPoint[] {
  const solids = [...createStaticSolids(map), ...map.doors.map(createDoorSolid)]
  const navigation = createNavigation(map)
  const targets: Point3[] = [
    ...map.stations.map((station) => ({ x: station.x, y: station.y, z: station.z })),
    { x: map.extraction.x, y: 0, z: map.extraction.z },
  ]
  if (map.generator) targets.push({ x: map.generator.x, y: 0, z: map.generator.z })
  let current: Point3 = { x: map.playerSpawn.x, y: 0, z: map.playerSpawn.z }
  const route: Point3[] = [current]
  const remaining = [...targets]
  for (let visited = 0; visited < MAX_TARGETS && remaining.length > 0; visited += 1) {
    let best: { index: number; legs: Point3[]; length: number } | null = null
    for (let index = 0; index < remaining.length; index += 1) {
      const target = remaining[index]!
      const sameArea = navigation.areaOf(current) === navigation.areaOf(target)
      const waypoints = sameArea ? [] : navigation.findPath(current, target, () => false)
      if (!sameArea && waypoints.length === 0) continue
      const legs: Point3[] = [...waypoints.map((point) => ({ x: point.x, y: point.y, z: point.z })), target]
      let from = current
      let length = 0
      let clear = true
      for (const leg of legs) {
        if (!isClear(from, leg, solids, map.arenaLimit)) {
          clear = false
          break
        }
        length += Math.hypot(leg.x - from.x, leg.y - from.y, leg.z - from.z)
        from = leg
      }
      if (clear && (!best || length < best.length)) best = { index, legs, length }
    }
    if (!best) break
    remaining.splice(best.index, 1)
    route.push(...best.legs)
    current = best.legs[best.legs.length - 1]!
  }
  const path: BenchmarkPoint[] = []
  let time = 0
  for (let index = 0; index < route.length; index += 1) {
    const point = route[index]!
    const previous = path[path.length - 1]
    if (previous) {
      const distance = Math.hypot(point.x - previous.x, point.y - previous.y, point.z - previous.z)
      if (distance < 0.05) continue
      time += distance / SPEED
    }
    const next = route[index + 1] ?? point
    const dx = next.x - point.x
    const dz = next.z - point.z
    const yaw = Math.hypot(dx, dz) > 0.01 ? Math.atan2(-dx, -dz) : previous?.yaw ?? 0
    path.push({ x: point.x, y: point.y, z: point.z, yaw, pitch: -0.05, t: time })
  }
  return path
}

export interface BenchmarkResult {
  mapId: string
  quality: GraphicsQuality
  seconds: number
  summary: FrameSummary
  drawCallsMax: number
  trianglesMax: number
  renderScaleAverage: number
  /** Durata del primo frame dopo l'avvio della mappa (compilazione degli shader inclusa). */
  shaderCompileMs: number
  userAgent: string
}

/** Ciò che il benchmark usa del gioco: lo fornisce `main.ts`, così il modulo resta testabile. */
export interface BenchmarkHost {
  startMap(map: MapDefinition, quality: GraphicsQuality): void
  place(point: BenchmarkPoint): void
  spawn(count: number): void
  frameSummary(): FrameSummary
  resetFrames(): void
  renderInfo(): { calls: number; triangles: number; pixelRatio: number }
  stop(): void
  /** Risolve al prossimo frame disegnato con il suo orario in ms. */
  nextFrame(): Promise<number>
  userAgent: string
}

const WARMUP_MS = 1000
export const BENCHMARK_ZOMBIES = 24

/** Posizione sul percorso al tempo `t` (s), che ricomincia dall'inizio quando finisce. */
export function samplePath(path: readonly BenchmarkPoint[], t: number): BenchmarkPoint {
  const first = path[0]!
  const duration = path[path.length - 1]!.t
  if (path.length < 2 || duration <= 0) return first
  const time = ((t % duration) + duration) % duration
  let index = 1
  while (index < path.length - 1 && path[index]!.t < time) index += 1
  const a = path[index - 1]!
  const b = path[index]!
  const f = Math.min(1, Math.max(0, (time - a.t) / Math.max(b.t - a.t, 1e-6)))
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f, yaw: a.yaw, pitch: a.pitch, t }
}

/**
 * Per ogni mappa: avvio, un secondo di assestamento, poi il giro a piedi per `seconds`
 * secondi con un'orda di zombie a metà tempo; misura frame, draw call, triangoli e scala.
 */
export async function runBenchmark(host: BenchmarkHost, maps: readonly MapDefinition[], quality: GraphicsQuality, seconds = 30): Promise<BenchmarkResult[]> {
  const results: BenchmarkResult[] = []
  for (const map of maps) {
    const path = buildBenchmarkPath(map)
    const before = await host.nextFrame()
    host.startMap(map, quality)
    host.place(path[0]!)
    const firstFrame = await host.nextFrame()
    const shaderCompileMs = Math.max(0.001, firstFrame - before)
    let now = firstFrame
    while (now - firstFrame < WARMUP_MS) {
      host.place(path[0]!)
      now = await host.nextFrame()
    }
    host.resetFrames()
    const start = now
    let spawned = false
    let drawCallsMax = 0
    let trianglesMax = 0
    let scaleTotal = 0
    let frames = 0
    while (now - start < seconds * 1000) {
      const elapsed = (now - start) / 1000
      host.place(samplePath(path, elapsed))
      if (!spawned && elapsed >= seconds / 2) {
        host.spawn(BENCHMARK_ZOMBIES)
        spawned = true
      }
      now = await host.nextFrame()
      const info = host.renderInfo()
      drawCallsMax = Math.max(drawCallsMax, info.calls)
      trianglesMax = Math.max(trianglesMax, info.triangles)
      scaleTotal += info.pixelRatio
      frames += 1
    }
    results.push({
      mapId: map.id,
      quality,
      seconds,
      summary: host.frameSummary(),
      drawCallsMax,
      trianglesMax,
      renderScaleAverage: frames > 0 ? scaleTotal / frames : 0,
      shaderCompileMs,
      userAgent: host.userAgent,
    })
    host.stop()
  }
  return results
}
