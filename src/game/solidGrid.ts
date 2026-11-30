import type { CollisionObstacle } from './collision'

/** Lato di una cella (m): un corpo e i suoi controlli toccano di solito 1–4 celle. */
const CELL = 4
/** Spostamento della chiave per coordinate di cella negative (arene fino a ±130 km). */
const OFFSET = 32768

interface Grid {
  length: number
  cells: Map<number, number[]>
  stamp: Uint32Array
  mark: number
}

const grids = new WeakMap<readonly CollisionObstacle[], Grid>()
const versions = new WeakMap<readonly CollisionObstacle[], number>()
let enabled = true
/** Risultato e indici riusati a ogni richiesta: nessuna allocazione nel ciclo di gioco. */
const result: CollisionObstacle[] = []
const indexes: number[] = []

/** Solo per test e diagnostica: con false si torna alla scansione completa di tutti i solidi. */
export function setSolidGridEnabled(value: boolean): void {
  enabled = value
}

/** Da chiamare dopo ogni modifica della lista (porte, torrette, barricate). */
export function markSolidsChanged(solids: readonly CollisionObstacle[]): void {
  grids.delete(solids)
  versions.set(solids, getSolidsVersion(solids) + 1)
}

/** Cresce a ogni modifica segnalata: chi tiene dati derivati dalla lista sa quando rifarli. */
export function getSolidsVersion(solids: readonly CollisionObstacle[]): number {
  return versions.get(solids) ?? 0
}

const ascending = (a: number, b: number): number => a - b

const cellOf = (value: number): number => Math.floor(value / CELL) + OFFSET

function build(solids: readonly CollisionObstacle[]): Grid {
  const cells = new Map<number, number[]>()
  solids.forEach(({ box }, index) => {
    for (let x = cellOf(box.min.x); x <= cellOf(box.max.x); x += 1) {
      for (let z = cellOf(box.min.z); z <= cellOf(box.max.z); z += 1) {
        const key = x * 65536 + z
        let cell = cells.get(key)
        if (!cell) cells.set(key, (cell = []))
        cell.push(index)
      }
    }
  })
  return { length: solids.length, cells, stamp: new Uint32Array(solids.length), mark: 0 }
}

/**
 * Solidi la cui impronta orizzontale può toccare il rettangolo dato, nell'ordine della lista
 * (le risoluzioni delle collisioni restano identiche alla scansione completa) e senza doppioni.
 * La griglia si costruisce alla prima richiesta e si rifà se la lista cambia lunghezza.
 * L'array restituito è condiviso: vale fino alla richiesta successiva (va usato subito).
 */
export function querySolids(solids: readonly CollisionObstacle[], minX: number, minZ: number, maxX: number, maxZ: number): readonly CollisionObstacle[] {
  if (!enabled || solids.length < 24) return solids
  let grid = grids.get(solids)
  if (!grid || grid.length !== solids.length) {
    grid = build(solids)
    grids.set(solids, grid)
  }
  grid.mark += 1
  if (grid.mark >= 0xffffffff) {
    grid.stamp.fill(0)
    grid.mark = 1
  }
  indexes.length = 0
  const x0 = cellOf(minX)
  const x1 = cellOf(maxX)
  const z0 = cellOf(minZ)
  const z1 = cellOf(maxZ)
  if ((x1 - x0 + 1) * (z1 - z0 + 1) > grid.cells.size) return solids
  for (let x = x0; x <= x1; x += 1) {
    for (let z = z0; z <= z1; z += 1) {
      const cell = grid.cells.get(x * 65536 + z)
      if (!cell) continue
      for (const index of cell) {
        if (grid.stamp[index] === grid.mark) continue
        grid.stamp[index] = grid.mark
        indexes.push(index)
      }
    }
  }
  indexes.sort(ascending)
  result.length = indexes.length
  for (let index = 0; index < indexes.length; index += 1) result[index] = solids[indexes[index]!]!
  return result
}
