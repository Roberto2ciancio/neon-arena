import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { assetUrl } from './assetUrl'

describe('percorsi dei file di public/', () => {
  it('passano dalla base del sito (GitHub Pages serve il gioco sotto /neon-arena/)', () => {
    expect(assetUrl('/assets/sky/night.hdr', '/neon-arena/')).toBe('/neon-arena/assets/sky/night.hdr')
    expect(assetUrl('assets/zombie/scene.gltf', '/neon-arena/')).toBe('/neon-arena/assets/zombie/scene.gltf')
    expect(assetUrl('/assets/weapons/r-44.glb', '/')).toBe('/assets/weapons/r-44.glb')
  })

  it('nessun sorgente carica /assets/ senza assetUrl', () => {
    // I test girano dalla radice del progetto.
    const dir = 'src/game'
    const offenders = readdirSync(dir)
      .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts') && file !== 'ostiaLidoData.ts')
      .filter((file) => /loadAsync\(\s*['`"]\/assets\/|=\s*`\/assets\//.test(readFileSync(`${dir}/${file}`, 'utf8')))
    expect(offenders).toEqual([])
  })
})
