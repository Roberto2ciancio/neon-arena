/**
 * Percorsi dentro un piano (strada, stanze, sottosuolo). Ogni piano ha una griglia di celle libere;
 * per ogni bersaglio si calcola un solo campo di distanze, condiviso da tutta l'orda. Chi ha la
 * linea libera va dritto, gli altri scendono lungo il campo e aggirano muri ed edifici.
 */
import type { CollisionObstacle } from './collision'
import { findArea } from './navigation'
import type { Point3 } from './navigation'
import { localX, localZ, turnBounds } from './orientation'
import type { FlatRect, Turn } from './orientation'
import { GROUND_AREA } from './structures'
import type { NavArea } from './structures'
import { getSolidsVersion } from './solidGrid'
import { STEP_HEIGHT } from './world'

const CELL = 0.5
/** Altezza del corpo da far passare: sopra, un solaio o un architrave non blocca. */
const BODY_HEIGHT = 1.7
/** Scarto di quota oltre cui il corpo è su una scala o in volo: niente griglia. */
const LEVEL_TOLERANCE = 0.6
/** Classi di ingombro: zombie comuni, corazzati e gonfi, boss. */
const CLEARANCES = [0.5, 0.8, 1.15] as const
const MAX_FIELDS = 24
/** Passi lungo il campo prima di mirare: smussa gli angoli. */
const LOOK_AHEAD = 4
/** Oltre questa distanza (m) il bersaglio può essere approssimato. */
const FAR_FROM_GOAL = 8
const DIAGONAL = 7
const STRAIGHT = 5
/** Deve superare il costo massimo di un passo: i secchi della coda sono circolari. */
const BUCKETS = 8
const FAR = 0xffffffff

interface AreaGrid {
  minX: number
  minZ: number
  columns: number
  rows: number
  blocked: Uint8Array
}

interface Field {
  grid: AreaGrid
  distance: Uint32Array
  used: number
}

export class GroundPaths {
  private grids = new Map<string, AreaGrid>()
  private fields = new Map<string, Field>()
  private solids: readonly CollisionObstacle[] = []
  private solidCount = -1
  private solidVersion = -1
  /** Campi calcolati finora (diagnostica e test). */
  computed = 0
  private budget = 1
  private clock = 0

  constructor(private readonly areas: readonly NavArea[], private readonly limit: number) {}

  /** A inizio frame: rifà le griglie se la lista dei solidi è cambiata e ridà il bilancio dei campi. */
  beginFrame(solids: readonly CollisionObstacle[], budget = 1): void {
    const version = getSolidsVersion(solids)
    if (solids !== this.solids || solids.length !== this.solidCount || version !== this.solidVersion) {
      this.solidVersion = version
      this.solids = solids
      this.solidCount = solids.length
      this.grids.clear()
      this.fields.clear()
    }
    this.budget = budget
    this.clock += 1
  }

  /**
   * Punto verso cui muoversi per aggirare gli ostacoli fra `from` e `to`, oppure null quando
   * conviene andare dritti (linea libera, piani diversi, bersaglio irraggiungibile).
   */
  next(from: Point3, to: Point3 & { area?: string }, radius: number, out: { x: number; z: number }): boolean {
    const area = findArea(from, this.areas)
    // Punto di passaggio di un altro piano: si sta attraversando una porta o una scala.
    if (to.area !== undefined && to.area !== area) return false
    const height = this.heightOf(area)
    if (Math.abs(from.y - height) > LEVEL_TOLERANCE) return false
    const size = CLEARANCES.findIndex((clearance) => radius <= clearance + 0.06)
    const clearance = size < 0 ? CLEARANCES.length - 1 : size
    const grid = this.gridFor(area, clearance)
    if (this.lineClear(grid, from, to)) return false
    const goal = this.nearestFree(grid, to)
    const start = this.nearestFree(grid, from)
    if (goal < 0 || start < 0 || start === goal) return false
    const far = Math.hypot(to.x - from.x, to.z - from.z) > FAR_FROM_GOAL
    const field = this.fieldFor(`${area}/${clearance}/${goal}`, grid, goal, far)
    if (!field || field.distance[start] === FAR) return false
    let current = start
    for (let step = 0; step < LOOK_AHEAD; step += 1) {
      const lower = this.lowestNeighbour(field, current)
      if (lower < 0) break
      const x = grid.minX + ((lower % grid.columns) + 0.5) * CELL
      const z = grid.minZ + (Math.floor(lower / grid.columns) + 0.5) * CELL
      if (step > 0 && !this.lineClear(grid, from, { x, z })) break
      out.x = x
      out.z = z
      current = lower
    }
    return current !== start
  }

