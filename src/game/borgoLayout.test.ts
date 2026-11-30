import { describe, expect, it } from 'vitest'
import { getMapUnderground } from './mapGeometry'
import { BORGO_CAVA } from './maps'
import { fromFootprint, isOutsideFootprint } from './orientation'
import type { Footprint } from './orientation'
import { getDoorPoints } from './structures'

type Piece = Footprint & { id: string }

/** Teorema dell'asse di separazione fra due piante ruotate; `slack` è la compenetrazione tollerata. */
function overlap(a: Footprint, b: Footprint, slack: number): boolean {
  const corners = (p: Footprint) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => fromFootprint(p, sx! * p.width / 2, sz! * p.depth / 2))
  const ca = corners(a)
  const cb = corners(b)
  for (const yaw of [a.rotation ?? 0, b.rotation ?? 0]) for (const angle of [yaw, yaw + Math.PI / 2]) {
    const project = (points: { x: number; z: number }[]) => points.map((p) => p.x * Math.cos(angle) - p.z * Math.sin(angle))
    const pa = project(ca)
    const pb = project(cb)
    if (Math.max(...pa) - slack <= Math.min(...pb) || Math.max(...pb) - slack <= Math.min(...pa)) return false
  }
  return true
}

describe('pianta di Borgo Cava', () => {
  const pieces: Piece[] = [...BORGO_CAVA.buildings, ...BORGO_CAVA.obstacles]

  it('non è ortogonale: edifici e muri hanno angoli diversi', () => {
    for (const building of BORGO_CAVA.buildings) expect(building.rotation, building.id).toBeTruthy()
    expect(new Set(pieces.map((piece) => (piece.rotation ?? 0).toFixed(2))).size).toBeGreaterThan(20)
  })

  it('edifici e ostacoli non si compenetrano', () => {
    const clashes: string[] = []
    pieces.forEach((a, index) => pieces.slice(index + 1).forEach((b) => {
      // I tratti dello stesso muro curvo si toccano per costruzione; i barili sono tondi, si toccano solo le loro scatole.
      if (a.id.startsWith('barrels') && b.id.startsWith('barrels')) return
      if (a.id.replace(/-\d+$/, '') !== b.id.replace(/-\d+$/, '') && overlap(a, b, 0.02)) clashes.push(`${a.id} con ${b.id}`)
    }))
    expect(clashes).toEqual([])
  })

  it('porte, estrazione, generatore, partenza e postazioni in strada sono libere', () => {
    const spots = [
      ...BORGO_CAVA.buildings.flatMap((building) => building.doors.map((side) => ({ id: `${building.id}/${side}`, ...getDoorPoints(building, side).outside }))),
      { id: 'partenza', ...BORGO_CAVA.playerSpawn }, { id: 'estrazione', ...BORGO_CAVA.extraction }, { id: 'generatore', ...BORGO_CAVA.generator! },
      ...BORGO_CAVA.stations.filter((station) => station.y === 0),
    ]
    for (const spot of spots) for (const obstacle of BORGO_CAVA.obstacles) expect(isOutsideFootprint(obstacle, spot.x, spot.z, 0.5), `${spot.id} in ${obstacle.id}`).toBe(true)
  })

  it('nessun pezzo copre le scale della galleria', () => {
    for (const o of getMapUnderground(BORGO_CAVA).openings) {
      const opening = { x: (o.minX + o.maxX) / 2, z: (o.minZ + o.maxZ) / 2, width: o.maxX - o.minX, depth: o.maxZ - o.minZ }
      for (const piece of pieces) expect(overlap(piece, opening, 0), piece.id).toBe(false)
    }
  })
})
