/**
 * Direzione horror (tappa 2): buio vero, torcia come luce principale e unica ombra, nebbia
 * densa, colori spenti. Regole pure: le usano la costruzione della mappa e la partita Zombie.
 */
import * as THREE from 'three'
import type { GraphicsQuality } from './graphics'
import type { MapTheme } from './maps'

/** Luce d'ambiente e luna: si leggono sagome e strade, i dettagli restano alla torcia e ai lampioni. */
export const HORROR_LIGHTING = {
  hemisphereIntensity: 0.85,
  /** La luna non proietta ombre: costerebbe ridisegnare tutta l'arena a ogni frame. */
  keyShadow: false,
  /** Cielo coperto senza stelle e orizzonte di palazzi in rovina. */
  overcastSky: true,
} as const

/** Torcia sulla camera: cono stretto, lunga portata, bordo morbido. */
export const FLASHLIGHT = {
  color: 0xfff1dc,
  intensity: 70,
  distance: 32,
  angle: 0.46,
  penumbra: 0.6,
  decay: 1.15,
} as const

const SATURATION = 0.45
const LIGHTNESS = 0.7
const COLOR_KEYS = ['background', 'fog', 'skyTop', 'skyHorizon', 'skyGlow', 'hemisphereSky', 'hemisphereGround', 'rimLight'] as const
/** Colore della luna: freddo e spento, uguale per tutte le mappe. */
const MOON = new THREE.Color(0x9aa6bd)

function mute(hex: number, saturation = SATURATION, lightness = LIGHTNESS): number {
  const color = new THREE.Color(hex)
  const hsl = color.getHSL({ h: 0, s: 0, l: 0 })
  return color.setHSL(hsl.h, hsl.s * saturation, hsl.l * lightness).getHex()
}

/** Il tema della mappa in versione horror: stessi toni riconoscibili, molto più spenti. */
export function toHorrorTheme(theme: MapTheme): MapTheme {
  const horror: MapTheme = { ...theme }
  for (const key of COLOR_KEYS) horror[key] = mute(theme[key])
  horror.keyLight = new THREE.Color(mute(theme.keyLight, 0.3, 1)).lerp(MOON, 0.6).getHex()
  horror.keyIntensity = theme.keyIntensity * 0.55
  horror.rimIntensity = theme.rimIntensity * 0.4
  horror.fogDensity = Math.min(0.035, theme.fogDensity * 1.5 + 0.005)
  return horror
}

/** Lato della mappa d'ombra della torcia (0 = niente ombra, preset basso). */
export function getFlashlightShadowSize(quality: GraphicsQuality): number {
  return quality === 'low' ? 0 : 1024
}

/** Zombie che proiettano l'ombra della torcia: i più vicini, il resto costerebbe il doppio da disegnare. */
export const FLASHLIGHT_SHADOW_ENEMIES = 6

/**
 * Segna in `out` (riusato) i `limit` valori più piccoli di `distances`: selezione semplice,
 * con al massimo qualche decina di zombie non serve ordinare.
 */
export function pickShadowCasters(distances: readonly number[], limit: number, out: boolean[]): void {
  out.length = distances.length
  out.fill(false)
  for (let pick = 0; pick < Math.min(limit, distances.length); pick += 1) {
    let best = -1
    for (let index = 0; index < distances.length; index += 1) {
      if (!out[index] && (best < 0 || distances[index]! < distances[best]!)) best = index
    }
    out[best] = true
  }
}
