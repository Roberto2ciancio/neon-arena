/**
 * Orario e moto dei treni che attraversano una stazione: arrivo con frenata costante, sosta a porte
 * aperte, ripartenza in accelerazione. Tutto dipende solo dal tempo di partita, così in co-op ogni
 * giocatore vede lo stesso treno nello stesso punto senza messaggi di rete.
 */

export interface TrainTrack {
  id: string
  /** Asse del binario. */
  z: number
  /** Verso di marcia lungo X. */
  direction: 1 | -1
}

export interface TrainLine {
  tracks: readonly TrainTrack[]
  /** Lunghezza del convoglio (m). */
  length: number
  width: number
  /** Ogni quanto passa un treno (s), alternando i binari. */
  period: number
  /** Primo arrivo dall'inizio della partita (s). */
  firstAt: number
  /** Sosta in stazione (s). */
  dwell: number
  /** Velocità quando entra nell'area (m/s). */
  entrySpeed: number
  /** Accelerazione in partenza (m/s²). */
  departAcceleration: number
  /** Distanza dal centro a cui il treno compare e sparisce (oltre il confine). */
  reach: number
}

export type TrainPhase = 'arriving' | 'dwelling' | 'departing'

export interface TrainState {
  run: number
  track: TrainTrack
  phase: TrainPhase
  /** Centro del convoglio lungo X. */
  center: number
  /** Velocità con segno lungo X. */
  speed: number
  /** Secondi dall'inizio della fase. */
  elapsed: number
  /** Apertura delle porte, da 0 a 1. */
  doors: number
}

/** Tempi delle tre fasi per una linea. */
export function trainTimings(line: TrainLine): { arrive: number; dwell: number; depart: number; total: number; brake: number } {
  const distance = line.reach
  const arrive = (2 * distance) / line.entrySpeed
  const depart = Math.sqrt((2 * distance) / line.departAcceleration)
  return { arrive, dwell: line.dwell, depart, total: arrive + line.dwell + depart, brake: (line.entrySpeed * line.entrySpeed) / (2 * distance) }
}

export function trainStateAt(line: TrainLine, time: number): TrainState | null {
  const since = time - line.firstAt
  if (since < 0 || line.tracks.length === 0) return null
  const run = Math.floor(since / line.period)
  const t = since - run * line.period
  const track = line.tracks[run % line.tracks.length]!
  const timings = trainTimings(line)
  const dir = track.direction
  if (t < timings.arrive) {
    const travelled = line.entrySpeed * t - (timings.brake * t * t) / 2
    const speed = line.entrySpeed - timings.brake * t
    return { run, track, phase: 'arriving', center: -dir * (line.reach - travelled), speed: dir * speed, elapsed: t, doors: 0 }
  }
  if (t < timings.arrive + timings.dwell) {
    const elapsed = t - timings.arrive
    // Porte: si aprono in 1,5 s dopo 1 s di sosta, si chiudono negli ultimi 3 s.
    const open = Math.min(1, Math.max(0, (elapsed - 1) / 1.5))
    const close = Math.min(1, Math.max(0, (timings.dwell - 1.5 - elapsed) / 1.5))
    return { run, track, phase: 'dwelling', center: 0, speed: 0, elapsed, doors: Math.min(open, close) }
  }
  if (t < timings.total) {
    const elapsed = t - timings.arrive - timings.dwell
    return { run, track, phase: 'departing', center: dir * (line.departAcceleration * elapsed * elapsed) / 2, speed: dir * line.departAcceleration * elapsed, elapsed, doors: 0 }
  }
  return null
}

/** Vero se il punto sta nella sagoma del treno (con un margine), sotto il tetto. */
export function insideTrain(line: TrainLine, state: TrainState, x: number, y: number, z: number, margin = 0.3): boolean {
  return Math.abs(x - state.center) <= line.length / 2 + margin && Math.abs(z - state.track.z) <= line.width / 2 + margin && y < 3.8
}

/** Il treno travolge solo quando si muove davvero (non a passo d'uomo negli ultimi metri). */
export function isLethal(state: TrainState): boolean {
  return state.phase !== 'dwelling' && Math.abs(state.speed) > 1.2
}
