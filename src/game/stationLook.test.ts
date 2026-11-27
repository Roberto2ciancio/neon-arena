import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { STATION_COLORS, STATION_GLOW } from './equipmentModels'

describe('postazioni senza neon (tappa 4)', () => {
  it('colori spenti: niente tinte sature né troppo chiare', () => {
    for (const color of Object.values(STATION_COLORS)) {
      const hsl = new THREE.Color(color).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace)
      expect(hsl.s).toBeLessThanOrEqual(0.55)
      expect(hsl.l).toBeLessThanOrEqual(0.6)
    }
  })

  it('ologramma, fascio e bordi luminosi tenui', () => {
    expect(STATION_GLOW.hologramOpacity).toBeLessThanOrEqual(0.4)
    expect(STATION_GLOW.beamOpacity).toBeLessThanOrEqual(0.06)
    expect(STATION_GLOW.accentEmissive).toBeLessThanOrEqual(0.6)
  })
})
