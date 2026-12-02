/**
 * Grafica dei negozi: botteghe con scaffali, bancone e vetrine, vetrine di facciata con insegna,
 * saracinesche e tende. Tutto in quattro mesh (colori per vertice, vetro, parti luminose, insegne
 * su un unico atlante di testo): nessuna luce in più, l'interno si illumina con superfici emissive.
 */
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { SHOP_DOOR_WIDTH, shopAxes } from './shopsData'
import type { ShopDefinition, ShopKind } from './shopsData'

const SIGN_ROW = 128
const SIGN_WIDTH = 1024

const SIGN_STYLE: Record<ShopKind, { background: string; text: string; accent?: string }> = {
  tabacchi: { background: '#1d3577', text: '#ffffff', accent: '#ffffff' },
  bar: { background: '#2a1712', text: '#f2c46b' },
  edicola: { background: '#7a1b1b', text: '#ffffff' },
  biglietteria: { background: '#123a66', text: '#ffffff' },
  barbiere: { background: '#151515', text: '#e9e9e9', accent: '#c8272d' },
  foto: { background: '#f1efe8', text: '#1b1b1b' },
  coltelleria: { background: '#24302a', text: '#d8cfa8' },
  fototessera: { background: '#c8a017', text: '#1b1b1b' },
}

/** Colore dei prodotti sugli scaffali, per tipo di negozio. */
const GOODS: Record<ShopKind, number[]> = {
  tabacchi: [0xd23a2c, 0xf2f2f2, 0x2a2a2a, 0x2f5fb0, 0xd8b23a, 0x3b7a43],
  bar: [0x5a2e1c, 0x2f6b3a, 0xc9a24a, 0x8a1d22, 0xe8e2d0],
  edicola: [0xe8e2d0, 0xc93a2f, 0x2f62b5, 0xe0c13b],
  biglietteria: [0x2c4f7c, 0xe8e2d0],
  barbiere: [0xe8e2d0, 0x1d1d1d, 0x6aa8c9],
  foto: [0x1d1d1d, 0xe8e2d0, 0x8c8c8c],
  coltelleria: [0x9ea4a8, 0x5a3b26, 0x1d1d1d],
  fototessera: [0xe8e2d0],
}

function signAtlas(shops: readonly ShopDefinition[]): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = SIGN_WIDTH
  canvas.height = SIGN_ROW * shops.length
  const context = canvas.getContext('2d')
  if (!context) return null
  shops.forEach((shop, row) => {
    const style = SIGN_STYLE[shop.kind]
    const top = row * SIGN_ROW
    context.fillStyle = style.background
    context.fillRect(0, top, SIGN_WIDTH, SIGN_ROW)
    let left = 40
    if (shop.kind === 'tabacchi') {
      // La "T" bianca su quadrato blu delle tabaccherie italiane.
      context.fillStyle = style.accent!
      context.fillRect(24, top + 14, 100, 100)
      context.fillStyle = style.background
      context.font = 'bold 92px sans-serif'
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      context.fillText('T', 74, top + 68)
      left = 150
    } else if (shop.kind === 'barbiere') {
      for (let stripe = 0; stripe < 4; stripe += 1) {
        context.fillStyle = stripe % 2 ? '#ffffff' : style.accent!
        context.fillRect(24 + stripe * 18, top + 14, 18, 100)
      }
      left = 120
    }
    context.fillStyle = style.text
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    let size = 86
    context.font = `bold ${size}px sans-serif`
    const room = SIGN_WIDTH - left - 30
    while (context.measureText(shop.name).width > room && size > 30) {
      size -= 4
      context.font = `bold ${size}px sans-serif`
    }
    context.fillText(shop.name, left + room / 2, top + SIGN_ROW / 2 + 4)
  })
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

type Bucket = 'solid' | 'glass' | 'glow' | 'sign'

class ShopBatch {
  readonly parts: Record<Bucket, THREE.BufferGeometry[]> = { solid: [], glass: [], glow: [], sign: [] }
  private matrix = new THREE.Matrix4()

  /** Imposta il riferimento della bottega: X lungo il fronte, Z verso la strada, Y in alto. */
  place(shop: ShopDefinition): void {
    const axes = shopAxes(shop.facing)
    const angle = Math.atan2(axes.out.x, axes.out.z)
    this.matrix.makeRotationY(angle).setPosition(shop.x, shop.y ?? 0, shop.z)
  }

  box(bucket: Bucket, width: number, height: number, depth: number, x: number, y: number, z: number, color = 0xffffff): void {
    const geometry = new THREE.BoxGeometry(width, height, depth).toNonIndexed()
    geometry.translate(x, y, z)
    this.push(bucket, geometry, color)
  }

  plane(bucket: Bucket, width: number, height: number, x: number, y: number, z: number, uv?: [number, number]): void {
    const geometry = new THREE.PlaneGeometry(width, height).toNonIndexed()
    if (uv) {
      const attribute = geometry.getAttribute('uv')
      for (let index = 0; index < attribute.count; index += 1) attribute.setY(index, uv[0] + attribute.getY(index) * (uv[1] - uv[0]))
    }
    geometry.translate(x, y, z)
    this.push(bucket, geometry, 0xffffff)
  }

