/**
 * Rotazioni attorno all'asse verticale per le parti delle mappe non allineate agli assi.
 * Una parte ruotata tiene le sue misure dritte e un `Turn`: i controlli portano il punto nel
 * sistema locale. Stesso verso di `Object3D.rotation.y`. Modulo puro, senza allocazioni nei controlli.
 */
export interface Turn {
  /** Perno. */
  x: number
  z: number
  yaw: number
  cos: number
  sin: number
}

export interface FlatRect {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}

export function createTurn(x: number, z: number, yaw: number | undefined): Turn | undefined {
  return yaw ? { x, z, yaw, cos: Math.cos(yaw), sin: Math.sin(yaw) } : undefined
}

export function localX(turn: Turn, x: number, z: number): number {
  return turn.x + (x - turn.x) * turn.cos - (z - turn.z) * turn.sin
}

export function localZ(turn: Turn, x: number, z: number): number {
  return turn.z + (x - turn.x) * turn.sin + (z - turn.z) * turn.cos
}

export function worldX(turn: Turn, x: number, z: number): number {
  return turn.x + (x - turn.x) * turn.cos + (z - turn.z) * turn.sin
}

export function worldZ(turn: Turn, x: number, z: number): number {
  return turn.z - (x - turn.x) * turn.sin + (z - turn.z) * turn.cos
}

/** Punto portato dal sistema locale al mondo (copia con le altre proprietà invariate). */
export function turnPoint<T extends { x: number; z: number }>(turn: Turn, point: T): T {
  return { ...point, x: worldX(turn, point.x, point.z), z: worldZ(turn, point.x, point.z) }
}

/** Rettangolo allineato agli assi che contiene quello ruotato. */
export function turnBounds(turn: Turn, rect: FlatRect): FlatRect {
  const xs = [worldX(turn, rect.minX, rect.minZ), worldX(turn, rect.maxX, rect.minZ), worldX(turn, rect.minX, rect.maxZ), worldX(turn, rect.maxX, rect.maxZ)]
  const zs = [worldZ(turn, rect.minX, rect.minZ), worldZ(turn, rect.maxX, rect.minZ), worldZ(turn, rect.minX, rect.maxZ), worldZ(turn, rect.maxX, rect.maxZ)]
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) }
}

/** Pianta di un edificio o di un ostacolo di mappa, eventualmente ruotata sul proprio centro. */
export interface Footprint {
  x: number
  z: number
  width: number
  depth: number
  rotation?: number
}

/** Punto del mondo nel sistema di una pianta, con l'origine nel suo centro. */
export function toFootprint(footprint: Footprint, x: number, z: number): { x: number; z: number } {
  const dx = x - footprint.x
  const dz = z - footprint.z
  if (!footprint.rotation) return { x: dx, z: dz }
  const cos = Math.cos(footprint.rotation)
  const sin = Math.sin(footprint.rotation)
  return { x: dx * cos - dz * sin, z: dx * sin + dz * cos }
}

/** Punto relativo al centro di una pianta portato nel mondo. */
export function fromFootprint(footprint: Footprint, x: number, z: number): { x: number; z: number } {
  if (!footprint.rotation) return { x: footprint.x + x, z: footprint.z + z }
  const cos = Math.cos(footprint.rotation)
  const sin = Math.sin(footprint.rotation)
  return { x: footprint.x + x * cos + z * sin, z: footprint.z - x * sin + z * cos }
}

/** Vero se il punto è fuori dalla pianta allargata di `margin` su ogni lato. */
export function isOutsideFootprint(footprint: Footprint, x: number, z: number, margin: number): boolean {
  const local = toFootprint(footprint, x, z)
  return Math.abs(local.x) >= footprint.width / 2 + margin || Math.abs(local.z) >= footprint.depth / 2 + margin
}
