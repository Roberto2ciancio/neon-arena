import { readFileSync, statSync } from 'node:fs'
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { cutOpenings } from './mapModels'
import { OSTIA_LIDO } from './maps'
import { OSTIA_MODEL_URL } from './ostiaLidoData'
import { OSTIA_SHOPS } from './ostiaShops'

function area(geometry: THREE.BufferGeometry, maxY = Infinity): number {
  const position = geometry.getAttribute('position')
  let total = 0
  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  const c = new THREE.Vector3()
  for (let index = 0; index < position.count; index += 3) {
    a.fromBufferAttribute(position, index)
    b.fromBufferAttribute(position, index + 1)
    c.fromBufferAttribute(position, index + 2)
    if (Math.max(a.y, b.y, c.y) > maxY) continue
    total += b.clone().sub(a).cross(c.clone().sub(a)).length() / 2
  }
  return total
}

describe('taglio del terreno del modello', () => {
  // Quadrato di terreno 10×10 con UV in metri, più un muro verticale che non va toccato.
  const ground = new THREE.PlaneGeometry(10, 10, 1, 1).rotateX(-Math.PI / 2)
  const wall = new THREE.PlaneGeometry(10, 3).translate(0, 1.5, 0)
  const source = new THREE.BufferGeometry()
  const merged = [ground.toNonIndexed(), wall.toNonIndexed()]
  for (const name of ['position', 'normal', 'uv'] as const) {
    const parts = merged.map((geometry) => Array.from(geometry.getAttribute(name).array))
    source.setAttribute(name, new THREE.Float32BufferAttribute(parts.flat(), name === 'uv' ? 2 : 3))
  }

  it("toglie dal terreno solo il rettangolo dell'apertura", () => {
    const cut = cutOpenings(source, [{ minX: -1, maxX: 1, minZ: -2, maxZ: 1 }])
    expect(area(cut, 0.3)).toBeCloseTo(100 - 6, 4)
    expect(area(cut) - area(cut, 0.3)).toBeCloseTo(30, 4)
  })

  it('interpola le UV sui vertici nuovi', () => {
    const cut = cutOpenings(source, [{ minX: -1, maxX: 1, minZ: -2, maxZ: 1 }])
    const position = cut.getAttribute('position')
    const uv = cut.getAttribute('uv')
    for (let index = 0; index < position.count; index += 1) {
      if (cut.getAttribute('normal').getY(index) < 0.5) continue
      // Sul piano ruotato u = (x + 5) / 10 e v = (5 - z) / 10.
      expect(uv.getX(index)).toBeCloseTo((position.getX(index) + 5) / 10, 5)
      expect(uv.getY(index)).toBeCloseTo((5 - position.getZ(index)) / 10, 5)
    }
  })

  it('senza aperture sovrapposte lascia la superficie intatta', () => {
    expect(area(cutOpenings(source, [{ minX: 20, maxX: 22, minZ: 0, maxZ: 1 }]), 0.3)).toBeCloseTo(100, 4)
  })
})

describe('modello di Ostia Lido', () => {
  const file = `public${OSTIA_MODEL_URL}`

  it('è leggero e contiene solo grafica', () => {
    expect(statSync(file).size).toBeLessThan(20 * 1024 * 1024)
    const data = readFileSync(file)
    const length = new DataView(data.buffer, data.byteOffset).getUint32(12, true)
    const json = JSON.parse(new TextDecoder().decode(data.subarray(20, 20 + length))) as { nodes: { name?: string }[]; images: { mimeType: string }[] }
    const names = json.nodes.map((node) => node.name ?? '')
    expect(names.some((name) => name.startsWith('COL_') || name.startsWith('Spawn_'))).toBe(false)
    // Il logo dell'azienda di trasporto è tolto: le livree restano anonime.
    expect(names.some((name) => name.includes('ATAC_Livrea_bus_blu'))).toBe(false)
    // Il piazzale schematico del modello è sostituito da quello ricostruito dai dati OSM.
    expect(names.some((name) => name.startsWith('Piazzale_e_arredi'))).toBe(false)
    expect(json.images.every((image) => image.mimeType === 'image/jpeg')).toBe(true)
  })

  it('le collisioni del modello stanno dentro il confine', () => {
    for (const solid of OSTIA_LIDO.model!.solids) {
      // Spigoli veri del rettangolo ruotato (stesso verso di Object3D.rotation.y).
      const c = Math.cos(solid.rotation)
      const s = Math.sin(solid.rotation)
      for (const u of [-solid.width / 2, solid.width / 2]) for (const v of [-solid.depth / 2, solid.depth / 2]) {
        expect(Math.abs(solid.x + u * c + v * s), solid.id).toBeLessThanOrEqual(OSTIA_LIDO.arenaLimit + 0.01)
        expect(Math.abs(solid.z - u * s + v * c), solid.id).toBeLessThanOrEqual(OSTIA_LIDO.arenaLimit + 0.01)
      }
    }
    expect(new Set(OSTIA_LIDO.model!.solids.map((solid) => solid.id)).size).toBe(OSTIA_LIDO.model!.solids.length)
  })
})

describe('tornelli dell’atrio di Ostia Lido', () => {
  // I quattro varchi del modello (x ±1,5 e ±4,5, z −5,6, 0,35 × 1,4 m): nessun negozio li copre e ognuno ferma il passaggio.
  const gates = [-4.5, -1.5, 1.5, 4.5].map((x) => ({ minX: x - 0.175, maxX: x + 0.175, minZ: -6.3, maxZ: -4.9 }))
  it('nessun negozio dell’atrio ha un tornello dentro la sua stanza', () => {
    for (const shop of OSTIA_SHOPS.filter((item) => item.depth)) {
      // Impronta della stanza: l'ingombro di tutti i suoi solidi.
      const solids = OSTIA_LIDO.obstacles.filter((solid) => solid.id.startsWith(`${shop.id}-`))
      expect(solids.length).toBeGreaterThan(0)
      const minX = Math.min(...solids.map((solid) => solid.x - solid.width / 2))
      const maxX = Math.max(...solids.map((solid) => solid.x + solid.width / 2))
      const minZ = Math.min(...solids.map((solid) => solid.z - solid.depth / 2))
      const maxZ = Math.max(...solids.map((solid) => solid.z + solid.depth / 2))
      for (const gate of gates) {
        const overlaps = maxX > gate.minX && minX < gate.maxX && maxZ > gate.minZ && minZ < gate.maxZ
        expect(overlaps, `${shop.id} copre il tornello a x ${gate.minX + 0.175}`).toBe(false)
      }
    }
  })
  it('ogni tornello ha la sua collisione', () => {
    for (const gate of gates) {
      const x = (gate.minX + gate.maxX) / 2
      expect(OSTIA_LIDO.obstacles.some((solid) => solid.id.startsWith('tornello') && Math.abs(solid.x - x) < 0.05 && Math.abs(solid.z + 5.6) < 0.05)).toBe(true)
    }
  })
})
