import { describe, expect, it } from 'vitest'
import { createDefaultArmory, isAttachmentUnlocked, MAX_LEVEL, MAX_PRESTIGE, normalizeArmory } from './armory'
import { ATTACHMENTS } from './attachments'
import type { AttachmentId } from './attachments'
import { CAMOS, COSMETIC_CATALOG, isCosmeticUnlocked } from './cosmetics'
import { createDefaultProgress } from './progression'
import { isLocalTest, prefixedStorage, unlockArmory, unlockProgress } from './localTestProfile'
import { WEAPONS } from './weapons'
import type { WeaponId } from './weapons'

describe('profilo di prova in locale', () => {
  it('si attiva solo su localhost, mai online, nei benchmark, con ?normale o se disattivato', () => {
    for (const host of ['localhost', '127.0.0.1', '[::1]']) expect(isLocalTest(host, '', undefined)).toBe(true)
    for (const host of ['roberto2ciancio.github.io', 'localhost.example.com', '192.168.1.5', '']) expect(isLocalTest(host, '', undefined)).toBe(false)
    expect(isLocalTest('localhost', '?bench=all&quality=medium', undefined)).toBe(false)
    expect(isLocalTest('localhost', '?normale', undefined)).toBe(false)
    expect(isLocalTest('localhost', '', 'off')).toBe(false)
  })

  it('usa chiavi separate: il salvataggio vero non viene letto né scritto', () => {
    const data = new Map([['k', 'vero']])
    const storage = prefixedStorage({ getItem: (key) => data.get(key) ?? null, setItem: (key, value) => { data.set(key, value) } })
    expect(storage.getItem('k')).toBeNull()
    storage.setItem('k', 'prova')
    expect(storage.getItem('k')).toBe('prova')
    expect(data.get('k')).toBe('vero')
  })

  it('livello, prestigio, armi, accessori ed estetica al massimo, anche dopo un ricaricamento', () => {
    const armory = normalizeArmory(JSON.parse(JSON.stringify(unlockArmory(createDefaultArmory()))))
    expect([armory.level, armory.prestige, armory.cosmetics.prestige]).toEqual([MAX_LEVEL, MAX_PRESTIGE, 10])
    for (const id of Object.keys(WEAPONS) as WeaponId[]) {
      for (const attachment of Object.keys(ATTACHMENTS) as AttachmentId[]) expect(isAttachmentUnlocked(armory, id, attachment)).toBe(true)
      for (const camo of CAMOS) expect(isCosmeticUnlocked(camo, Infinity, armory.prestige, armory.mastery[id]!.prestige), camo.id).toBe(true)
      expect(armory.weaponLevels[id]).toBe(10)
    }
    for (const options of Object.values(COSMETIC_CATALOG)) for (const option of options) expect(isCosmeticUnlocked(option, Infinity, armory.prestige)).toBe(true)
  })

  it('potenziamenti al massimo e frammenti, conservando le scelte già fatte', () => {
    expect(unlockProgress(createDefaultProgress())).toMatchObject({ cores: 99999, upgrades: { vitality: 5, power: 5, mobility: 5 } })
    const own = createDefaultArmory()
    own.classes[2]!.name = 'MIA'
    own.activeClass = 2
    expect(unlockArmory(own)).toMatchObject({ activeClass: 2, loadout: own.loadout })
    expect(unlockArmory(own).classes[2]!.name).toBe('MIA')
  })
})
