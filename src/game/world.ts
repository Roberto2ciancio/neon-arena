import * as THREE from 'three'
import { pushCircleOutOf, raycastObstacles } from './collision'
import { localX, localZ } from './orientation'
import type { Turn } from './orientation'
import type { CollisionObstacle } from './collision'
import { querySolids } from './solidGrid'

/** Dislivello massimo superabile camminando (gradini, cordoli). */
export const STEP_HEIGHT = 0.45
export const GRAVITY = 18
export const STAND_HEIGHT = 1.8
export const CROUCH_HEIGHT = 1.15

export interface Body {
  /** Posizione dei piedi: `y` è l'altezza del pavimento su cui poggia il corpo. */
  position: THREE.Vector3
  velocityY: number
  grounded: boolean
}

export interface MoveResult {
  /** Velocità verticale all'atterraggio (positiva), 0 se non è atterrato in questo passo. */
  landingSpeed: number
}

/** Zona del terreno più bassa di quota 0 (sottosuolo): il pavimento implicito è a `floorY`. */
export interface TerrainPit {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  floorY: number
}

/**
 * Fosse del terreno associate alla lista dei solidi di una mappa: ogni partita (Zombie, TCT)
 * ha la sua lista, quindi niente stato globale condiviso fra mappe diverse.
 */
const terrainPits = new WeakMap<readonly CollisionObstacle[], readonly TerrainPit[]>()

export function setTerrainPits(solids: readonly CollisionObstacle[], pits: readonly TerrainPit[]): void {
  if (pits.length > 0) terrainPits.set(solids, pits)
  else terrainPits.delete(solids)
}

/** Quota del terreno nudo (senza solidi): 0, o il fondo della fossa che contiene il punto. */
export function getTerrainHeight(x: number, z: number, solids: readonly CollisionObstacle[]): number {
  const pits = terrainPits.get(solids)
  if (!pits) return 0
  for (const pit of pits) {
    if (x >= pit.minX && x <= pit.maxX && z >= pit.minZ && z <= pit.maxZ) return pit.floorY
  }
  return 0
}

/**
 * Vero se il punto è sul piano stradale (quota ~0, non su un ostacolo né in un'apertura del
 * sottosuolo): dove si possono far comparire zombie, casse e registrazioni.
 */
export function isStreetLevel(x: number, z: number, radius: number, solids: readonly CollisionObstacle[]): boolean {
  return Math.abs(getGroundHeight(x, z, 0, radius, solids)) < 0.15
}

function overlapsFootprint(solid: CollisionObstacle, pointX: number, pointZ: number, radius: number): boolean {
  const { turn } = solid
  const box = solid.local ?? solid.box
  const x = turn ? localX(turn, pointX, pointZ) : pointX
  const z = turn ? localZ(turn, pointX, pointZ) : pointZ
  return x + radius > box.min.x && x - radius < box.max.x && z + radius > box.min.z && z - radius < box.max.z
}

/**
 * Altezza del pavimento sotto il corpo: il piano più alto la cui sommità è raggiungibile
 * dai piedi attuali con un gradino. Il terreno della mappa è a quota 0 (più in basso nelle
 * fosse del sottosuolo).
 */
export function getGroundHeight(x: number, z: number, feetY: number, radius: number, solids: readonly CollisionObstacle[]): number {
  const footprint = radius * 0.55
  let ground = getTerrainHeight(x, z, solids)
  for (const solid of querySolids(solids, x - footprint, z - footprint, x + footprint, z + footprint)) {
    const { box } = solid
    if (box.max.y > feetY + STEP_HEIGHT || box.max.y <= ground) continue
    if (overlapsFootprint(solid, x, z, footprint)) ground = box.max.y
  }
  return ground
}

