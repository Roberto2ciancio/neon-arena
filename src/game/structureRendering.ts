import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { MapDefinition } from './maps'
import { createTurn } from './orientation'
import type { Turn } from './orientation'
import type { ExpandedStructures, StructureBox, StructureStyle } from './structures'
import { FLOOR_HEIGHT, getBuildingHeight, getDoorPoints } from './structures'
import { getPhotographicMaterialMaps } from './textureAssets'
import { getProceduralMaps } from './proceduralSurfaces'
import { addWeathering } from './weathering'
import { applyWorldUv, createGables } from './villageDetails'
import type { VillageMaterials } from './villageDetails'
import { getSkyTexture } from './skyAssets'

type BoxLike = { tint?: number; min: readonly [number, number, number]; max: readonly [number, number, number]; turn?: Turn }

/** Box con UV in metri (una ripetizione ogni `tile` metri) per texture senza stiramenti. */
function createWorldBox(box: BoxLike, tile: number, aligned = false): THREE.BufferGeometry {
  const width = box.max[0] - box.min[0]
  const height = box.max[1] - box.min[1]
  const depth = box.max[2] - box.min[2]
  const geometry = new THREE.BoxGeometry(width, height, depth)
  const uv = geometry.getAttribute('uv') as THREE.BufferAttribute
  // Ordine delle facce di BoxGeometry: +x, -x, +y, -y, +z, -z (4 vertici ciascuna).
  const faceSizes: [number, number][] = [[depth, height], [depth, height], [width, depth], [width, depth], [width, height], [width, height]]
  for (let face = 0; face < 6; face += 1) {
    const [u, v] = faceSizes[face]!
    for (let vertex = 0; vertex < 4; vertex += 1) {
      const index = face * 4 + vertex
      uv.setXY(index, uv.getX(index) * u / tile, uv.getY(index) * v / tile)
    }
  }
  geometry.translate((box.min[0] + box.max[0]) / 2, (box.min[1] + box.max[1]) / 2, (box.min[2] + box.max[2]) / 2)
  if (aligned) applyWorldUv(geometry, tile)
  if (box.turn) {
    geometry.translate(-box.turn.x, 0, -box.turn.z)
    geometry.rotateY(box.turn.yaw)
    geometry.translate(box.turn.x, 0, box.turn.z)
  }
  return geometry
}

/** Colore uniforme nei vertici: edifici di tinte diverse nella stessa chiamata di disegno. */
function paint(geometry: THREE.BufferGeometry, tint = 0xffffff): THREE.BufferGeometry {
  const color = new THREE.Color(tint)
  const values = new Float32Array(geometry.getAttribute('position').count * 3)
  for (let index = 0; index < values.length; index += 3) color.toArray(values, index)
  geometry.setAttribute('color', new THREE.BufferAttribute(values, 3))
  return geometry
}

function mergedMesh(boxes: readonly BoxLike[], material: THREE.Material, tile: number, shadows = true, extra: readonly THREE.BufferGeometry[] = []): THREE.Mesh | null {
  if (boxes.length === 0) return null
  const facade = material === facadeCache.get('plaster') || material === facadeCache.get('masonry')
  const geometries = boxes.map((box) => createWorldBox(box, tile, facade))
  if (material.vertexColors) geometries.forEach((geometry, index) => paint(geometry, boxes[index]!.tint))
  geometries.push(...extra)
  const merged = mergeGeometries(geometries, false)
  for (const geometry of geometries) geometry.dispose()
  if (!merged) return null
  const mesh = new THREE.Mesh(merged, material)
  mesh.castShadow = shadows
  mesh.receiveShadow = true
  return mesh
}

// ---------------------------------------------------------------------------
// Materiali delle facciate: set fotografici con fallback procedurali
// ---------------------------------------------------------------------------

function seeded(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 16807) % 2147483647
    return (state - 1) / 2147483646
  }
}

function canvasTexture(draw: (context: CanvasRenderingContext2D, size: number) => void, color = true): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const context = canvas.getContext('2d')
  if (context) draw(context, 256)
  const texture = new THREE.CanvasTexture(canvas)
  if (color) texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 4
  return texture
}

