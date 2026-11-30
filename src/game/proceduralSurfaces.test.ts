import { describe, expect, it } from 'vitest'
import { createSurfaceData, getProceduralMaps, SURFACE_KINDS } from './proceduralSurfaces'

const SIZE = 128

describe('superfici generate', () => {
  for (const kind of SURFACE_KINDS) {
    const data = createSurfaceData(kind, SIZE)

    it(`${kind}: deterministica, varia e con rilievo`, () => {
      expect(createSurfaceData(kind, SIZE).color).toEqual(data.color)
      const greens = Array.from({ length: SIZE * SIZE }, (_, index) => data.color[index * 4 + 1]!)
      const mean = greens.reduce((sum, value) => sum + value, 0) / greens.length
      const spread = Math.sqrt(greens.reduce((sum, value) => sum + (value - mean) ** 2, 0) / greens.length)
      expect(spread).toBeGreaterThan(5)
      expect(mean).toBeGreaterThan(20)
      expect(mean).toBeLessThan(225)
      expect(data.normal.some((value, index) => index % 4 === 0 && Math.abs(value - 128) > 12)).toBe(true)
    })

    it(`${kind}: si ripete senza giunte`, () => {
      const jump = (from: (line: number) => number, to: (line: number) => number) => {
        let total = 0
        for (let line = 0; line < SIZE; line += 1) total += Math.abs(data.color[from(line) * 4 + 1]! - data.color[to(line) * 4 + 1]!)
        return total / SIZE
      }
      // Salto medio fra righe (o colonne) vicine all'interno: il bordo non deve superarlo di molto.
      const column = (x: number) => (line: number) => line * SIZE + x
      const row = (y: number) => (line: number) => y * SIZE + line
      let worstColumn = 0
      let worstRow = 0
      for (let index = 1; index < SIZE; index += 1) {
        worstColumn = Math.max(worstColumn, jump(column(index - 1), column(index)))
        worstRow = Math.max(worstRow, jump(row(index - 1), row(index)))
      }
      expect(jump(column(SIZE - 1), column(0))).toBeLessThanOrEqual(worstColumn * 1.1)
      expect(jump(row(SIZE - 1), row(0))).toBeLessThanOrEqual(worstRow * 1.1)
    })
  }

  it('le texture sono condivise, le copie con ripetizione usano la stessa immagine', () => {
    expect(getProceduralMaps('tiles').map).toBe(getProceduralMaps('tiles').map)
    const scaled = getProceduralMaps('tiles', 3).map
    expect(scaled.repeat.x).toBe(3)
    expect(scaled.source).toBe(getProceduralMaps('tiles').map.source)
  })
})