/** Quota del primo soffitto sopra i piedi, o Infinity. */
export function getCeilingHeight(x: number, z: number, feetY: number, radius: number, solids: readonly CollisionObstacle[]): number {
  const footprint = radius * 0.55
  let ceiling = Number.POSITIVE_INFINITY
  for (const solid of querySolids(solids, x - footprint, z - footprint, x + footprint, z + footprint)) {
    const { box } = solid
    if (box.min.y <= feetY + STEP_HEIGHT || box.min.y >= ceiling) continue
    if (overlapsFootprint(solid, x, z, footprint)) ceiling = box.min.y
  }
  return ceiling
}

/** Oltre questo spostamento dal punto di partenza i candidati della griglia non bastano più. */
const QUERY_MARGIN = 3

/** Collisione orizzontale contro i solidi che intersecano il volume verticale del corpo. */
export function resolveBodyCollisions(position: THREE.Vector3, radius: number, height: number, solids: readonly CollisionObstacle[]): THREE.Vector3 {
  const startX = position.x
  const startZ = position.z
  const reach = radius + QUERY_MARGIN
  const candidates = querySolids(solids, startX - reach, startZ - reach, startX + reach, startZ + reach)
  if (candidates !== solids && pushOutOfBoxes(position, radius, height, candidates, startX, startZ)) return position
  // Spinto lontano (corpo dentro un solido grande): si rifà tutto sull'intera lista.
  position.x = startX
  position.z = startZ
  pushOutOfBoxes(position, radius, height, solids, startX, startZ, Number.POSITIVE_INFINITY)
  return position
}

/** Restituisce false se il corpo si è allontanato dal punto di partenza più di `limit`. */
function pushOutOfBoxes(position: THREE.Vector3, radius: number, height: number, solids: readonly CollisionObstacle[], startX: number, startZ: number, limit = QUERY_MARGIN): boolean {
  const bottom = position.y + STEP_HEIGHT
  const top = position.y + height
  for (let pass = 0; pass < 2; pass += 1) {
    for (const solid of solids) {
      if (solid.box.max.y <= bottom || solid.box.min.y >= top) continue
      pushCircleOutOf(position, radius, solid)
      if (Math.abs(position.x - startX) > limit || Math.abs(position.z - startZ) > limit) return false
    }
  }
  return true
}

/**
 * Bordo più alto a cui ci si aggrappa saltando, misurato dal pavimento di partenza. Copre casse
 * alte, furgoni e container delle mappe (2,2–2,6 m); resta sotto l'arrampicata degli zombie
 * (3,2 m), quindi non crea rifugi irraggiungibili.
 */
export const MANTLE_MAX_HEIGHT = 2.7
/** Quanto avanti si cerca il bordo oltre il raggio del corpo. */
const MANTLE_PROBE = 0.3

/**
 * Bordo su cui tirarsi su davanti al corpo: la sommità più alta entro `MANTLE_MAX_HEIGHT` dal
 * pavimento `groundY`, oltre un gradino normale, con spazio libero sopra almeno da accovacciati.
 * Restituisce la quota del bordo o null.
 */
export function findMantleLedge(position: THREE.Vector3, direction: THREE.Vector3, radius: number, groundY: number, solids: readonly CollisionObstacle[]): number | null {
  const length = Math.hypot(direction.x, direction.z)
  if (length < 0.001) return null
  const x = position.x + (direction.x / length) * (radius + MANTLE_PROBE)
  const z = position.z + (direction.z / length) * (radius + MANTLE_PROBE)
  const ledge = getGroundHeight(x, z, groundY + MANTLE_MAX_HEIGHT - STEP_HEIGHT, radius, solids)
  if (ledge <= groundY + STEP_HEIGHT) return null
  // Sopra il bordo deve entrare un corpo accovacciato.
  for (const solid of querySolids(solids, x - radius, z - radius, x + radius, z + radius)) {
    const { box } = solid
    if (box.max.y <= ledge + 0.05 || box.min.y >= ledge + CROUCH_HEIGHT) continue
    if (overlapsFootprint(solid, x, z, radius)) return null
  }
  return ledge
}

