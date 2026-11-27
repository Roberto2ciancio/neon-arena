import { describe, expect, it } from 'vitest'
import { getGraphicsSettings, normalizeGraphicsQuality } from './graphics'

describe('impostazioni grafiche', () => {
  it('recupera il preset medio per valori non validi', () => {
    expect(normalizeGraphicsQuality('low')).toBe('low')
    expect(normalizeGraphicsQuality('high')).toBe('high')
    expect(normalizeGraphicsQuality('invalid')).toBe('medium')
    expect(normalizeGraphicsQuality(null)).toBe('medium')
  })

  it('riserva ombre e risoluzione maggiore ai preset medio e alto', () => {
    expect(getGraphicsSettings('low')).toEqual({ renderScale: { min: 0.7, max: 1 }, shadows: false, staticLights: 0 })
    expect(getGraphicsSettings('medium')).toEqual({ renderScale: { min: 0.75, max: 1 }, shadows: true, staticLights: 2 })
    expect(getGraphicsSettings('high')).toEqual({ renderScale: { min: 0.85, max: 1.5 }, shadows: true, staticLights: 4 })
  })
})
