import type { GraphicsQuality } from './graphics'

export const AUTO_QUALITY_MIN_FPS = 50
export const AUTO_QUALITY_DELAY_MS = 10000
const AUTO_QUALITY_COOLDOWN_MS = 10000

/**
 * Ultima risorsa: il preset scende solo quando la risoluzione dinamica è già al minimo da
 * 10 s e gli FPS restano bassi. Cambiare preset ricompila gli shader (scatto), la
 * risoluzione dinamica no: finché lei ha margine, il preset resta quello scelto.
 */
export class AutomaticQuality {
  private lowSince: number | null = null
  private cooldownUntil = 0

  reset(): void {
    this.lowSince = null
  }

  sample(quality: GraphicsQuality, fps: number, now: number, atScaleFloor: boolean): GraphicsQuality | null {
    if (quality === 'low' || !atScaleFloor || !Number.isFinite(fps) || fps <= 0 || fps >= AUTO_QUALITY_MIN_FPS) {
      this.reset()
      return null
    }
    if (this.lowSince === null) this.lowSince = now
    if (now < this.cooldownUntil || now - this.lowSince < AUTO_QUALITY_DELAY_MS) return null
    this.reset()
    this.cooldownUntil = now + AUTO_QUALITY_COOLDOWN_MS
    return quality === 'high' ? 'medium' : 'low'
  }
}
