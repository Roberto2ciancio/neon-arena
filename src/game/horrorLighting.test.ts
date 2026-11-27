import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { getColorGrade } from './colorGrading'
import { DEFAULT_THEME, MAPS } from './maps'
import { FLASHLIGHT, FLASHLIGHT_SHADOW_ENEMIES, getFlashlightShadowSize, HORROR_LIGHTING, pickShadowCasters, toHorrorTheme } from './horrorLighting'

const hsl = (hex: number) => new THREE.Color(hex).getHSL({ h: 0, s: 0, l: 0 })

describe('illuminazione horror', () => {
  it('ogni mappa diventa più buia e meno satura, con nebbia più densa', () => {
    for (const theme of [DEFAULT_THEME, ...MAPS.map((map) => map.theme ?? DEFAULT_THEME)]) {
      const horror = toHorrorTheme(theme)
      for (const key of ['background', 'fog', 'skyHorizon', 'skyGlow', 'hemisphereSky'] as const) {
        expect(hsl(horror[key]).l).toBeLessThanOrEqual(hsl(theme[key]).l + 1e-6)
        expect(hsl(horror[key]).s).toBeLessThanOrEqual(hsl(theme[key]).s * 0.6 + 0.02)
      }
      expect(horror.keyIntensity).toBeLessThan(theme.keyIntensity * 0.6)
      expect(horror.fogDensity).toBeGreaterThan(theme.fogDensity)
      expect(horror.fogDensity).toBeLessThanOrEqual(0.035)
    }
  })

  it('la luce ambiente resta contenuta (scelta 2026-11-27: buio leggibile, non cupo) e la luna non proietta ombre', () => {
    expect(HORROR_LIGHTING.hemisphereIntensity).toBeLessThanOrEqual(0.9)
    expect(HORROR_LIGHTING.keyShadow).toBe(false)
    expect(FLASHLIGHT.distance).toBeGreaterThanOrEqual(20)
    expect(FLASHLIGHT.angle).toBeLessThan(Math.PI / 4)
  })

  it('ombra della torcia 1024 sul medio e sull’alto, nessuna sul basso', () => {
    expect(getFlashlightShadowSize('low')).toBe(0)
    expect(getFlashlightShadowSize('medium')).toBe(1024)
    expect(getFlashlightShadowSize('high')).toBe(1024)
  })

  it('la correzione colore di ogni mappa è desaturata con vignetta marcata', () => {
    for (const map of MAPS) {
      const grade = getColorGrade(map.id)
      expect(grade.saturation).toBeLessThanOrEqual(0.8)
      expect(grade.vignette).toBeGreaterThanOrEqual(0.4)
    }
  })
})

describe('ombre della torcia solo per gli zombie più vicini', () => {
  it('sceglie i più vicini fino al limite, senza allocare un nuovo array', () => {
    const out: boolean[] = []
    pickShadowCasters([9, 2, 30, 4, 1, 15, 7, 3], 3, out)
    expect(out).toEqual([false, true, false, false, true, false, false, true])
    pickShadowCasters([5, 6], 3, out)
    expect(out).toEqual([true, true])
  })

  it('limite di 6 zombie con ombra', () => {
    expect(FLASHLIGHT_SHADOW_ENEMIES).toBe(6)
  })
})