function grime(context: CanvasRenderingContext2D, size: number, random: () => number, alpha: number): void {
  for (let index = 0; index < 900; index += 1) {
    context.fillStyle = `rgba(0,0,0,${random() * alpha})`
    context.fillRect(random() * size, random() * size, 1 + random() * 3, 1 + random() * 3)
  }
  const gradient = context.createLinearGradient(0, 0, 0, size)
  gradient.addColorStop(0, 'rgba(0,0,0,0)')
  gradient.addColorStop(1, `rgba(0,0,0,${alpha * 1.5})`)
  context.fillStyle = gradient
  context.fillRect(0, 0, size, size)
}

const facadeCache = new Map<StructureStyle | 'floor' | 'stair', THREE.MeshStandardMaterial>()

export function getStructureMaterial(style: StructureStyle | 'floor' | 'stair'): THREE.MeshStandardMaterial {
  const cached = facadeCache.get(style)
  if (cached) return cached
  const random = seeded(style.length * 977 + 13)
  let material: THREE.MeshStandardMaterial
  if (style === 'brick') {
    const photographic = getPhotographicMaterialMaps('brick', 1.4)
    if (photographic) {
      material = new THREE.MeshStandardMaterial({ color: 0xc9b7b0, map: photographic.map, normalMap: photographic.normalMap, normalScale: new THREE.Vector2(0.8, 0.8), roughnessMap: photographic.roughnessMap, roughness: 0.9, metalness: 0.02 })
    } else {
      const map = canvasTexture((context, size) => {
        context.fillStyle = '#3d2622'
        context.fillRect(0, 0, size, size)
        const rows = 8
        const rowHeight = size / rows
        for (let row = 0; row < rows; row += 1) {
          const offset = row % 2 === 0 ? 0 : size / 8
          for (let column = -1; column < 4; column += 1) {
            const shade = 70 + Math.floor(random() * 40)
            context.fillStyle = `rgb(${shade + 40}, ${Math.floor(shade * 0.55)}, ${Math.floor(shade * 0.45)})`
            context.fillRect(column * (size / 4) + offset + 3, row * rowHeight + 3, size / 4 - 6, rowHeight - 6)
          }
        }
        grime(context, size, random, 0.18)
      })
      material = new THREE.MeshStandardMaterial({ color: 0xc9b7b0, map, roughness: 0.92, metalness: 0.02 })
    }
  } else if (style === 'industrial') {
    const photographic = getPhotographicMaterialMaps('metal', 1.2)
    if (photographic) {
      material = new THREE.MeshStandardMaterial({ color: 0xb9b9b2, map: photographic.map, normalMap: photographic.normalMap, normalScale: new THREE.Vector2(0.75, 0.75), roughnessMap: photographic.roughnessMap, roughness: 0.78, metalness: 0.35 })
    } else {
      const map = canvasTexture((context, size) => {
        context.fillStyle = '#4b5a63'
        context.fillRect(0, 0, size, size)
        for (let x = 0; x < size; x += 16) {
          context.fillStyle = 'rgba(0,0,0,0.16)'
          context.fillRect(x, 0, 3, size)
        }
        grime(context, size, random, 0.14)
      })
      material = new THREE.MeshStandardMaterial({ color: 0xb4c2c9, map, roughness: 0.78, metalness: 0.35 })
    }
  } else if (style === 'glass') {
    const map = canvasTexture((context, size) => {
      context.fillStyle = '#16303c'
      context.fillRect(0, 0, size, size)
      const gradient = context.createLinearGradient(0, 0, size, size)
      gradient.addColorStop(0, 'rgba(120,220,255,0.18)')
      gradient.addColorStop(0.5, 'rgba(0,0,0,0)')
      gradient.addColorStop(1, 'rgba(120,220,255,0.12)')
      context.fillStyle = gradient
      context.fillRect(0, 0, size, size)
      context.fillStyle = '#20272c'
      for (let x = 0; x <= size; x += size / 2) context.fillRect(x - 5, 0, 10, size)
      for (let y = 0; y <= size; y += size / 2) context.fillRect(0, y - 4, size, 8)
    })
    material = new THREE.MeshStandardMaterial({ color: 0xcfe7ef, map, roughness: 0.15, metalness: 0.75, emissive: 0x0c2632, emissiveIntensity: 0.35 })
  } else if (style === 'floor') {
    const photographic = getPhotographicMaterialMaps('pavers', 1)
    if (photographic) {
      material = new THREE.MeshStandardMaterial({ color: 0xa8b0b6, map: photographic.map, normalMap: photographic.normalMap, normalScale: new THREE.Vector2(0.65, 0.65), roughnessMap: photographic.roughnessMap, roughness: 0.86, metalness: 0.06 })
    } else {
      const map = canvasTexture((context, size) => {
        context.fillStyle = '#3a3f44'
        context.fillRect(0, 0, size, size)
        context.strokeStyle = 'rgba(0,0,0,0.35)'
        context.lineWidth = 3
        context.strokeRect(0, 0, size, size)
        grime(context, size, random, 0.15)
      })
      material = new THREE.MeshStandardMaterial({ color: 0xa8b0b6, map, roughness: 0.85, metalness: 0.1 })
    }
  } else if (style === 'plaster' || style === 'masonry') {
    const maps = getProceduralMaps(style)
    material = new THREE.MeshStandardMaterial({ color: style === 'plaster' ? 0xffffff : 0xd6d0c4, ...maps, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 1, metalness: 0, vertexColors: style === 'plaster' })
    addWeathering(material, style === 'plaster' ? { damp: true, stones: getProceduralMaps('masonry').map } : { damp: true })
  } else if (style === 'stair') {
    material = new THREE.MeshStandardMaterial({ color: 0x59636a, roughness: 0.55, metalness: 0.7 })
  } else {
    const photographic = getPhotographicMaterialMaps('concrete', 1.1)
    if (photographic) {
      material = new THREE.MeshStandardMaterial({ color: 0xb7b6b0, map: photographic.map, normalMap: photographic.normalMap, normalScale: new THREE.Vector2(0.8, 0.8), roughnessMap: photographic.roughnessMap, roughness: 0.94, metalness: 0.01 })
    } else {
      const map = canvasTexture((context, size) => {
        context.fillStyle = '#777873'
        context.fillRect(0, 0, size, size)
        grime(context, size, random, 0.2)
      })
      material = new THREE.MeshStandardMaterial({ color: 0xb9c1c6, map, roughness: 0.94, metalness: 0.01 })
    }
  }
  facadeCache.set(style, material)
  return material
}

