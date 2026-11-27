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

export function getGraphicsSettings(quality: GraphicsQuality): GraphicsSettings {
  switch (quality) {
    case 'low': return { renderScale: { min: 0.7, max: 1 }, shadows: false, staticLights: 0 }
    case 'high': return { renderScale: { min: 0.85, max: 1.5 }, shadows: true, staticLights: 4 }
    default: return { renderScale: { min: 0.75, max: 1 }, shadows: true, staticLights: 2 }
  }
}
