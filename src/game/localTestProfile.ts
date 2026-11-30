/**
 * Profilo di prova: giocando da localhost tutto è sbloccato e al massimo. Vive in chiavi separate
 * e senza cloud, quindi non tocca il salvataggio vero, l'account o la classifica.
 * `?normale` nell'indirizzo torna al profilo vero; benchmark ed E2E non lo usano mai.
 */
import { MAX_LEVEL, MAX_PRESTIGE, MAX_WEAPON_MASTERY, MAX_WEAPON_PRESTIGE } from './armory'
import type { ArmoryState } from './armory'
import { MAX_WEAPON_LEVEL } from './attachments'
import { MAX_META_LEVEL } from './progression'
import type { KeyValueStorage, MetaProgress } from './progression'
import { WEAPONS } from './weapons'
import type { WeaponId } from './weapons'

const PREFIX = 'neon-arena-prova:'
const TEST_CORES = 99999

export function isLocalTest(hostname: string, search: string, setting: string | undefined): boolean {
  const params = new URLSearchParams(search)
  return ['localhost', '127.0.0.1', '[::1]'].includes(hostname) && setting !== 'off' && !params.has('bench') && !params.has('normale')
}

export function prefixedStorage(storage: KeyValueStorage): KeyValueStorage {
  return {
    getItem: (key) => storage.getItem(PREFIX + key),
    setItem: (key, value) => storage.setItem(PREFIX + key, value),
  }
}

export function unlockArmory(state: ArmoryState): ArmoryState {
  const ids = Object.keys(WEAPONS) as WeaponId[]
  return {
    ...state,
    level: MAX_LEVEL,
    xp: 0,
    prestige: MAX_PRESTIGE,
    mastery: Object.fromEntries(ids.map((id) => [id, { level: MAX_WEAPON_MASTERY, xp: 0, prestige: MAX_WEAPON_PRESTIGE }])),
    weaponLevels: Object.fromEntries(ids.map((id) => [id, MAX_WEAPON_LEVEL])),
    cosmetics: { ...state.cosmetics, prestige: MAX_PRESTIGE },
  }
}

export function unlockProgress(progress: MetaProgress): MetaProgress {
  return { ...progress, cores: TEST_CORES, upgrades: { vitality: MAX_META_LEVEL, power: MAX_META_LEVEL, mobility: MAX_META_LEVEL } }
}
