/**
 * Tetti a due falde. Sotto le falde resta una soffitta percorribile (il vecchio tetto piano con
 * muri perimetrali), quindi piani e percorsi non cambiano. Collisioni a gradoni con una pendenza
 * che fa scivolare giù chi ci finisce sopra: nessun rifugio irraggiungibile. Misure pure, senza Three.js.
 */

/** Altezza dei muri della soffitta: un corpo in piedi ci sta anche contro il muro. */
export const ATTIC_WALL = 2.1
/** Pendenza delle falde (circa 23°). */
export const ROOF_PITCH = 0.42
export const ROOF_STEPS = 5
/** Sporgenza di gronda e timpano (solo grafica). */
export const ROOF_OVERHANG = 0.45
const GABLE_THICKNESS = 0.3

export interface RoofPlan {
  x: number
  z: number
  width: number
  depth: number
  /** Quota del pavimento della soffitta. */
  baseY: number
}

export interface RoofShape {
  /** Il colmo corre lungo il lato più lungo. */
  alongX: boolean
  halfSpan: number
  halfLength: number
  eavesY: number
  ridgeY: number
}

export interface RoofBox {
  kind: 'roof' | 'gable'
  min: [number, number, number]
  max: [number, number, number]
  /** Verso di scivolamento nel sistema dell'edificio. */
  slope?: { x: number; z: number }
}

export function getRoofShape(plan: RoofPlan): RoofShape {
  const alongX = plan.width >= plan.depth
  const halfSpan = (alongX ? plan.depth : plan.width) / 2
  const eavesY = plan.baseY + ATTIC_WALL
  return { alongX, halfSpan, halfLength: (alongX ? plan.width : plan.depth) / 2, eavesY, ridgeY: eavesY + halfSpan * ROOF_PITCH }
}

export function getRoofBoxes(plan: RoofPlan): RoofBox[] {
  const shape = getRoofShape(plan)
  const boxes: RoofBox[] = []
  const rise = (shape.ridgeY - shape.eavesY) / ROOF_STEPS
  // `across` è la distanza dal colmo, `along` quella dal centro lungo il colmo.
  const push = (kind: RoofBox['kind'], across0: number, across1: number, along0: number, along1: number, y0: number, y1: number, slope?: number) => {
    boxes.push({
      kind,
      min: shape.alongX ? [plan.x + along0, y0, plan.z + across0] : [plan.x + across0, y0, plan.z + along0],
      max: shape.alongX ? [plan.x + along1, y1, plan.z + across1] : [plan.x + across1, y1, plan.z + along1],
      ...(slope ? { slope: shape.alongX ? { x: 0, z: slope } : { x: slope, z: 0 } } : {}),
    })
  }
  for (let step = 0; step < ROOF_STEPS; step += 1) {
    const outer = shape.halfSpan * (1 - step / ROOF_STEPS)
    const inner = shape.halfSpan * (1 - (step + 1) / ROOF_STEPS)
    const y0 = shape.eavesY + rise * step
    const y1 = y0 + rise
    push('roof', inner, outer, -shape.halfLength, shape.halfLength, y0, y1, 1)
    push('roof', -outer, -inner, -shape.halfLength, shape.halfLength, y0, y1, -1)
    if (inner <= 0.01) continue
    for (const side of [-1, 1]) {
      const edge = side * shape.halfLength
      push('gable', -inner, inner, Math.min(edge, edge - side * GABLE_THICKNESS), Math.max(edge, edge - side * GABLE_THICKNESS), y0, y1)
    }
  }
  return boxes
}