  private heightOf(area: string): number {
    return area === GROUND_AREA ? 0 : this.areas.find((candidate) => candidate.id === area)?.y ?? 0
  }

  private gridFor(area: string, clearance: number): AreaGrid {
    const key = `${area}/${clearance}`
    let grid = this.grids.get(key)
    if (!grid) this.grids.set(key, (grid = this.buildGrid(area, CLEARANCES[clearance]!)))
    return grid
  }

  private buildGrid(id: string, clearance: number): AreaGrid {
    const area = this.areas.find((candidate) => candidate.id === id)
    // La griglia resta allineata agli assi: di un piano ruotato copre l'involucro.
    const bounds: FlatRect = !area ? { minX: -this.limit, maxX: this.limit, minZ: -this.limit, maxZ: this.limit } : area.turn ? turnBounds(area.turn, area) : area
    const { minX, minZ } = bounds
    const columns = Math.max(1, Math.ceil((bounds.maxX - minX) / CELL))
    const rows = Math.max(1, Math.ceil((bounds.maxZ - minZ) / CELL))
    const height = area?.y ?? 0
    const grid: AreaGrid = { minX, minZ, columns, rows, blocked: new Uint8Array(columns * rows) }
    // Blocca le celle il cui centro sta a meno di `margin` dal rettangolo (angoli arrotondati).
    const block = (x0: number, z0: number, x1: number, z1: number, margin: number, turn?: Turn) => {
      const rect = { minX: x0, maxX: x1, minZ: z0, maxZ: z1 }
      const outer = turn ? turnBounds(turn, rect) : rect
      const first = Math.max(0, Math.floor((outer.minX - margin - minX) / CELL))
      const last = Math.min(columns - 1, Math.floor((outer.maxX + margin - minX) / CELL))
      const top = Math.max(0, Math.floor((outer.minZ - margin - minZ) / CELL))
      const bottom = Math.min(rows - 1, Math.floor((outer.maxZ + margin - minZ) / CELL))
      for (let row = top; row <= bottom; row += 1) for (let column = first; column <= last; column += 1) {
        const cellX = minX + (column + 0.5) * CELL
        const cellZ = minZ + (row + 0.5) * CELL
        const x = turn ? localX(turn, cellX, cellZ) : cellX
        const z = turn ? localZ(turn, cellX, cellZ) : cellZ
        const dx = Math.max(x0 - x, 0, x - x1)
        const dz = Math.max(z0 - z, 0, z - z1)
        if (dx * dx + dz * dz < margin * margin || (dx === 0 && dz === 0)) grid.blocked[row * columns + column] = 1
      }
    }
    for (const solid of this.solids) {
      const { min, max } = solid.local ?? solid.box
      if (max.y <= height + STEP_HEIGHT || min.y >= height + BODY_HEIGHT) continue
      block(min.x, min.z, max.x, max.z, clearance, solid.turn)
    }
    if (area?.turn) {
      // Celle dell'involucro fuori dal piano ruotato.
      for (let cell = 0; cell < grid.blocked.length; cell += 1) {
        const x = minX + ((cell % columns) + 0.5) * CELL
        const z = minZ + (Math.floor(cell / columns) + 0.5) * CELL
        const px = localX(area.turn, x, z)
        const pz = localZ(area.turn, x, z)
        if (px < area.minX || px > area.maxX || pz < area.minZ || pz > area.maxZ) grid.blocked[cell] = 1
      }
    }
    if (area) for (const hole of area.holes) block(hole.minX, hole.minZ, hole.maxX, hole.maxZ, 0, area.turn)
    // In strada gli interni sono di un altro piano: ci si entra dalle porte, guidati dal grafo.
    else for (const other of this.areas) if (Math.abs(other.y) < 0.1) block(other.minX, other.minZ, other.maxX, other.maxZ, 0, other.turn)
    return grid
  }

  private cellOf(grid: AreaGrid, x: number, z: number): number {
    const column = Math.min(grid.columns - 1, Math.max(0, Math.floor((x - grid.minX) / CELL)))
    const row = Math.min(grid.rows - 1, Math.max(0, Math.floor((z - grid.minZ) / CELL)))
    return row * grid.columns + column
  }

  /** Cella del punto o la libera più vicina entro 2 m (chi sta addossato a un muro). */
  private nearestFree(grid: AreaGrid, point: { x: number; z: number }): number {
    const cell = this.cellOf(grid, point.x, point.z)
    if (!grid.blocked[cell]) return cell
    const column = cell % grid.columns
    const row = Math.floor(cell / grid.columns)
    let best = -1
    let bestDistance = Infinity
    for (let z = Math.max(0, row - 4); z <= Math.min(grid.rows - 1, row + 4); z += 1) {
      for (let x = Math.max(0, column - 4); x <= Math.min(grid.columns - 1, column + 4); x += 1) {
        const index = z * grid.columns + x
        if (grid.blocked[index]) continue
        const distance = Math.hypot(grid.minX + (x + 0.5) * CELL - point.x, grid.minZ + (z + 0.5) * CELL - point.z)
        if (distance < bestDistance) {
          best = index
          bestDistance = distance
        }
      }
    }
    return best
  }

