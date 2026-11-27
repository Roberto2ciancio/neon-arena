/**
 * Luci vere della partita: un numero fisso di PointLight (nessuna ricompilazione degli shader)
 * che si spostano sulle sorgenti della mappa più vicine al giocatore, con dissolvenza.
 */
import * as THREE from 'three'
import { pickNearestLights } from './lampPosts'
import type { LightSource } from './lampPosts'

/** Ogni quanto si ricalcolano le sorgenti più vicine (s). */
const PICK_INTERVAL = 0.3
/** Velocità della dissolvenza (livello al secondo). */
const FADE_SPEED = 2.5
/** Oltre questa distanza una sorgente non illumina nulla di visibile. */
const MAX_DISTANCE = 45

export class FollowLights {
  readonly lights: THREE.PointLight[]
  private sources: readonly LightSource[] = []
  private readonly assigned: number[]
  private readonly level: number[]
  private desired: number[] = []
  private count = 0
  private timer = 0

  constructor(max: number) {
    this.lights = Array.from({ length: max }, () => {
      const light = new THREE.PointLight(0xffffff, 0, 1)
      light.visible = false
      return light
    })
    this.assigned = this.lights.map(() => -1)
    this.level = this.lights.map(() => 0)
  }

  /** Mappa nuova: le luci si spengono e ripartono dalle sue sorgenti. */
  setSources(sources: readonly LightSource[]): void {
    this.sources = sources
    this.assigned.fill(-1)
    this.level.fill(0)
    this.desired = []
    this.timer = 0
    for (const light of this.lights) light.intensity = 0
  }

  /** Luci attive per il preset grafico (cambia solo con la qualità, come prima). */
  setCount(count: number): void {
    this.count = Math.min(count, this.lights.length)
    this.lights.forEach((light, index) => { light.visible = index < this.count })
  }

  update(point: { x: number; y: number; z: number }, delta: number): void {
    this.timer -= delta
    if (this.timer <= 0) {
      this.desired = pickNearestLights(this.sources, point, this.count, MAX_DISTANCE)
      this.timer = PICK_INTERVAL
    }
    for (let index = 0; index < this.count; index += 1) {
      const light = this.lights[index]!
      const current = this.assigned[index]!
      if (current >= 0 && this.desired.includes(current)) {
        this.level[index] = Math.min(1, this.level[index]! + delta * FADE_SPEED)
      } else {
        this.level[index] = Math.max(0, this.level[index]! - delta * FADE_SPEED)
        if (this.level[index] === 0) {
          const next = this.desired.find((candidate) => !this.assigned.includes(candidate)) ?? -1
          this.assigned[index] = next
          if (next >= 0) {
            const source = this.sources[next]!
            light.position.set(source.position.x, source.position.y, source.position.z)
            light.color.setHex(source.color)
            light.distance = source.distance
            light.decay = source.decay
          }
        }
      }
      const source = this.assigned[index]! >= 0 ? this.sources[this.assigned[index]!] : undefined
      light.intensity = source ? source.intensity * this.level[index]! : 0
    }
  }
}
