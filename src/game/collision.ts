import * as THREE from 'three'
import { localX, localZ, turnBounds, worldX, worldZ } from './orientation'
import type { Turn } from './orientation'
import { querySolids } from './solidGrid'

export interface CollisionObstacle {
  id: string
  /** Involucro allineato agli assi (per i solidi dritti coincide con il solido). */
  box: THREE.Box3
  /** Solido ruotato: `local` è la scatola dritta, `turn` la porta nel mondo. */
  turn?: Turn
  local?: THREE.Box3
  /** Falda di un tetto: verso (nel mondo) in cui scivola chi ci sta sopra. */
  slope?: { x: number; z: number }
}

export function createSolid(id: string, minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number, turn?: Turn): CollisionObstacle {
  const box = new THREE.Box3(new THREE.Vector3(minX, minY, minZ), new THREE.Vector3(maxX, maxY, maxZ))
  if (!turn) return { id, box }
  const bounds = turnBounds(turn, { minX, maxX, minZ, maxZ })
  return {
    id,
    box: new THREE.Box3(new THREE.Vector3(bounds.minX, minY, bounds.minZ), new THREE.Vector3(bounds.maxX, maxY, bounds.maxZ)),
    turn,
    local: box,
  }
}

/** Vero se il punto sta nella pianta del solido allargata di `margin` (estremi compresi). */
export function footprintContains(solid: CollisionObstacle, x: number, z: number, margin = 0): boolean {
  const { turn } = solid
  const { min, max } = solid.local ?? solid.box
  const px = turn ? localX(turn, x, z) : x
  const pz = turn ? localZ(turn, x, z) : z
  return px >= min.x - margin && px <= max.x + margin && pz >= min.z - margin && pz <= max.z + margin
}

/** Punto della pianta del solido più vicino a (x, z). */
export function closestOnFootprint(solid: CollisionObstacle, x: number, z: number): { x: number; z: number } {
  const { turn } = solid
  const { min, max } = solid.local ?? solid.box
  const px = THREE.MathUtils.clamp(turn ? localX(turn, x, z) : x, min.x, max.x)
  const pz = THREE.MathUtils.clamp(turn ? localZ(turn, x, z) : z, min.z, max.z)
  return turn ? { x: worldX(turn, px, pz), z: worldZ(turn, px, pz) } : { x: px, z: pz }
}

/** Spinge il cerchio fuori dalla pianta del solido. */
export function pushCircleOutOf(position: THREE.Vector3, radius: number, solid: CollisionObstacle): void {
  const { turn, box } = solid
  if (!turn) {
    pushOutOfBox(position, radius, box)
    return
  }
  const { x, z } = position
  if (x + radius < box.min.x || x - radius > box.max.x || z + radius < box.min.z || z - radius > box.max.z) return
  const startX = localX(turn, x, z)
  const startZ = localZ(turn, x, z)
  position.x = startX
  position.z = startZ
  pushOutOfBox(position, radius, solid.local ?? box)
  // Non toccato: coordinate di partenza, senza arrotondamenti della rotazione.
  const touched = position.x !== startX || position.z !== startZ
  const outX = touched ? worldX(turn, position.x, position.z) : x
  position.z = touched ? worldZ(turn, position.x, position.z) : z
  position.x = outX
}

function pushOutOfBox(position: THREE.Vector3, radius: number, box: THREE.Box3): void {
  const dx = position.x - THREE.MathUtils.clamp(position.x, box.min.x, box.max.x)
  const dz = position.z - THREE.MathUtils.clamp(position.z, box.min.z, box.max.z)
  const distanceSquared = dx * dx + dz * dz
  if (distanceSquared > 0) {
    if (distanceSquared >= radius * radius) return
    const distance = Math.sqrt(distanceSquared)
    position.x += (dx / distance) * (radius - distance)
    position.z += (dz / distance) * (radius - distance)
    return
  }
  // Centro dentro il solido: si esce dal lato più vicino.
  const west = position.x - box.min.x
  const east = box.max.x - position.x
  const north = position.z - box.min.z
  const nearest = Math.min(west, east, north, box.max.z - position.z)
  if (west === nearest) position.x = box.min.x - radius
  else if (east === nearest) position.x = box.max.x + radius
  else if (north === nearest) position.z = box.min.z - radius
  else position.z = box.max.z + radius
}