let roofTiles: THREE.MeshStandardMaterial | null = null
let shutterWood: THREE.MeshStandardMaterial | null = null

/** Materiali delle finiture dei borghi, condivisi fra le partite. */
export function getVillageMaterials(): VillageMaterials {
  if (!roofTiles) {
    roofTiles = new THREE.MeshStandardMaterial({ color: 0xffffff, ...getProceduralMaps('tiles'), normalScale: new THREE.Vector2(1.2, 1.2), roughness: 1 })
    addWeathering(roofTiles, {})
  }
  shutterWood ??= new THREE.MeshStandardMaterial({ color: 0x6b5a44, roughness: 0.9 })
  return { tiles: roofTiles, stone: getStructureMaterial('masonry'), wood: shutterWood }
}

// ---------------------------------------------------------------------------
// Edifici
// ---------------------------------------------------------------------------

/** Insegna dipinta su lamiera: vernice scrostata, ruggine e colature, nessuna luce propria. */
function createSignTexture(text: string, color: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 192
  const context = canvas.getContext('2d')
  if (context) {
    const random = seeded(text.length * 131 + text.charCodeAt(0))
    context.fillStyle = '#2b2722'
    context.fillRect(0, 0, 1024, 192)
    // Ruggine e sporco a macchie.
    for (let stain = 0; stain < 70; stain += 1) {
      context.fillStyle = random() > 0.5 ? `rgba(92, 52, 28, ${0.15 + random() * 0.3})` : `rgba(10, 9, 8, ${0.2 + random() * 0.3})`
      context.beginPath()
      context.ellipse(random() * 1024, random() * 192, 8 + random() * 60, 4 + random() * 26, random() * Math.PI, 0, Math.PI * 2)
      context.fill()
    }
    context.strokeStyle = color
    context.globalAlpha = 0.6
    context.lineWidth = 5
    context.strokeRect(14, 14, 996, 164)
    context.globalAlpha = 1
    context.fillStyle = '#c9c0a9'
    context.font = 'bold 104px sans-serif'
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillText(text, 512, 100)
    // Vernice scrostata sulle lettere e colature verso il basso.
    for (let chip = 0; chip < 160; chip += 1) {
      context.fillStyle = `rgba(43, 39, 34, ${0.5 + random() * 0.5})`
      context.fillRect(random() * 1024, 30 + random() * 140, 2 + random() * 9, 2 + random() * 6)
    }
    for (let drip = 0; drip < 14; drip += 1) {
      const x = random() * 1024
      const gradient = context.createLinearGradient(0, 120, 0, 192)
      gradient.addColorStop(0, 'rgba(70, 36, 18, 0.55)')
      gradient.addColorStop(1, 'rgba(70, 36, 18, 0)')
      context.fillStyle = gradient
      context.fillRect(x, 120 + random() * 30, 3 + random() * 4, 72)
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

const SIGN_COLORS = ['#b7aa86', '#9ba7aa', '#b59468', '#989d91']

/** Mesh di edifici e torri: muri, solai, scale, ringhiere, cornici, luci e insegne. */
export function addStructureMeshes(group: THREE.Group, map: MapDefinition, structures: ExpandedStructures): void {
  const byMaterial = new Map<THREE.Material, { boxes: BoxLike[]; tile: number; shadows: boolean }>()
  const metal = new THREE.MeshStandardMaterial({ color: 0x2c353b, metalness: 0.85, roughness: 0.32 })
  const hazard = new THREE.MeshStandardMaterial({ color: 0x9a7a3c, emissive: 0x3a2508, emissiveIntensity: 0.08, metalness: 0.4, roughness: 0.7 })
  const roofUnit = new THREE.MeshStandardMaterial({ color: 0x77828a, metalness: 0.7, roughness: 0.4 })
  const tints = new Map(map.buildings.map((building) => [building.id, building.tint]))
  const add = (material: THREE.Material, box: StructureBox & BoxLike, tile = 2, shadows = true): void => {
    const entry = byMaterial.get(material) ?? { boxes: [], tile, shadows }
    entry.boxes.push(box)
    byMaterial.set(material, entry)
  }
  for (const box of structures.boxes) {
    switch (box.kind) {
      case 'wall':
      case 'parapet':
        add(getStructureMaterial(box.style), { ...box, tint: tints.get(box.buildingId) }, 2.4)
        break
      case 'floor':
        add(getStructureMaterial('floor'), box, 3)
        break
      case 'stair':
        add(getStructureMaterial('stair'), box, 1)
        break
      case 'railing':
        add(box.style === 'industrial' ? hazard : metal, box, 1, false)
        break
      case 'column':
        add(metal, box, 1)
        break
      case 'roof-prop':
        add(roofUnit, box, 1)
        break
    }
  }
  for (const [material, entry] of byMaterial) {
    // I timpani dei tetti a falde si uniscono alla facciata del loro stile.
    const gables = map.buildings.filter((building) => building.roof === 'gable' && getStructureMaterial(building.style) === material).flatMap((building) =>
      createGables(building).map((geometry) => {
        applyWorldUv(geometry, entry.tile)
        return material.vertexColors ? paint(geometry, building.tint) : geometry
      }))
    const mesh = mergedMesh(entry.boxes, material, entry.tile, entry.shadows, gables)
    if (mesh) group.add(mesh)
  }

  // Cornici delle finestre e davanzali.
  const frames: BoxLike[] = []
  for (const window of structures.windows) {
    const halfW = window.width / 2
    const halfH = window.height / 2
    const t = 0.06
    const depth = 0.38
    const firstFrame = frames.length
    if (window.axis === 'x') {
      frames.push({ min: [window.x - halfW, window.y - halfH - t, window.z - depth / 2], max: [window.x + halfW, window.y - halfH + 0.02, window.z + depth / 2] })
      frames.push({ min: [window.x - halfW, window.y + halfH - 0.02, window.z - depth / 2], max: [window.x + halfW, window.y + halfH + t, window.z + depth / 2] })
      frames.push({ min: [window.x - halfW - t, window.y - halfH, window.z - depth / 2], max: [window.x - halfW + 0.02, window.y + halfH, window.z + depth / 2] })
      frames.push({ min: [window.x + halfW - 0.02, window.y - halfH, window.z - depth / 2], max: [window.x + halfW + t, window.y + halfH, window.z + depth / 2] })
    } else {
      frames.push({ min: [window.x - depth / 2, window.y - halfH - t, window.z - halfW], max: [window.x + depth / 2, window.y - halfH + 0.02, window.z + halfW] })
      frames.push({ min: [window.x - depth / 2, window.y + halfH - 0.02, window.z - halfW], max: [window.x + depth / 2, window.y + halfH + t, window.z + halfW] })
      frames.push({ min: [window.x - depth / 2, window.y - halfH, window.z - halfW - t], max: [window.x + depth / 2, window.y + halfH, window.z - halfW + 0.02] })
      frames.push({ min: [window.x - depth / 2, window.y - halfH, window.z + halfW - 0.02], max: [window.x + depth / 2, window.y + halfH, window.z + halfW + t] })
    }
    if (window.turn) for (const frame of frames.slice(firstFrame)) frame.turn = window.turn
  }
  const frameMesh = mergedMesh(frames, metal, 1, false)
  if (frameMesh) group.add(frameMesh)

  // Pannelli luminosi sul soffitto di ogni piano e una luce reale per edificio.
  const panels: BoxLike[] = []
  const lit = new Set<string>()
  for (const light of structures.lights) {
    panels.push({ min: [light.x - 1.2, light.y + 0.12, light.z - 0.12], max: [light.x + 1.2, light.y + 0.17, light.z + 0.12], turn: createTurn(light.x, light.z, light.rotation) })
    if (lit.has(light.buildingId)) continue
    lit.add(light.buildingId)
    const point = new THREE.PointLight(0xffe2b8, 10, 9, 1.8)
    point.position.set(light.x, light.y - 0.2, light.z)
    group.add(point)
  }
  const panelMesh = mergedMesh(panels, new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffd9a0, emissiveIntensity: 2.2 }), 1, false)
  if (panelMesh) group.add(panelMesh)

  // Insegne sopra l'ingresso principale e cornici metalliche sui tetti.
  const trims: BoxLike[] = []
  map.buildings.forEach((building, index) => {
    const height = getBuildingHeight(building)
    const turn = createTurn(building.x, building.z, building.rotation)
    const x0 = building.x - building.width / 2
    const x1 = building.x + building.width / 2
    const z0 = building.z - building.depth / 2
    const z1 = building.z + building.depth / 2
    if (building.kind === 'building' && building.roof !== 'gable') {
      trims.push({ min: [x0 - 0.02, height - 0.08, z1 - 0.02], max: [x1 + 0.02, height, z1 + 0.04], turn })
      trims.push({ min: [x0 - 0.02, height - 0.08, z0 - 0.04], max: [x1 + 0.02, height, z0 + 0.02], turn })
    }
    if (!building.name || building.kind !== 'building') return
    const side = building.doors[0] ?? 'south'
    const { center } = getDoorPoints(building, side)
    const color = SIGN_COLORS[index % SIGN_COLORS.length]!
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.min(5.5, building.width * 0.6), 1.03),
      // Illuminata dalla scena (torcia, lampade): nel buio si legge solo puntandoci la luce.
      new THREE.MeshStandardMaterial({ map: createSignTexture(building.name, color), roughness: 0.75, metalness: 0.2, emissive: 0xffffff, emissiveMap: null, emissiveIntensity: 0 }),
    )
    const offset = 0.2
    const y = Math.min(FLOOR_HEIGHT - 0.25, 2.95)
    if (side === 'south') sign.position.set(center.x, y, center.z + offset)
    if (side === 'north') { sign.position.set(center.x, y, center.z - offset); sign.rotation.y = Math.PI }
    if (side === 'east') { sign.position.set(center.x + offset, y, center.z); sign.rotation.y = Math.PI / 2 }
    if (side === 'west') { sign.position.set(center.x - offset, y, center.z); sign.rotation.y = -Math.PI / 2 }
    if (turn) {
      // Davanti alla porta, sporgendo lungo la facciata ruotata.
      const outX = side === 'east' ? offset : side === 'west' ? -offset : 0
      const outZ = side === 'south' ? offset : side === 'north' ? -offset : 0
      sign.position.set(center.x + outX * turn.cos + outZ * turn.sin, y, center.z - outX * turn.sin + outZ * turn.cos)
      sign.rotation.y += turn.yaw
    }
    group.add(sign)
  })
  const trimMesh = mergedMesh(trims, new THREE.MeshStandardMaterial({ color: 0x8e8b7e, metalness: 0.6, roughness: 0.46 }), 1, false)
  if (trimMesh) group.add(trimMesh)
}

