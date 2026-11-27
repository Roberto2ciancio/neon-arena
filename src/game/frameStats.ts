export interface FrameSummary {
  averageFps: number
  /** FPS medi del peggior 1% dei frame. */
  lowFps1: number
  p95Ms: number
  maxMs: number
}

/** Durate dei frame recenti (anello di capacità fissa) e loro riassunto. */
export class FrameStats {
  private readonly frames: Float64Array
  private next = 0
  private size = 0

  constructor(capacity = 600) {
    this.frames = new Float64Array(Math.max(1, capacity))
  }

  push(frameMs: number): void {
    if (!Number.isFinite(frameMs) || frameMs <= 0) return
    this.frames[this.next] = frameMs
    this.next = (this.next + 1) % this.frames.length
    this.size = Math.min(this.size + 1, this.frames.length)
  }

  reset(): void {
    this.next = 0
    this.size = 0
  }

  get count(): number {
    return this.size
  }

  summary(): FrameSummary {
    if (this.size === 0) return { averageFps: 0, lowFps1: 0, p95Ms: 0, maxMs: 0 }
    const sorted = Array.from(this.frames.subarray(0, this.size)).sort((a, b) => a - b)
    const total = sorted.reduce((sum, value) => sum + value, 0)
    const worstCount = Math.max(1, Math.floor(sorted.length * 0.01))
    const worst = sorted.slice(sorted.length - worstCount)
    const worstAverage = worst.reduce((sum, value) => sum + value, 0) / worstCount
    return {
      averageFps: 1000 / (total / sorted.length),
      lowFps1: 1000 / worstAverage,
      p95Ms: sorted[Math.max(0, Math.ceil(sorted.length * 0.95) - 1)]!,
      maxMs: sorted[sorted.length - 1]!,
    }
  }
}