const QUERY_MARGIN = 3

export function resolveCircleCollisions(
  position: THREE.Vector3,
  radius: number,
  obstacles: readonly CollisionObstacle[],
): THREE.Vector3 {
  const startX = position.x
  const startZ = position.z
  const reach = radius + QUERY_MARGIN
  const candidates = querySolids(obstacles, startX - reach, startZ - reach, startX + reach, startZ + reach)
  if (candidates !== obstacles && pushCircleOut(position, radius, candidates, startX, startZ)) return position
  position.x = startX
  position.z = startZ
  pushCircleOut(position, radius, obstacles, startX, startZ, Number.POSITIVE_INFINITY)
  return position
}

/** Restituisce false se il cerchio si è allontanato dal punto di partenza più di `limit`. */
function pushCircleOut(position: THREE.Vector3, radius: number, obstacles: readonly CollisionObstacle[], startX: number, startZ: number, limit = QUERY_MARGIN): boolean {
  for (let pass = 0; pass < 2; pass += 1) {
    for (const obstacle of obstacles) {
      pushCircleOutOf(position, radius, obstacle)
      if (Math.abs(position.x - startX) > limit || Math.abs(position.z - startZ) > limit) return false
    }
  }
  return true
}

export function steerAroundObstacles(
  position: THREE.Vector3,
  desiredDirection: THREE.Vector3,
  radius: number,
  obstacles: readonly CollisionObstacle[],
): THREE.Vector3 {
  const desired = desiredDirection.clone().setY(0).normalize()
  const probeDistance = radius + 0.85
  const isBlocked = (direction: THREE.Vector3): boolean => {
    const probe = position.clone().addScaledVector(direction, probeDistance)
    const resolved = resolveCircleCollisions(probe.clone(), radius, obstacles)
    return resolved.distanceToSquared(probe) > 0.0001
  }

  if (!isBlocked(desired)) return desired
  const angles = [Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2, Math.PI]
  for (const angle of angles) {
    const cosine = Math.cos(angle)
    const sine = Math.sin(angle)
    const candidate = new THREE.Vector3(
      desired.x * cosine - desired.z * sine,
      0,
      desired.x * sine + desired.z * cosine,
    )
    if (!isBlocked(candidate)) return candidate
  }
  return desired.multiplyScalar(-1)
}

const ray = new THREE.Ray()
const turnedRay = new THREE.Ray()
const rayPoint = new THREE.Vector3()

export function raycastObstacles(
  origin: THREE.Vector3,
  direction: THREE.Vector3,
  maximumDistance: number,
  obstacles: readonly CollisionObstacle[],
  /** Se dato, riceve il solido colpito. */
  hit?: { solid: CollisionObstacle | null },
): number | null {
  ray.set(origin, direction)
  if (hit) hit.solid = null
  let nearest: number | null = null
  const endX = origin.x + direction.x * maximumDistance
  const endZ = origin.z + direction.z * maximumDistance
  const candidates = querySolids(obstacles, Math.min(origin.x, endX), Math.min(origin.z, endZ), Math.max(origin.x, endX), Math.max(origin.z, endZ))
  for (const obstacle of candidates) {
    const { turn } = obstacle
    let point = ray.intersectBox(obstacle.box, rayPoint)
    if (!point) continue
    let distance = origin.distanceTo(point)
    if (turn) {
      turnedRay.origin.set(localX(turn, origin.x, origin.z), origin.y, localZ(turn, origin.x, origin.z))
      turnedRay.direction.set(direction.x * turn.cos - direction.z * turn.sin, direction.y, direction.x * turn.sin + direction.z * turn.cos)
      point = turnedRay.intersectBox(obstacle.local ?? obstacle.box, rayPoint)
      if (!point) continue
      distance = turnedRay.origin.distanceTo(point)
    }
    if (distance > maximumDistance || (nearest !== null && distance >= nearest)) continue
    nearest = distance
    if (hit) hit.solid = obstacle
  }
  return nearest
}