  /** Linea libera fra due punti, a passi di mezza cella. Le celle attorno agli estremi non contano. */
  private lineClear(grid: AreaGrid, a: { x: number; z: number }, b: { x: number; z: number }): boolean {
    const length = Math.hypot(b.x - a.x, b.z - a.z)
    const steps = Math.ceil(length / (CELL / 2))
    for (let step = 1; step < steps; step += 1) {
      const t = step / steps
      const along = t * length
      if (along < CELL || length - along < CELL) continue
      if (grid.blocked[this.cellOf(grid, a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)]) return false
    }
    return true
  }

  private fieldFor(key: string, grid: AreaGrid, goal: number, far: boolean): Field | null {
    const cached = this.fields.get(key)
    if (cached) {
      cached.used = this.clock
      return cached
    }
    // Da lontano basta un campo con il bersaglio a un paio di metri: si ricalcola di rado.
    const near = far ? this.similarField(grid, goal, 4 * STRAIGHT) : null
    if (near) return near
    if (this.budget <= 0) return this.similarField(grid, goal, 12 * STRAIGHT)
    this.computed += 1
    this.budget -= 1
    if (this.fields.size >= MAX_FIELDS) {
      let oldest = ''
      let used = Infinity
      for (const [name, field] of this.fields) if (field.used < used) { oldest = name; used = field.used }
      this.fields.delete(oldest)
    }
    const field: Field = { grid, distance: computeField(grid, goal), used: this.clock }
    this.fields.set(key, field)
    return field
  }

  /** Campo già pronto di un bersaglio a meno di `limit` da quello voluto. */
  private similarField(grid: AreaGrid, goal: number, limit: number): Field | null {
    let best: Field | null = null
    let bestDistance = limit
    for (const field of this.fields.values()) {
      if (field.grid !== grid || field.distance[goal]! >= bestDistance) continue
      best = field
      bestDistance = field.distance[goal]!
    }
    if (best) best.used = this.clock
    return best
  }

  private lowestNeighbour(field: Field, cell: number): number {
    const { columns, rows } = field.grid
    const column = cell % columns
    const row = Math.floor(cell / columns)
    let best = -1
    let bestDistance = field.distance[cell]!
    for (let dz = -1; dz <= 1; dz += 1) for (let dx = -1; dx <= 1; dx += 1) {
      const x = column + dx
      const z = row + dz
      if (x < 0 || z < 0 || x >= columns || z >= rows) continue
      // Niente diagonali che tagliano lo spigolo di un ostacolo.
      if (dx !== 0 && dz !== 0 && (field.grid.blocked[row * columns + x] || field.grid.blocked[z * columns + column])) continue
      const distance = field.distance[z * columns + x]!
      if (distance < bestDistance) {
        best = z * columns + x
        bestDistance = distance
      }
    }
    return best
  }
}

/** Distanze da `goal` (Dijkstra con coda a secchi: i passi costano 5 o 7). */
function computeField(grid: AreaGrid, goal: number): Uint32Array {
  const { columns, rows, blocked } = grid
  const distance = new Uint32Array(columns * rows).fill(FAR)
  const buckets: number[][] = Array.from({ length: BUCKETS }, () => [])
  distance[goal] = 0
  buckets[0]!.push(goal)
  let pending = 1
  for (let cost = 0; pending > 0; cost += 1) {
    const bucket = buckets[cost % BUCKETS]!
    while (bucket.length > 0) {
      const cell = bucket.pop()!
      pending -= 1
      if (distance[cell] !== cost) continue
      const column = cell % columns
      const row = (cell - column) / columns
      for (let dz = -1; dz <= 1; dz += 1) for (let dx = -1; dx <= 1; dx += 1) {
        if (dx === 0 && dz === 0) continue
        const x = column + dx
        const z = row + dz
        if (x < 0 || z < 0 || x >= columns || z >= rows) continue
        const next = z * columns + x
        if (blocked[next]) continue
        const diagonal = dx !== 0 && dz !== 0
        if (diagonal && (blocked[row * columns + x] || blocked[z * columns + column])) continue
        const total = cost + (diagonal ? DIAGONAL : STRAIGHT)
        if (total >= distance[next]!) continue
        distance[next] = total
        buckets[total % BUCKETS]!.push(next)
        pending += 1
      }
    }
  }
  return distance
}
