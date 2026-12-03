import { describe, expect, it } from 'vitest'
import { OSTIA_FACADE_ROWS, OSTIA_SHOPS } from './ostiaShops'
import { buildShops, facadeUnits } from './shops'

describe('fronti dei palazzi sul piazzale', () => {
  it('il piano terra riempie il fronte senza coprire le vetrine dei negozi veri', () => {
    for (const row of OSTIA_FACADE_ROWS) {
      const units = facadeUnits(row, OSTIA_SHOPS)
      const shops = OSTIA_SHOPS.filter((shop) => shop.facing === (row.facing === 'east' ? 'east' : 'west') && Math.abs(shop.x - row.x) < 1)
      expect(shops.length, row.id).toBeGreaterThan(0)
      expect(units.length, row.id).toBeGreaterThan(3)
      expect(units.some((unit) => unit.kind === 'portone'), `${row.id}: almeno un portone`).toBe(true)
      for (const unit of units) {
        expect(unit.zMin).toBeGreaterThanOrEqual(row.zMin - 1e-6)
        expect(unit.zMax).toBeLessThanOrEqual(row.zMax + 1e-6)
        for (const shop of shops) {
          const overlap = unit.zMax > shop.z - shop.width / 2 && unit.zMin < shop.z + shop.width / 2
          expect(overlap, `${row.id}: unità ${unit.zMin.toFixed(1)}–${unit.zMax.toFixed(1)} sopra ${shop.id}`).toBe(false)
        }
      }
    }
  })

  it('i fronti finiscono negli stessi lotti dei negozi (nessuna draw call in più)', () => {
    const plain = buildShops(OSTIA_SHOPS)
    const dressed = buildShops(OSTIA_SHOPS, OSTIA_FACADE_ROWS)
    expect(dressed.children.length).toBe(plain.children.length)
    const vertices = (group: typeof plain) => group.children.reduce((sum, mesh: any) => sum + mesh.geometry.getAttribute('position').count, 0)
    expect(vertices(dressed)).toBeGreaterThan(vertices(plain) + 20000)
  })
})
