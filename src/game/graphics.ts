import type { RenderScaleRange } from './dynamicResolution'

export type GraphicsQuality = 'low' | 'medium' | 'high'

export interface GraphicsSettings {
  /** Pixel ratio minimo e massimo fra cui si muove la risoluzione dinamica. */
  renderScale: RenderScaleRange
  shadows: boolean
  staticLights: number
}

export function normalizeGraphicsQuality(value: unknown): GraphicsQuality {
  return value === 'low' || value === 'high' ? value : 'medium'
}

/**
 * Senza GPU (`softwareRenderer.ts`) i materiali costano alla CPU per ogni pixel: risoluzione interna
 * fra 0,4 e 0,5, niente ombre né luci statiche, qualunque preset sia scelto.
 */
const SOFTWARE_SETTINGS: GraphicsSettings = { renderScale: { min: 0.4, max: 0.5 }, shadows: false, staticLights: 0 }

export function getGraphicsSettings(quality: GraphicsQuality, software = false): GraphicsSettings {
  if (software) return SOFTWARE_SETTINGS
  switch (quality) {
    case 'low': return { renderScale: { min: 0.7, max: 1 }, shadows: false, staticLights: 0 }
    case 'high': return { renderScale: { min: 0.85, max: 1.5 }, shadows: true, staticLights: 4 }
    default: return { renderScale: { min: 0.75, max: 1 }, shadows: true, staticLights: 2 }
  }
}
