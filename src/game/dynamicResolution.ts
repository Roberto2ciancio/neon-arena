export interface RenderScaleRange {
  min: number
  max: number
}

const STEP = 0.05
const WINDOW = 30
const MIN_SAMPLES = 10
/** Sopra questa media (ms) la risoluzione scende, sotto quella risale: in mezzo resta ferma. */
const SLOW_MS = 18
const FAST_MS = 15
const DOWN_WAIT_MS = 1000
const UP_WAIT_MS = 2000
/**
 * Un frame isolato più lungo è una pausa o una scheda in secondo piano, non carico di rendering;
 * dal terzo di fila invece il PC è davvero lento e conta (limitato a questo valore).
 */
const LONG_FRAME_MS = 250
const LONG_STREAK_COUNTS = 3

/**
 * Pixel ratio adattivo: scende a passi quando i frame sono lenti e risale quando c'è margine,
 * senza toccare preset, luci o materiali (nessuna ricompilazione degli shader).
 */
export class DynamicResolution {
  private range: RenderScaleRange
  private current: number
  private readonly samples: number[] = []
  private lastChange: number | null = null
  private longStreak = 0

  constructor(range: RenderScaleRange, private readonly devicePixelRatio: number) {
    this.range = range
    this.current = this.ceiling
  }

  get pixelRatio(): number {
    return this.current
  }

  get atFloor(): boolean {
    return this.current <= this.range.min + 1e-6
  }

  private get ceiling(): number {
    return Math.max(this.range.min, Math.min(this.devicePixelRatio || 1, this.range.max))
  }

  sample(frameMs: number, now: number): number | null {
    if (!Number.isFinite(frameMs) || frameMs <= 0) return null
    if (frameMs > LONG_FRAME_MS) {
      this.longStreak += 1
      if (this.longStreak < LONG_STREAK_COUNTS) return null
      frameMs = LONG_FRAME_MS
    } else {
      this.longStreak = 0
    }
    if (this.lastChange === null) this.lastChange = now
    this.samples.push(frameMs)
    if (this.samples.length > WINDOW) this.samples.shift()
    if (this.samples.length < MIN_SAMPLES) return null
    const average = this.samples.reduce((sum, value) => sum + value, 0) / this.samples.length
    const waited = now - this.lastChange
    let next = this.current
    if (average > SLOW_MS && waited >= DOWN_WAIT_MS) next = Math.max(this.range.min, this.current - STEP)
    else if (average < FAST_MS && waited >= UP_WAIT_MS) next = Math.min(this.ceiling, this.current + STEP)
    next = Math.round(next * 1000) / 1000
    if (Math.abs(next - this.current) < 1e-6) return null
    this.current = next
    this.lastChange = now
    return next
  }

  reset(range?: RenderScaleRange): void {
    if (range) this.range = range
    this.current = this.ceiling
    this.samples.length = 0
    this.lastChange = null
    this.longStreak = 0
  }
}
