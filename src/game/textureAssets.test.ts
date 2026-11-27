import { describe, expect, it } from 'vitest'
import { getPhotographicMaterialMaps, surfaceKindForPalette } from './textureAssets'

describe('materiali fotografici locali', () => {
  it('assegna la superficie corretta alle palette esistenti', () => {
    expect(surfaceKindForPalette('#68737b')).toBe('metal')
    expect(surfaceKindForPalette('#48535f')).toBe('concrete')
    expect(surfaceKindForPalette('#252e3b')).toBe('asphalt')
  })

  it('usa il fallback procedurale finché gli asset non sono caricati', () => {
    expect(getPhotographicMaterialMaps('asphalt', 2)).toBeNull()
  })
})
