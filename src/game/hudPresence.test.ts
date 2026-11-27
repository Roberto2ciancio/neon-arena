import { describe, expect, it } from 'vitest'
import { getHealthEdge, HudPresence, resolveCenterOverlap, type PresenceSignals } from './hudPresence'

function signals(overrides: Partial<PresenceSignals> = {}): PresenceSignals {
  return {
    now: 0, health: 100, maxHealth: 100, level: 1, xp: 0, score: 0, shards: 0, kills: 0,
    ammo: 30, magazineSize: 30, reloading: false, weaponName: 'AR-07', melee: false,
    equipmentCooldowns: [0, 0, 0], interactionCost: null, waveBreak: 0, alwaysOn: false,
    ...overrides,
  }
}

describe('presenza dei gruppi dell’HUD', () => {
  it('a inizio partita mostra tutto, poi resta solo ciò che serve', () => {
    const presence = new HudPresence()
    expect(Object.values(presence.update(signals({ now: 0 })))).toEqual([true, true, true, true, true, true])
    const later = presence.update(signals({ now: 12 }))
    expect(later).toEqual({ vitals: false, score: false, ammo: false, equipment: false, footer: false, mapName: false })
  })

  it('la legenda dei tasti resta 10 s e il nome della mappa 6 s', () => {
    const presence = new HudPresence()
    presence.update(signals({ now: 0 }))
    expect(presence.update(signals({ now: 5.9 })).mapName).toBe(true)
    expect(presence.update(signals({ now: 6.1 })).mapName).toBe(false)
    expect(presence.update(signals({ now: 9.9 })).footer).toBe(true)
    expect(presence.update(signals({ now: 10.1 })).footer).toBe(false)
  })

  it('munizioni: dopo uno sparo per 2,5 s, in ricarica, sotto il 30 % e dopo un cambio d’arma', () => {
    const presence = new HudPresence()
    presence.update(signals({ now: 0 }))
    expect(presence.update(signals({ now: 20 })).ammo).toBe(false)
    expect(presence.update(signals({ now: 21, ammo: 29 })).ammo).toBe(true)
    expect(presence.update(signals({ now: 23.4, ammo: 29 })).ammo).toBe(true)
    expect(presence.update(signals({ now: 23.6, ammo: 29 })).ammo).toBe(false)
    expect(presence.update(signals({ now: 40, ammo: 29, reloading: true })).ammo).toBe(true)
    expect(presence.update(signals({ now: 50, ammo: 30 })).ammo).toBe(true)
    expect(presence.update(signals({ now: 60, ammo: 30 })).ammo).toBe(false)
    expect(presence.update(signals({ now: 61, ammo: 8 })).ammo).toBe(true)
    expect(presence.update(signals({ now: 80, ammo: 8 })).ammo).toBe(true)
    expect(presence.update(signals({ now: 90, ammo: 30, weaponName: 'P-12' })).ammo).toBe(true)
    expect(presence.update(signals({ now: 92.9, ammo: 30, weaponName: 'P-12' })).ammo).toBe(true)
    expect(presence.update(signals({ now: 93.1, ammo: 30, weaponName: 'P-12' })).ammo).toBe(false)
  })

  it('con l’arma bianca il contatore non resta acceso per il caricatore “vuoto”', () => {
    const presence = new HudPresence()
    presence.update(signals({ now: 0 }))
    presence.update(signals({ now: 1, melee: true, ammo: 0, weaponName: 'COLTELLO' }))
    expect(presence.update(signals({ now: 20, melee: true, ammo: 0, weaponName: 'COLTELLO' })).ammo).toBe(false)
  })

  it('punteggio e crediti: dopo un cambio, fra le ondate e davanti a un acquisto', () => {
    const presence = new HudPresence()
    presence.update(signals({ now: 0 }))
    expect(presence.update(signals({ now: 20 })).score).toBe(false)
    expect(presence.update(signals({ now: 21, shards: 10 })).score).toBe(true)
    expect(presence.update(signals({ now: 24.1, shards: 10 })).score).toBe(false)
    expect(presence.update(signals({ now: 30, shards: 10, kills: 1 })).score).toBe(true)
    expect(presence.update(signals({ now: 40, shards: 10, kills: 1, waveBreak: 12 })).score).toBe(true)
    expect(presence.update(signals({ now: 50, shards: 10, kills: 1, interactionCost: 500 })).score).toBe(true)
    expect(presence.update(signals({ now: 60, shards: 10, kills: 1, interactionCost: 0 })).score).toBe(false)
  })

  it('vita ed esperienza dopo un cambio; equipaggiamento dopo un uso e in ricarica', () => {
    const presence = new HudPresence()
    presence.update(signals({ now: 0 }))
    expect(presence.update(signals({ now: 20, health: 80 })).vitals).toBe(true)
    expect(presence.update(signals({ now: 23.1, health: 80 })).vitals).toBe(false)
    expect(presence.update(signals({ now: 30, health: 80, xp: 40 })).vitals).toBe(true)
    expect(presence.update(signals({ now: 40, health: 80, xp: 40, equipmentCooldowns: [8, 0, 0] })).equipment).toBe(true)
    expect(presence.update(signals({ now: 47, health: 80, xp: 40, equipmentCooldowns: [1, 0, 0] })).equipment).toBe(true)
    expect(presence.update(signals({ now: 48, health: 80, xp: 40, equipmentCooldowns: [0, 0, 0] })).equipment).toBe(true)
    expect(presence.update(signals({ now: 51.1, health: 80, xp: 40, equipmentCooldowns: [0, 0, 0] })).equipment).toBe(false)
  })

  it('“HUD sempre visibile” spegne le dissolvenze; reset riparte da capo', () => {
    const presence = new HudPresence()
    presence.update(signals({ now: 0 }))
    expect(Object.values(presence.update(signals({ now: 50, alwaysOn: true }))).every(Boolean)).toBe(true)
    presence.update(signals({ now: 60 }))
    presence.reset()
    expect(presence.update(signals({ now: 100 })).footer).toBe(true)
  })
})

describe('vita dal bordo dello schermo', () => {
  it('nessun bordo sopra il 75 %, cresce fino a 1 senza vita', () => {
    expect(getHealthEdge(100, 100)).toBe(0)
    expect(getHealthEdge(75, 100)).toBe(0)
    expect(getHealthEdge(37.5, 100)).toBeCloseTo(0.5)
    expect(getHealthEdge(0, 100)).toBe(1)
    expect(getHealthEdge(10, 0)).toBe(0)
  })
})

describe('un solo banner e un solo prompt al centro', () => {
  it('a terra batte tutto; ondata batte bonus; esecuzione batte porta', () => {
    expect([...resolveCenterOverlap(['power-banner', 'wave-banner', 'door-prompt', 'execution-prompt'])].sort()).toEqual(['door-prompt', 'power-banner'])
    expect([...resolveCenterOverlap(['downed-banner', 'respawn-banner', 'wave-banner'])].sort()).toEqual(['respawn-banner', 'wave-banner'])
    expect(resolveCenterOverlap(['door-prompt', 'tutorial-hint']).size).toBe(0)
  })
})