  private push(bucket: Bucket, geometry: THREE.BufferGeometry, color: number): void {
    geometry.applyMatrix4(this.matrix)
    const tint = new THREE.Color(color)
    const colors = new Float32Array(geometry.getAttribute('position').count * 3)
    for (let index = 0; index < colors.length; index += 3) {
      colors[index] = tint.r
      colors[index + 1] = tint.g
      colors[index + 2] = tint.b
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    this.parts[bucket].push(geometry)
  }
}

function seeded(seed: number): () => number {
  let state = seed % 2147483647 || 1
  return () => {
    state = (state * 16807) % 2147483647
    return state / 2147483647
  }
}

/** Scaffale a muro con file di prodotti colorati. */
function shelves(batch: ShopBatch, kind: ShopKind, width: number, z: number, random: () => number): void {
  batch.box('solid', width, 2.2, 0.4, 0, 1.1, z, 0x3b3631)
  const goods = GOODS[kind]
  for (const shelfY of [0.55, 1.05, 1.55, 1.95]) {
    batch.box('solid', width - 0.1, 0.03, 0.42, 0, shelfY - 0.02, z + 0.02, 0x8a8478)
    for (let x = -width / 2 + 0.2; x < width / 2 - 0.15; x += 0.16 + random() * 0.1) {
      if (random() < 0.18) continue
      const height = 0.12 + random() * 0.16
      batch.box('solid', 0.12, height, 0.18, x, shelfY + height / 2, z + 0.08, goods[Math.floor(random() * goods.length)]!)
    }
  }
}

function buildRoom(batch: ShopBatch, shop: ShopDefinition, row: number, rows: number, random: () => number): void {
  const width = shop.width
  const depth = shop.depth!
  const height = shop.height ?? 3
  const front = depth / 2
  const wall = 0xd7d0c2
  // Pareti, soffitto e pavimento a piastrelle.
  batch.box('solid', width, height, 0.2, 0, height / 2, -front + 0.1, wall)
  for (const side of [-1, 1]) batch.box('solid', 0.2, height, depth, side * (width / 2 - 0.1), height / 2, 0, wall)
  batch.box('solid', width, 0.15, depth, 0, height + 0.07, 0, 0xcfc8ba)
  batch.box('solid', width - 0.4, 0.02, depth - 0.2, 0, 0.01, 0, 0x9c9488)
  // Pannelli luminosi a soffitto (la luce del negozio, senza luci vere).
  for (const x of [-width / 4, width / 4]) batch.box('glow', width / 3, 0.04, 0.5, x, height - 0.02, -0.2, 0xfff2d8)
  // Fronte: architrave con l'insegna, vetrine ai lati della porta.
  batch.box('solid', width, 0.7, 0.22, 0, height - 0.35, front - 0.1, 0x2a2a2a)
  const window = (width - SHOP_DOOR_WIDTH) / 2
  for (const side of [-1, 1]) {
    const x = side * (SHOP_DOOR_WIDTH / 2 + window / 2)
    batch.box('solid', window, 0.5, 0.2, x, 0.25, front - 0.1, 0x2a2a2a)
    batch.box('glass', window - 0.1, height - 1.25, 0.04, x, 0.5 + (height - 1.25) / 2, front - 0.1)
    batch.box('solid', 0.08, height - 0.7, 0.22, side * (SHOP_DOOR_WIDTH / 2 + 0.04), (height - 0.7) / 2, front - 0.1, 0x1c1c1c)
  }
  batch.plane('sign', width - 0.3, 0.55, 0, height - 0.35, front + 0.02, signRows(row, rows))
  // Bancone e scaffali.
  const counterColor = shop.kind === 'biglietteria' ? 0x6b7680 : 0x6e4a2c
  batch.box('solid', width - 2.2, 1.05, 0.6, -0.6, 0.525, -front + 1.35, counterColor)
  batch.box('solid', width - 2.1, 0.05, 0.7, -0.6, 1.07, -front + 1.35, 0x2b2b2b)
  if (shop.kind === 'biglietteria') {
    // Vetro dello sportello e obliteratrice.
    batch.box('glass', width - 2.2, 1.1, 0.04, -0.6, 1.65, -front + 1.1)
    batch.box('solid', 0.4, 1.4, 0.3, width / 2 - 0.6, 0.7, front - 0.6, 0xd6a21c)
  }
  shelves(batch, shop.kind, width - 0.6, -front + 0.4, random)
  if (shop.kind === 'tabacchi') {
    // Espositore dei gratta e vinci sul bancone e distributore automatico accanto all'ingresso.
    batch.box('glow', 0.9, 0.5, 0.06, -1.5, 1.35, -front + 1.15, 0xffe7a8)
    batch.box('solid', 0.8, 1.8, 0.5, width / 2 - 0.65, 0.9, front - 0.55, 0x1f2a4d)
    batch.box('glow', 0.6, 0.5, 0.02, width / 2 - 0.65, 1.35, front - 0.29, 0x9fd2ff)
  }
}

function signRows(row: number, rows: number): [number, number] {
  return [1 - (row + 1) / rows, 1 - row / rows]
}

function buildFacade(batch: ShopBatch, shop: ShopDefinition, row: number, rows: number, random: () => number): void {
  const width = shop.width
  if (shop.kind === 'edicola') {
    batch.box('solid', width + 0.2, 0.75, 0.12, 0, 0.375, -0.06, 0x2a2a2a)
    batch.plane('sign', width, 0.6, 0, 0.375, 0.01, signRows(row, rows))
    return
  }
  if (shop.kind === 'fototessera') {
    // Cabina con la tendina e lo schermo.
    batch.box('solid', 1.4, 2.1, 1.0, 0, 1.05, -0.5, 0xd9d4c8)
    batch.box('solid', 0.7, 1.7, 0.02, 0.25, 0.95, 0.01, 0x8c1f22)
    batch.box('glow', 0.32, 0.22, 0.02, -0.4, 1.4, 0.01, 0x9fd2ff)
    batch.plane('sign', 1.36, 0.22, 0, 2.2, 0.02, signRows(row, rows))
    batch.box('solid', 1.4, 0.26, 0.04, 0, 2.2, -0.01, 0x222222)
    return
  }
  // Cornice, insegna, vetrina illuminata o saracinesca abbassata (a notte fonda alcuni sono chiusi).
  const closed = shop.closed === true
  batch.box('solid', width + 0.3, 3.1, 0.12, 0, 1.55, 0.02, 0x2b2a28)
  batch.box('solid', width + 0.1, 0.75, 0.1, 0, 3.15, 0.12, 0x1d1d1d)
  batch.plane('sign', width - 0.1, 0.62, 0, 3.15, 0.18, signRows(row, rows))
  if (closed) {
    // Saracinesca ondulata.
    batch.box('solid', width - 0.2, 2.55, 0.06, 0, 1.33, 0.11, 0x8d8f8c)
    for (let y = 0.2; y < 2.6; y += 0.16) batch.box('solid', width - 0.2, 0.025, 0.08, 0, y, 0.12, 0x6b6d6a)
  } else {
    const glassWidth = width - 1.6
    batch.box('glow', glassWidth, 2.3, 0.02, -0.65, 1.3, 0.06, shop.kind === 'bar' ? 0xffd9a0 : 0xf6f0e2)
    batch.box('glass', glassWidth, 2.3, 0.03, -0.65, 1.3, 0.1)
    // Sagome dei banchi e degli scaffali contro la luce.
    for (let x = -width / 2 + 0.6; x < width / 2 - 1.8; x += 0.9 + random() * 0.5) batch.box('solid', 0.5, 0.9 + random() * 0.8, 0.02, x, 0.6, 0.075, 0x2a2420)
    batch.box('solid', 1.1, 2.3, 0.06, width / 2 - 0.75, 1.25, 0.1, 0x3a3f44)
    batch.box('glow', 0.9, 1.6, 0.02, width / 2 - 0.75, 1.4, 0.135, 0xe8dcc0)
  }
  if (shop.kind === 'bar') {
    // Tenda parasole inclinata.
    for (let stripe = 0; stripe < Math.round(width / 0.5); stripe += 1) {
      const x = -width / 2 + 0.25 + stripe * 0.5
      batch.box('solid', 0.5, 0.05, 1.4, x, 2.62, 0.75, stripe % 2 ? 0xe9e2d0 : 0x6b1d1d)
    }
  }
}

export function buildShops(shops: readonly ShopDefinition[]): THREE.Group {
  const group = new THREE.Group()
  group.name = 'shops'
  if (shops.length === 0) return group
  const batch = new ShopBatch()
  const random = seeded(7919)
  shops.forEach((shop, index) => {
    batch.place(shop)
    if (shop.depth) buildRoom(batch, shop, index, shops.length, random)
    else buildFacade(batch, shop, index, shops.length, random)
  })
  const atlas = signAtlas(shops)
  const materials: Record<Bucket, THREE.Material> = {
    solid: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.05 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x223038, metalness: 0.6, roughness: 0.08, transparent: true, opacity: 0.35, depthWrite: false }),
    // Superfici che fanno luce da sé: colori pieni, non toccati dall'illuminazione della scena.
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    sign: new THREE.MeshBasicMaterial({ map: atlas, color: atlas ? 0xffffff : 0x333333 }),
  }
  for (const bucket of Object.keys(batch.parts) as Bucket[]) {
    const list = batch.parts[bucket]
    if (list.length === 0) continue
    const geometry = mergeGeometries(list, false)
    if (!geometry) continue
    const mesh = new THREE.Mesh(geometry, materials[bucket])
    mesh.name = `shops-${bucket}`
    mesh.castShadow = bucket === 'solid'
    mesh.receiveShadow = bucket !== 'glow' && bucket !== 'sign'
    group.add(mesh)
  }
  return group
}