// ---------------------------------------------------------------------------
// Cielo e skyline
// ---------------------------------------------------------------------------

export function createSky(colors: { top: number; horizon: number; glow: number } = { top: 0x05060d, horizon: 0x1d2240, glow: 0x4a2c5e }, mapId = ''): THREE.Mesh {
  const hdr = getSkyTexture(mapId)
  if (hdr) {
    const material = new THREE.MeshBasicMaterial({ map: hdr, side: THREE.BackSide, fog: false, toneMapped: false, color: mapId === 'depot-06' ? 0xffffff : 0x8090b0 })
    const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 16), material)
    sky.rotation.y = mapId === 'depot-06' ? 0.6 : 1.4
    sky.renderOrder = -1
    return sky
  }
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color(colors.top) },
      horizon: { value: new THREE.Color(colors.horizon) },
      glow: { value: new THREE.Color(colors.glow) },
    },
    vertexShader: 'varying vec3 vPosition; void main() { vPosition = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 top; uniform vec3 horizon; uniform vec3 glow; varying vec3 vPosition;
      void main() {
        float h = clamp(vPosition.y, -0.2, 1.0);
        vec3 color = mix(horizon, top, smoothstep(0.0, 0.55, h));
        color += glow * exp(-abs(h) * 9.0) * 0.6;
        gl_FragColor = vec4(color, 1.0);
      }`,
  })
  const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 16), material)
  sky.renderOrder = -1
  return sky
}

function createWindowTexture(): THREE.CanvasTexture {
  const random = seeded(4242)
  return canvasTexture((context, size) => {
    context.fillStyle = '#05070b'
    context.fillRect(0, 0, size, size)
    const cells = 8
    const cell = size / cells
    for (let x = 0; x < cells; x += 1) {
      for (let y = 0; y < cells; y += 1) {
        if (random() > 0.32) continue
        const warm = random() > 0.4
        context.fillStyle = warm ? `rgba(255, ${190 + Math.floor(random() * 50)}, 120, ${0.5 + random() * 0.5})` : `rgba(110, 220, 255, ${0.4 + random() * 0.5})`
        context.fillRect(x * cell + cell * 0.25, y * cell + cell * 0.3, cell * 0.5, cell * 0.4)
      }
    }
  })
}

/** Grattacieli lontani oltre i confini dell'arena con finestre illuminate. */
export function createSkyline(map: MapDefinition): THREE.InstancedMesh {
  const random = seeded(map.arenaLimit * 31 + map.id.length)
  const count = 70
  const windows = createWindowTexture()
  const material = new THREE.MeshStandardMaterial({ color: 0x0b0e15, emissive: 0xffffff, emissiveMap: windows, emissiveIntensity: 0.55, roughness: 0.9 })
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, count)
  const transform = new THREE.Object3D()
  for (let index = 0; index < count; index += 1) {
    const angle = (index / count) * Math.PI * 2 + random() * 0.05
    const distance = map.arenaLimit + 55 + random() * 60
    const width = 8 + random() * 14
    const height = 12 + random() * 38
    transform.position.set(Math.cos(angle) * distance, height / 2 - 1, Math.sin(angle) * distance)
    transform.rotation.y = -angle
    transform.scale.set(width, height, 6 + random() * 8)
    transform.updateMatrix()
    mesh.setMatrixAt(index, transform.matrix)
  }
  mesh.instanceMatrix.needsUpdate = true
  return mesh
}

export { mergedMesh }