/** Vero se un corpo alto `height` entra nella posizione senza toccare soffitti. */
export function hasHeadroom(position: THREE.Vector3, radius: number, height: number, solids: readonly CollisionObstacle[]): boolean {
  return getCeilingHeight(position.x, position.z, position.y, radius, solids) >= position.y + height
}

/** Velocità (m/s) con cui si scivola giù da una falda. */
const SLOPE_SLIDE = 5

/** Verso della falda su cui poggia il corpo, o null. */
function findSlope(position: THREE.Vector3, radius: number, solids: readonly CollisionObstacle[]): { x: number; z: number } | null {
  const footprint = radius * 0.55
  for (const solid of querySolids(solids, position.x - footprint, position.z - footprint, position.x + footprint, position.z + footprint)) {
    if (solid.slope && Math.abs(solid.box.max.y - position.y) < 0.05 && overlapsFootprint(solid, position.x, position.z, footprint)) return solid.slope
  }
  return null
}

/**
 * Sposta un corpo: movimento orizzontale con collisioni, salita dei gradini, discesa
 * agganciata alle scale, gravità, soffitti e confini dell'arena.
 */
export function moveBody(
  body: Body,
  displacement: THREE.Vector3,
  delta: number,
  radius: number,
  height: number,
  solids: readonly CollisionObstacle[],
  arenaLimit: number,
): MoveResult {
  const { position } = body
  // Suddivide gli spostamenti lunghi per non attraversare muri sottili.
  const length = Math.hypot(displacement.x, displacement.z)
  const steps = Math.max(1, Math.ceil(length / (radius * 0.8)))
  for (let step = 0; step < steps; step += 1) {
    position.x += displacement.x / steps
    position.z += displacement.z / steps
    resolveBodyCollisions(position, radius, height, solids)
    if (body.grounded) {
      const ground = getGroundHeight(position.x, position.z, position.y, radius, solids)
      if (ground > position.y) position.y = ground
    }
  }
  if (body.grounded && position.y > STEP_HEIGHT) {
    const slope = findSlope(position, radius, solids)
    if (slope) {
      position.x += slope.x * SLOPE_SLIDE * delta
      position.z += slope.z * SLOPE_SLIDE * delta
      resolveBodyCollisions(position, radius, height, solids)
    }
  }
  position.x = THREE.MathUtils.clamp(position.x, -arenaLimit, arenaLimit)
  position.z = THREE.MathUtils.clamp(position.z, -arenaLimit, arenaLimit)

  const ground = getGroundHeight(position.x, position.z, position.y, radius, solids)
  if (body.grounded && body.velocityY <= 0 && position.y - ground <= STEP_HEIGHT) {
    position.y = ground
    body.velocityY = 0
    return { landingSpeed: 0 }
  }

  body.velocityY -= GRAVITY * delta
  const nextY = position.y + body.velocityY * delta
  if (body.velocityY > 0) {
    const ceiling = getCeilingHeight(position.x, position.z, position.y, radius, solids)
    if (nextY + height > ceiling) {
      position.y = Math.max(position.y, ceiling - height)
      body.velocityY = 0
      body.grounded = false
      return { landingSpeed: 0 }
    }
  }
  if (nextY <= ground) {
    const landingSpeed = body.grounded ? 0 : -body.velocityY
    position.y = ground
    body.velocityY = 0
    body.grounded = true
    return { landingSpeed }
  }
  position.y = nextY
  body.grounded = false
  return { landingSpeed: 0 }
}

