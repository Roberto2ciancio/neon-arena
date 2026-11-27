/**
 * HUD minimale (tappa 3): ogni gruppo dell'HUD compare quando serve e poi si dissolve.
 * Regole pure, valutate a ogni aggiornamento dell'HUD (20 volte al secondo).
 */

export type HudGroup = 'vitals' | 'score' | 'ammo' | 'equipment' | 'footer' | 'mapName'

export interface PresenceSignals {
  /** Secondi (orologio qualsiasi, crescente). */
  now: number
  health: number
  maxHealth: number
  level: number
  xp: number
  score: number
  shards: number
  kills: number
  ammo: number
  magazineSize: number
  reloading: boolean
  weaponName: string
  melee: boolean
  equipmentCooldowns: readonly number[]
  /** Costo dell'acquisto a portata di mano (null se non c'è niente). */
  interactionCost: number | null
  waveBreak: number
  /** Opzione di accessibilità: niente dissolvenze. */
  alwaysOn: boolean
}

export type HudPresenceState = Record<HudGroup, boolean>

/** Quanto resta visibile un gruppo dopo l'ultimo cambiamento (s). */
const LINGER = 3
const AMMO_LINGER = 2.5
const WEAPON_LINGER = 3
const FOOTER_LINGER = 10
const MAP_LINGER = 6
/** Sotto questa frazione del caricatore le munizioni restano a schermo. */
const LOW_AMMO = 0.3

export class HudPresence {
  private start: number | null = null
  private previous: PresenceSignals | null = null
  /** Istante fino al quale ogni gruppo resta visibile. */
  private readonly until: Record<HudGroup, number> = { vitals: 0, score: 0, ammo: 0, equipment: 0, footer: 0, mapName: 0 }

  /** Nuova partita: alla prossima lettura tutto ricompare. */
  reset(): void {
    this.start = null
    this.previous = null
  }

  update(signals: PresenceSignals): HudPresenceState {
    const { now } = signals
    const previous = this.previous
    if (this.start === null || !previous) {
      this.start = now
      this.until.vitals = now + LINGER
      this.until.score = now + LINGER
      this.until.ammo = now + LINGER
      this.until.equipment = now + LINGER
      this.until.footer = now + FOOTER_LINGER
      this.until.mapName = now + MAP_LINGER
    } else {
      if (signals.health !== previous.health || signals.maxHealth !== previous.maxHealth || signals.xp !== previous.xp || signals.level !== previous.level) this.hold('vitals', now + LINGER)
      if (signals.score !== previous.score || signals.shards !== previous.shards || signals.kills !== previous.kills) this.hold('score', now + LINGER)
      if (signals.weaponName !== previous.weaponName || signals.melee !== previous.melee) this.hold('ammo', now + WEAPON_LINGER)
      else if (signals.ammo !== previous.ammo) this.hold('ammo', now + AMMO_LINGER)
      if (signals.equipmentCooldowns.some((cooldown, index) => cooldown !== previous.equipmentCooldowns[index])) this.hold('equipment', now + LINGER)
    }
    this.previous = { ...signals, equipmentCooldowns: [...signals.equipmentCooldowns] }
    if (signals.alwaysOn) return { vitals: true, score: true, ammo: true, equipment: true, footer: true, mapName: true }
    const lowAmmo = !signals.melee && signals.magazineSize > 0 && signals.ammo / signals.magazineSize <= LOW_AMMO
    return {
      vitals: now <= this.until.vitals,
      score: now <= this.until.score || signals.waveBreak > 0 || (signals.interactionCost ?? 0) > 0,
      ammo: now <= this.until.ammo || (!signals.melee && signals.reloading) || lowAmmo,
      equipment: now <= this.until.equipment || signals.equipmentCooldowns.some((cooldown) => cooldown > 0),
      footer: now <= this.until.footer,
      mapName: now <= this.until.mapName,
    }
  }

  private hold(group: HudGroup, until: number): void {
    this.until[group] = Math.max(this.until[group], until)
  }
}

/** Bordo dello schermo che si scurisce con la vita persa: niente sopra il 75 %, pieno a zero. */
export function getHealthEdge(health: number, maxHealth: number): number {
  if (maxHealth <= 0) return 0
  const share = Math.max(0, health) / maxHealth
  return Math.min(1, Math.max(0, (0.75 - share) / 0.75))
}

/** Al centro dello schermo un solo banner e un solo prompt, nell'ordine di importanza. */
const CENTER_GROUPS: readonly (readonly string[])[] = [
  ['downed-banner', 'respawn-banner', 'wave-banner', 'power-banner'],
  ['execution-prompt', 'door-prompt'],
]

/** Elementi visibili da nascondere perché uno più importante occupa lo stesso posto. */
export function resolveCenterOverlap(visible: readonly string[]): Set<string> {
  const suppressed = new Set<string>()
  for (const group of CENTER_GROUPS) {
    let shown = false
    for (const id of group) {
      if (!visible.includes(id)) continue
      if (shown) suppressed.add(id)
      shown = true
    }
  }
  return suppressed
}