/** Sterzata locale: cerca la direzione libera più vicina a quella desiderata. */
export function steerBody(
  position: THREE.Vector3,
  desiredDirection: THREE.Vector3,
  radius: number,
  height: number,
  solids: readonly CollisionObstacle[],
): THREE.Vector3 {
  const desired = desiredDirection.clone().setY(0)
  if (desired.lengthSq() === 0) return desired
  desired.normalize()
  const probeDistance = radius + 0.85
  // La sonda avanza a piccoli passi salendo i gradini: una scala non è un ostacolo.
  const isBlocked = (direction: THREE.Vector3): boolean => {
    const probe = position.clone()
    const stepCount = 4
    for (let step = 0; step < stepCount; step += 1) {
      probe.addScaledVector(direction, probeDistance / stepCount)
      resolveBodyCollisions(probe, radius, height, solids)
      const ground = getGroundHeight(probe.x, probe.z, probe.y, radius, solids)
      if (ground > probe.y || probe.y - ground <= STEP_HEIGHT) probe.y = ground
    }
    const progress = (probe.x - position.x) * direction.x + (probe.z - position.z) * direction.z
    return progress < probeDistance * 0.7
  }
  if (!isBlocked(desired)) return desired
  for (const angle of [Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2, (3 * Math.PI) / 4, (-3 * Math.PI) / 4]) {
    const cosine = Math.cos(angle)
    const sine = Math.sin(angle)
    const candidate = new THREE.Vector3(desired.x * cosine - desired.z * sine, 0, desired.x * sine + desired.z * cosine)
    if (!isBlocked(candidate)) return candidate
  }
  return desired.multiplyScalar(-1)
}

const bounceHit: { solid: CollisionObstacle | null } = { solid: null }

/** Parete ruotata: si specchia la velocità sulla faccia davanti a cui si trova l'oggetto. */
function bounceOffTurned(position: THREE.Vector3, velocity: THREE.Vector3, solid: CollisionObstacle, turn: Turn): void {
  const { min, max } = solid.local ?? solid.box
  const x = localX(turn, position.x, position.z)
  const z = localZ(turn, position.x, position.z)
  let alongX = velocity.x * turn.cos - velocity.z * turn.sin
  let alongZ = velocity.x * turn.sin + velocity.z * turn.cos
  if (Math.max(min.x - x, x - max.x) > Math.max(min.z - z, z - max.z)) alongX *= -0.45
  else alongZ *= -0.45
  velocity.x = alongX * turn.cos + alongZ * turn.sin
  velocity.z = alongZ * turn.cos - alongX * turn.sin
}

/** Oggetto lanciato che rimbalza su muri e pavimenti (granate). */
export function stepBouncingProjectile(position: THREE.Vector3, velocity: THREE.Vector3, delta: number, solids: readonly CollisionObstacle[], radius = 0.12): void {
  velocity.y -= 16 * delta
  const travel = velocity.length() * delta
  if (travel > 0) {
    const direction = velocity.clone().normalize()
    const wallDistance = raycastObstacles(position, direction, travel + radius, solids, bounceHit)
    if (wallDistance !== null && Math.abs(direction.y) < 0.85) {
      // Rimbalzo: inverte la componente orizzontale dominante e smorza.
      if (bounceHit.solid?.turn) bounceOffTurned(position, velocity, bounceHit.solid, bounceHit.solid.turn)
      else if (Math.abs(direction.x) > Math.abs(direction.z)) velocity.x *= -0.45
      else velocity.z *= -0.45
      velocity.y *= 0.7
    } else {
      position.addScaledVector(velocity, delta)
    }
  }
  const ground = getGroundHeight(position.x, position.z, position.y + 0.1, radius, solids)
  if (position.y <= ground + radius) {
    position.y = ground + radius
    velocity.y = velocity.y < -1.5 ? velocity.y * -0.38 : 0
    velocity.x *= 0.72
    velocity.z *= 0.72
  }
  const ceiling = getCeilingHeight(position.x, position.z, position.y - radius, radius, solids)
  if (position.y + radius > ceiling && velocity.y > 0) {
    position.y = ceiling - radius
    velocity.y *= -0.3
  }
}
