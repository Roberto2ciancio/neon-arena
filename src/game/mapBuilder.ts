import { DEFAULT_THEME } from './maps'
import type { MapTheme } from './maps'
import * as THREE from 'three'
import { fromFootprint } from './orientation'
import { addLightShafts, createEmbers, EMBER_HEIGHT } from './atmosphere'
import { COVER } from './enemyTactics'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { buildStreetDressing } from './streetDressing'
import { buildShops } from './shops'
import type { CollisionObstacle } from './collision'
import type { MapDefinition, MapDoorDefinition, MapObstacleDefinition } from './maps'
import { createDoorSolid, createStaticSolids, getMapStructures, getMapUnderground } from './mapGeometry'
import { createIndustrialMaterialMaps } from './textures'
import { addMapDetails } from './mapDetails'
import { createEnvironmentModel } from './environmentAssets'
import { getPhotographicMaterialMaps } from './textureAssets'
import { getProceduralMaps } from './proceduralSurfaces'
import { addWeathering } from './weathering'
import { createMapModel } from './mapModels'
import { addVillageDetails } from './villageDetails'
import { addStructureMeshes, createSky, createSkyline, getVillageMaterials } from './structureRendering'
import { createOvercastSky, createRuinedSkyline } from './ruinedSkyline'
import { alignWallUv, createCorrugatedContainerGeometry, createDamagedWallGeometry, createDebrisGeometry, createJerseyBarrierGeometry, createPropGeometry, createSandbagGeometry, createStoneBlockGeometry, createTentGeometry, DEBRIS_KINDS, kitTransform, placeDebris, PROP_KINDS } from './worldKit'
import type { DebrisKind, PropKind } from './worldKit'
import { createLampHeadGeometry, createLampPostGeometry, createLightPoolTexture, LAMP, lampHead, lampLightSources, placeLampPosts } from './lampPosts'
import type { LightSource } from './lampPosts'
import { addBonfires } from './bonfires'

export interface BuiltDoor {
  definition: MapDoorDefinition
  group: THREE.Group
  obstacle: CollisionObstacle
}

export interface BuiltMap {
  group: THREE.Group
  obstacles: CollisionObstacle[]
  doors: BuiltDoor[]
  ambient: THREE.Points
  /** Pioggia, polvere o spore che cadono o fluttuano (null senza meteo). */
  weather: THREE.Points | null
  /** Braci che fluttuano (null sulle mappe con pioggia o spore). */
  embers: THREE.Points | null
  /** Coperture basse abbattibili dagli zombie: istanza e matrice originale per ripristinarle. */
  covers: Map<string, { mesh: THREE.InstancedMesh; index: number; matrix: THREE.Matrix4 }>
  theme: MapTheme
  /** Lampioni e luci fisse della mappa: le luci vere della partita si spostano sulle più vicine. */
  lightSources: LightSource[]
  /** Fiamme dei falò da far tremolare (null senza falò). */
  flames: THREE.Object3D | null
}

/**
 * Terreno: un quadrato, forato dove le scale scendono nel sottosuolo (altrimenti coprirebbe
 * il vano). Il piano è disegnato in XY e ruotato a terra dal chiamante.
 */
function createGroundGeometry(size: number, openings: readonly { minX: number; maxX: number; minZ: number; maxZ: number }[]): THREE.BufferGeometry {
  if (openings.length === 0) return new THREE.PlaneGeometry(size, size)
  const half = size / 2
  const shape = new THREE.Shape([new THREE.Vector2(-half, -half), new THREE.Vector2(half, -half), new THREE.Vector2(half, half), new THREE.Vector2(-half, half)])
  for (const opening of openings) {
    // Dopo la rotazione di -90° su X, la y del piano diventa -z del mondo.
    shape.holes.push(new THREE.Path([
      new THREE.Vector2(opening.minX, -opening.maxZ), new THREE.Vector2(opening.maxX, -opening.maxZ),
      new THREE.Vector2(opening.maxX, -opening.minZ), new THREE.Vector2(opening.minX, -opening.minZ),
    ]))
  }
  const geometry = new THREE.ShapeGeometry(shape)
  // UV come il PlaneGeometry (0–1 sul quadrato), così la texture del terreno resta uguale.
  const position = geometry.attributes.position!
  const uv = new Float32Array(position.count * 2)
  for (let index = 0; index < position.count; index += 1) {
    uv[index * 2] = (position.getX(index) + half) / size
    uv[index * 2 + 1] = (position.getY(index) + half) / size
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return geometry
}

/**
 * Meteo: una nuvola di particelle in un unico draw call. Il gioco la sposta in blocco
 * (verso il basso per la pioggia, lentamente per polvere e spore) e la riporta su a ciclo.
 */
function createWeather(theme: MapTheme, extent: number): THREE.Points | null {
  if (theme.weather === 'none') return null
  const falling = theme.weather === 'rain' || theme.weather === 'drizzle'
  const count = theme.weather === 'rain' ? 2200 : theme.weather === 'drizzle' ? 1200 : 700
  const positions = new Float32Array(count * 3)
  for (let index = 0; index < count; index += 1) {
    positions[index * 3] = (Math.random() - 0.5) * extent * 2
    positions[index * 3 + 1] = Math.random() * WEATHER_HEIGHT
    positions[index * 3 + 2] = (Math.random() - 0.5) * extent * 2
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  const material = new THREE.PointsMaterial({
    color: theme.particles,
    size: falling ? 0.06 : theme.weather === 'spores' ? 0.12 : 0.08,
    transparent: true,
    opacity: falling ? 0.55 : 0.45,
    depthWrite: false,
  })
  const points = new THREE.Points(geometry, material)
  points.userData.weather = theme.weather
  points.frustumCulled = false
  return points
}

export const WEATHER_HEIGHT = 24

// Vernici spente e arrugginite: rosso ossido, blu sbiadito, verde militare, ocra, grigio.
const CONTAINER_COLORS = [0x6e2e26, 0x34505e, 0x46553a, 0x86653a, 0x55534e]

function createContainerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const context = canvas.getContext('2d')
  if (context) {
    context.fillStyle = '#d8d8d8'
    context.fillRect(0, 0, 256, 128)
    for (let x = 0; x < 256; x += 12) {
      context.fillStyle = 'rgba(0,0,0,0.22)'
      context.fillRect(x, 0, 4, 128)
      context.fillStyle = 'rgba(255,255,255,0.18)'
      context.fillRect(x + 6, 0, 2, 128)
    }
    context.fillStyle = 'rgba(0,0,0,0.25)'
    context.fillRect(0, 0, 256, 6)
    context.fillRect(0, 122, 256, 6)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function createCrateTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const context = canvas.getContext('2d')
  if (context) {
    context.fillStyle = '#8a6a42'
    context.fillRect(0, 0, 128, 128)
    for (let y = 0; y < 128; y += 21) {
      context.fillStyle = y % 42 === 0 ? '#7a5c38' : '#93734a'
      context.fillRect(0, y, 128, 19)
      context.fillStyle = 'rgba(0,0,0,0.3)'
      context.fillRect(0, y + 19, 128, 2)
    }
    context.strokeStyle = '#5a4128'
    context.lineWidth = 10
    context.strokeRect(5, 5, 118, 118)
    context.beginPath()
    context.moveTo(10, 10)
    context.lineTo(118, 118)
    context.stroke()
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function createBarrelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 64
  const context = canvas.getContext('2d')
  if (context) {
    context.fillStyle = '#d9d9d9'
    context.fillRect(0, 0, 128, 64)
    context.fillStyle = 'rgba(0,0,0,0.3)'
    for (const y of [10, 32, 54]) context.fillRect(0, y, 128, 3)
    context.fillStyle = 'rgba(0,0,0,0.18)'
    for (let index = 0; index < 30; index += 1) context.fillRect((index * 37) % 128, (index * 13) % 64, 3, 2)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function createDoorSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 128
  const context = canvas.getContext('2d')
  if (context) {
    context.fillStyle = '#d8d3bd'
    context.fillRect(0, 0, 512, 128)
    context.fillStyle = '#222724'
    context.fillRect(8, 8, 496, 112)
    context.fillStyle = '#d8d3bd'
    context.font = 'bold 44px sans-serif'
    context.textAlign = 'center'
    context.fillText('ACCESSO  //  13', 256, 58)
    context.fillStyle = '#c7a43c'
    context.font = '22px sans-serif'
    context.fillText('AREA CONTAMINATA · AUTORIZZAZIONE RICHIESTA', 256, 96)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function createPaintedSteelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const context = canvas.getContext('2d')
  if (context) {
    context.fillStyle = '#76817e'
    context.fillRect(0, 0, 256, 256)
    for (let index = 0; index < 1800; index += 1) {
      const x = (index * 73) % 256
      const y = (index * 151) % 256
      const shade = 70 + index % 55
      context.fillStyle = `rgba(${shade},${shade + 7},${shade + 5},0.12)`
      context.fillRect(x, y, 1 + index % 3, 1 + (index * 3) % 4)
    }
    for (let index = 0; index < 24; index += 1) {
      const x = (index * 97) % 256
      const y = (index * 41) % 220
      const gradient = context.createLinearGradient(x, y, x, y + 30)
      gradient.addColorStop(0, 'rgba(58,38,25,0.34)')
      gradient.addColorStop(1, 'rgba(58,38,25,0)')
      context.fillStyle = gradient
      context.fillRect(x, y, 1 + index % 3, 30)
    }
    context.strokeStyle = 'rgba(190,198,190,0.24)'
    context.lineWidth = 1
    for (let index = 0; index < 35; index += 1) {
      const x = (index * 61) % 256
      const y = (index * 107) % 256
      context.beginPath()
      context.moveTo(x, y)
      context.lineTo(x + 8 + index % 17, y + index % 3)
      context.stroke()
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  return texture
}

function createDoorModel(width: number, height: number): THREE.Group {
  const group = new THREE.Group()
  const paintedSteel = new THREE.MeshStandardMaterial({
    color: 0xc1c7c2,
    map: createPaintedSteelTexture(),
    metalness: 0.28,
    roughness: 0.72,
  })
  const frame = new THREE.MeshStandardMaterial({ color: 0x363a38, metalness: 0.65, roughness: 0.48 })
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x263239, metalness: 0.25, roughness: 0.16, clearcoat: 0.8 })
  const handle = new THREE.MeshStandardMaterial({ color: 0xa0a19b, metalness: 0.9, roughness: 0.3 })
  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material): THREE.Mesh => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material)
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  }
  addBox(width, height, 0.22, 0, height / 2, 0, paintedSteel)
  addBox(width + 0.28, 0.14, 0.38, 0, height + 0.04, 0, frame)
  for (const side of [-1, 1]) addBox(0.14, height + 0.1, 0.38, side * (width / 2 + 0.07), height / 2, 0, frame)
  addBox(width - 0.12, 0.34, 0.04, 0, 0.19, 0.135, frame)
  addBox(0.022, height - 0.15, 0.035, 0, height / 2, 0.14, frame)
  const signMaterial = new THREE.MeshBasicMaterial({ map: createDoorSignTexture() })
  for (const side of [-1, 1]) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(1.65, width * 0.65), 0.4), signMaterial)
    sign.position.set(0, height * 0.89, side * 0.205)
    if (side < 0) sign.rotation.y = Math.PI
    group.add(sign)
  }
  const boltPositions: THREE.Vector3[] = []
  for (const x of [-width / 2 + 0.09, width / 2 - 0.09]) {
    for (let index = 0; index < 7; index += 1) boltPositions.push(new THREE.Vector3(x, 0.16 + index * (height - 0.3) / 6, 0.16))
  }
  const bolts = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 6, 4), handle, boltPositions.length)
  const boltTransform = new THREE.Object3D()
  boltPositions.forEach((position, index) => {
    boltTransform.position.copy(position)
    boltTransform.updateMatrix()
    bolts.setMatrixAt(index, boltTransform.matrix)
  })
  group.add(bolts)
  for (const side of [-1, 1]) {
    const z = side * 0.125
    addBox(width - 0.2, height * 0.29, 0.035, 0, height * 0.25, z, paintedSteel)
    addBox(width - 0.2, height * 0.26, 0.035, 0, height * 0.51, z, paintedSteel)
    addBox(0.86, 0.38, 0.045, 0, height * 0.76, z + side * 0.025, frame)
    addBox(0.72, 0.27, 0.02, 0, height * 0.76, z + side * 0.055, glass)
    addBox(0.025, 0.29, 0.025, 0, height * 0.76, z + side * 0.07, frame)
    addBox(0.12, 0.28, 0.045, width * 0.33, height * 0.46, z + side * 0.04, frame)
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.17, 12), handle)
    grip.rotation.z = Math.PI / 2
    grip.position.set(width * 0.33 - 0.045, height * 0.47, z + side * 0.085)
    group.add(grip)
    for (const y of [height * 0.18, height * 0.5, height * 0.83]) {
      const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.16, 12), handle)
      hinge.position.set(-width / 2 + 0.07, y, z + side * 0.04)
      group.add(hinge)
    }
  }
  return group
}

/** Illuminazione di base della mappa: la partita Zombie usa quella horror (`HORROR_LIGHTING`). */
export interface MapLighting {
  hemisphereIntensity: number
  keyShadow: boolean
  /** Cielo coperto e skyline in rovina (direzione horror); senza, cielo e skyline classici (TCT). */
  overcastSky?: boolean
}

/** Lunghezza di un tratto del muro di confine (m). */
const BOUNDARY_PIECE = 6

const DEFAULT_LIGHTING: MapLighting = { hemisphereIntensity: 2.1, keyShadow: true }

export function buildMap(map: MapDefinition, lighting: MapLighting = DEFAULT_LIGHTING): BuiltMap {
  const group = new THREE.Group()
  const obstacles = createStaticSolids(map)
  const underground = getMapUnderground(map)
  const inOpening = (x: number, z: number, margin: number) => underground.openings.some((opening) =>
    x > opening.minX - margin && x < opening.maxX + margin && z > opening.minZ - margin && z < opening.maxZ + margin)
  const doors: BuiltDoor[] = []
  const extent = map.arenaLimit + 6

  const theme = map.theme ?? DEFAULT_THEME
  const skyColors = { top: theme.skyTop, horizon: theme.skyHorizon, glow: theme.skyGlow }
  group.add(lighting.overcastSky ? createOvercastSky(skyColors) : createSky(skyColors, map.id))
  group.add(new THREE.HemisphereLight(theme.hemisphereSky, theme.hemisphereGround, lighting.hemisphereIntensity))
  const keyLight = new THREE.DirectionalLight(theme.keyLight, theme.keyIntensity)
  keyLight.position.set(-extent * 0.45, extent * 0.9, extent * 0.55)
  keyLight.castShadow = lighting.keyShadow
  keyLight.shadow.mapSize.set(1024, 1024)
  keyLight.shadow.camera.left = -extent
  keyLight.shadow.camera.right = extent
  keyLight.shadow.camera.top = extent
  keyLight.shadow.camera.bottom = -extent
  keyLight.shadow.camera.near = 1
  keyLight.shadow.camera.far = extent * 3.2
  keyLight.shadow.bias = -0.0005
  keyLight.shadow.normalBias = 0.02
  group.add(keyLight)
  const rimLight = new THREE.DirectionalLight(theme.rimLight, theme.rimIntensity)
  rimLight.position.set(extent * 0.6, extent * 0.4, -extent)
  group.add(rimLight)
  // Le mappe da modello hanno il loro quartiere attorno: niente skyline procedurale.
  if (!map.model) group.add(lighting.overcastSky ? createRuinedSkyline(map) : createSkyline(map))
  const model = map.model ? createMapModel(map, underground.openings) : null
  if (model) group.add(model)
  if (map.dressing) group.add(buildStreetDressing(map.dressing, underground.openings))
  if (map.shops || map.facadeRows) group.add(buildShops(map.shops ?? [], map.facadeRows ?? []))

  const groundSize = map.arenaLimit * 2 + 9
  const village = theme.surface === 'village'
  const groundMaps = village ? getProceduralMaps('cobble', groundSize / 2.8) : getPhotographicMaterialMaps('asphalt', groundSize / 3.5) ?? createIndustrialMaterialMaps(theme.ground[0], theme.ground[1], map.arenaLimit / 1.6)
  const wallMaps = village ? getProceduralMaps('masonry', 1.01) : getPhotographicMaterialMaps('concrete', 1.8) ?? createIndustrialMaterialMaps('#48535f', '#65717c', 2)
  // Con la pioggia l'asfalto è bagnato: meno ruvido, riflette il cielo e le insegne.
  const wet = theme.weather === 'rain' || theme.weather === 'drizzle'
  const ground = new THREE.Mesh(
    createGroundGeometry(groundSize, underground.openings),
    new THREE.MeshStandardMaterial({ color: village ? 0xc9c4ba : 0x85898b, map: groundMaps.map, normalMap: groundMaps.normalMap, normalScale: new THREE.Vector2(0.8, 0.8), roughnessMap: groundMaps.roughnessMap, roughness: wet ? 0.42 : 0.9, metalness: wet ? 0.08 : 0, envMapIntensity: wet ? 1 : 0.65 }),
  )
  ground.receiveShadow = true
  if (village) addWeathering(ground.material, {})
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.06
  ground.name = 'map-ground'
  // Con il modello il terreno è suo; il nostro resta solo finché il modello non arriva.
  if (!model) group.add(ground)
  // Pozzanghere riflettenti per spezzare l'uniformità del terreno.
  const puddleMaterial = new THREE.MeshStandardMaterial({ color: 0x3a4a5c, roughness: 0.06, metalness: 0.85, transparent: true, opacity: wet ? 0.5 : 0.32, depthWrite: false, envMapIntensity: wet ? 2 : 1 })
  const puddleGeometries: THREE.BufferGeometry[] = []
  for (let index = 0; index < Math.round(map.arenaLimit / (wet ? 1.3 : 2.5)); index += 1) {
    const angle = index * 2.399
    const radius = map.arenaLimit * (0.25 + ((index * 37) % 70) / 100)
    if (inOpening(Math.cos(angle) * radius, Math.sin(angle) * radius, 2.5)) continue
    const geometry = new THREE.CircleGeometry(0.8 + (index % 4) * 0.45, 20)
    geometry.scale(1.6, 1, 1)
    geometry.rotateX(-Math.PI / 2)
    geometry.translate(Math.cos(angle) * radius, -0.045, Math.sin(angle) * radius)
    puddleGeometries.push(geometry)
  }
  const puddles = mergeGeometries(puddleGeometries, false)
  for (const geometry of puddleGeometries) geometry.dispose()
  if (puddles && !map.model) {
    const mesh = new THREE.Mesh(puddles, puddleMaterial)
    mesh.receiveShadow = true
    group.add(mesh)
  }
  const boundaryMaps = village ? getProceduralMaps('masonry', 2.5) : wallMaps
  if (village) for (const texture of Object.values(boundaryMaps)) texture.repeat.set(2.5, 1.4)
  const boundaryMaterial = new THREE.MeshStandardMaterial({ color: 0xbdbdb8, map: boundaryMaps.map, normalMap: boundaryMaps.normalMap, normalScale: new THREE.Vector2(0.65, 0.65), roughnessMap: boundaryMaps.roughnessMap, roughness: 0.9, metalness: 0.02 })
  if (village) addWeathering(boundaryMaterial, { damp: true })
  // Confine: tratti di muro scheggiato da 6 m (una draw call), girati a vicenda per non ripetersi.
  const boundary = map.arenaLimit + 1.3
  const wallGeometry = createDamagedWallGeometry(map.arenaLimit)
  if (village) alignWallUv(wallGeometry)
  const pieces = Math.ceil((boundary * 2) / BOUNDARY_PIECE)
  const boundaryWall = new THREE.InstancedMesh(wallGeometry, boundaryMaterial, pieces * 4)
  boundaryWall.receiveShadow = true
  const piece = new THREE.Object3D()
  let boundaryIndex = 0
  for (const side of [-1, 1]) {
    for (const vertical of [false, true]) {
      for (let index = 0; index < pieces; index += 1) {
        const along = -boundary + (index + 0.5) * (boundary * 2 / pieces)
        const length = boundary * 2 / pieces
        // Varchi nel muro di confine dove passano i treni.
        if (vertical && map.trains?.tracks.some((track) => Math.abs(track.z - along) < length / 2 + 2)) continue
        kitTransform(piece, vertical
          ? { x: side * boundary, z: along, width: 0.35, height: 3.4, depth: length }
          : { x: along, z: side * boundary, width: length, height: 3.4, depth: 0.35 })
        piece.position.y = -0.1
        if (index % 2 === 1) piece.rotation.y += Math.PI
        piece.updateMatrix()
        boundaryWall.setMatrixAt(boundaryIndex, piece.matrix)
        boundaryIndex += 1
      }
    }
  }
  boundaryWall.count = boundaryIndex
  boundaryWall.instanceMatrix.needsUpdate = true
  group.add(boundaryWall)

  const materials = {
    // Barriere new jersey: cemento più chiaro dei muri, consumato.
    cover: new THREE.MeshStandardMaterial({ color: 0xa9a59c, map: wallMaps.map, normalMap: wallMaps.normalMap, normalScale: new THREE.Vector2(0.7, 0.7), roughnessMap: wallMaps.roughnessMap, metalness: 0, roughness: 0.92 }),
    wall: new THREE.MeshStandardMaterial({ color: 0xc7c5bf, map: wallMaps.map, normalMap: wallMaps.normalMap, normalScale: new THREE.Vector2(0.7, 0.7), roughnessMap: wallMaps.roughnessMap, roughness: 0.9, metalness: 0.02 }),
    container: new THREE.MeshStandardMaterial({ color: 0xffffff, map: createContainerTexture(), roughness: 0.72, metalness: 0.38 }),
    pillar: new THREE.MeshStandardMaterial({ color: 0x515653, metalness: 0.3, roughness: 0.7 }),
  }
  const kitMaterials = {
    tent: new THREE.MeshStandardMaterial({ color: 0x4d5040, roughness: 0.95, side: THREE.DoubleSide }),
    sandbags: new THREE.MeshStandardMaterial({ color: 0x7a6c52, roughness: 1 }),
  }
  // Marmo grezzo: chiaro, con la grana del cemento.
  const stoneMaterial = new THREE.MeshStandardMaterial({ color: 0xd8d4ca, map: wallMaps.map, normalMap: wallMaps.normalMap, roughness: 0.75 })
  const boxGeometry = new THREE.BoxGeometry(1, 1, 1)
  const transform = new THREE.Object3D()
  const covers: BuiltMap['covers'] = new Map()
  // Pezzi del kit al posto dei cubi: coperture basse = barriere new jersey, coperture alte e muri =
  // muri scheggiati, container = lamiera ondulata. Stesse matrici, stesse collisioni a scatola.
  const kitPieces = [
    { key: 'barrier', geometry: createJerseyBarrierGeometry(), material: materials.cover, pick: (d: MapObstacleDefinition) => d.style === 'cover' && d.height <= COVER.maxHeight },
    { key: 'block', geometry: wallGeometry, material: materials.wall, pick: (d: MapObstacleDefinition) => d.style === 'wall' || (d.style === 'cover' && d.height > COVER.maxHeight) },
    { key: 'container', geometry: createCorrugatedContainerGeometry(), material: materials.container, pick: (d: MapObstacleDefinition) => d.style === 'container' },
    { key: 'tent', geometry: createTentGeometry(), material: kitMaterials.tent, pick: (d: MapObstacleDefinition) => d.style === 'tent' },
    { key: 'sandbags', geometry: createSandbagGeometry(), material: kitMaterials.sandbags, pick: (d: MapObstacleDefinition) => d.style === 'sandbags' },
    { key: 'stone', geometry: createStoneBlockGeometry(), material: stoneMaterial, pick: (d: MapObstacleDefinition) => d.style === 'stone' },
    { key: 'step', geometry: boxGeometry, material: stoneMaterial, pick: (d: MapObstacleDefinition) => d.style === 'step' },
  ] as const
  for (const kit of kitPieces) {
    const definitions = map.obstacles.filter(kit.pick)
    if (definitions.length === 0) continue
    const instances = new THREE.InstancedMesh(kit.geometry, kit.material, definitions.length)
    instances.castShadow = true
    instances.receiveShadow = true
    definitions.forEach((definition, index) => {
      kitTransform(transform, definition)
      transform.updateMatrix()
      instances.setMatrixAt(index, transform.matrix)
      if (definition.style === 'cover' && definition.height <= COVER.maxHeight) covers.set(definition.id, { mesh: instances, index, matrix: transform.matrix.clone() })
      if (kit.key === 'container') instances.setColorAt(index, new THREE.Color(CONTAINER_COLORS[index % CONTAINER_COLORS.length]!))
    })
    instances.instanceMatrix.needsUpdate = true
    if (instances.instanceColor) instances.instanceColor.needsUpdate = true
    group.add(instances)
  }
  // Ferri d'armatura che spuntano dalla cima dei muri scheggiati.
  const walls = map.obstacles.filter((d) => d.style === 'wall')
  if (walls.length > 0) {
    const rebarGeometry = new THREE.CylinderGeometry(0.014, 0.014, 1, 4)
    rebarGeometry.translate(0, 0.5, 0)
    const rebar = new THREE.InstancedMesh(rebarGeometry, new THREE.MeshStandardMaterial({ color: 0x3a2a20, roughness: 0.8, metalness: 0.5 }), walls.length * 3)
    walls.forEach((definition, wallIndex) => {
      const alongZ = definition.depth > definition.width
      const length = alongZ ? definition.depth : definition.width
      for (let bar = 0; bar < 3; bar += 1) {
        const offset = (bar - 1) * length * 0.3 + Math.sin(wallIndex * 12.9 + bar * 4.1) * length * 0.08
        const spot = fromFootprint(definition, alongZ ? 0 : offset, alongZ ? offset : 0)
        transform.position.set(spot.x, definition.height - 0.08, spot.z)
        transform.rotation.set(Math.sin(wallIndex + bar) * 0.25, 0, Math.cos(wallIndex * 3 + bar) * 0.25)
        transform.scale.set(1, 0.25 + Math.abs(Math.sin(wallIndex * 7 + bar * 3)) * 0.45, 1)
        transform.updateMatrix()
        rebar.setMatrixAt(wallIndex * 3 + bar, transform.matrix)
      }
    })
    rebar.instanceMatrix.needsUpdate = true
    group.add(rebar)
  }

  // Casse e barili usano modelli locali; i vecchi solidi restano solo come fallback.
  const crateFallback = new THREE.MeshStandardMaterial({ color: 0xffffff, map: createCrateTexture(), roughness: 0.85 })
  for (const definition of map.obstacles.filter((candidate) => candidate.style === 'crate')) {
    const model = createEnvironmentModel('wooden_military_crate', new THREE.Vector3(definition.width, definition.height, definition.depth)) ?? new THREE.Mesh(boxGeometry, crateFallback)
    if (model instanceof THREE.Mesh) model.scale.set(definition.width, definition.height, definition.depth)
    model.position.set(definition.x, model instanceof THREE.Mesh ? definition.height / 2 : 0, definition.z)
    model.rotation.y = definition.rotation ?? 0
    model.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true
        object.receiveShadow = true
      }
    })
    group.add(model)
  }
  const barrelDefinitions = map.obstacles.filter((definition) => definition.style === 'barrel')
  const barrelFallback = new THREE.MeshStandardMaterial({ color: 0x536978, map: createBarrelTexture(), metalness: 0.5, roughness: 0.5 })
  barrelDefinitions.forEach((definition, index) => {
    const model = createEnvironmentModel('barrel_03', new THREE.Vector3(definition.width, definition.height, definition.depth)) ?? new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 14), barrelFallback)
    if (model instanceof THREE.Mesh) model.scale.set(definition.width, definition.height, definition.depth)
    model.position.set(definition.x, model instanceof THREE.Mesh ? definition.height / 2 : 0, definition.z)
    model.rotation.y = index * 0.7
    model.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true
        object.receiveShadow = true
      }
    })
    group.add(model)
  })

  // Auto e muletti: carrozzeria, abitacolo, fari.
  const carPaint = [0x7a1f2b, 0x24445e, 0xb8b2a4, 0x2c2f33]
  const glassMaterial = new THREE.MeshStandardMaterial({ color: 0x0e1820, metalness: 0.8, roughness: 0.1 })
  const tireMaterial = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 })
  const lightMaterial = new THREE.MeshStandardMaterial({ color: 0xfff0d0, emissive: 0xffd28a, emissiveIntensity: 1.4 })
  map.obstacles.filter((definition) => definition.style === 'car').forEach((definition, index) => {
    const realisticCar = createEnvironmentModel('covered_car', new THREE.Vector3(definition.width, definition.height, definition.depth))
    if (realisticCar) {
      realisticCar.position.set(definition.x, 0, definition.z)
      realisticCar.rotation.y = (definition.depth <= definition.width ? Math.PI / 2 : 0) + (definition.rotation ?? 0)
      group.add(realisticCar)
      return
    }
    const car = new THREE.Group()
    const alongZ = definition.depth > definition.width
    const length = alongZ ? definition.depth : definition.width
    const width = alongZ ? definition.width : definition.depth
    const paint = new THREE.MeshStandardMaterial({ color: carPaint[index % carPaint.length], metalness: 0.6, roughness: 0.35 })
    const body = new THREE.Mesh(new RoundedBoxGeometry(width, definition.height * 0.55, length, 3, 0.12), paint)
    body.position.y = definition.height * 0.38
    car.add(body)
    const cabin = new THREE.Mesh(new RoundedBoxGeometry(width * 0.86, definition.height * 0.45, length * 0.5, 3, 0.12), glassMaterial)
    cabin.position.set(0, definition.height * 0.78, -length * 0.05)
    car.add(cabin)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.22, 14), tireMaterial)
      tire.rotation.z = Math.PI / 2
      tire.position.set(sx * width * 0.48, 0.3, sz * length * 0.32)
      car.add(tire)
    }
    for (const sx of [-1, 1]) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.05), lightMaterial)
      lamp.position.set(sx * width * 0.32, definition.height * 0.45, -length / 2 - 0.01)
      car.add(lamp)
    }
    car.position.set(definition.x, 0, definition.z)
    car.rotation.y = (alongZ ? 0 : Math.PI / 2) + (definition.rotation ?? 0)
    car.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true
        object.receiveShadow = true
      }
    })
    group.add(car)
  })

  for (const definition of map.obstacles) {
    if (definition.style !== 'pillar') continue
    const lod = new THREE.LOD()
    lod.position.set(definition.x, definition.height / 2, definition.z)
    const high = new THREE.Mesh(new THREE.CylinderGeometry(definition.width * 0.45, definition.width * 0.6, definition.height, 8), materials.pillar)
    const low = new THREE.Mesh(new THREE.CylinderGeometry(definition.width * 0.45, definition.width * 0.6, definition.height, 4), materials.pillar)
    high.castShadow = true
    high.receiveShadow = true
    low.castShadow = true
    lod.addLevel(high, 0)
    lod.addLevel(low, 22)
    group.add(lod)
    const light = new THREE.PointLight(0xffd2a0, 18, 14)
    light.position.set(definition.x, definition.height * 0.75, definition.z)
    group.add(light)
  }

  addStructureMeshes(group, map, getMapStructures(map))
  if (village) addVillageDetails(group, map, getMapStructures(map), getVillageMaterials())

  for (const definition of map.doors) {
    const alongX = definition.width >= definition.depth
    const doorGroup = createDoorModel(Math.max(definition.width, definition.depth), definition.height)
    doorGroup.position.set(definition.x, 0, definition.z)
    doorGroup.rotation.y = (alongX ? 0 : Math.PI / 2) + (definition.rotation ?? 0)
    group.add(doorGroup)
    const obstacle = createDoorSolid(definition)
    obstacles.push(obstacle)
    doors.push({ definition, group: doorGroup, obstacle })
  }

  addMapDetails(group, map)

  // Oggetti di scena (barelle, letti...): un InstancedMesh per tipo, nessuna collisione.
  const propMaterials: Record<PropKind, THREE.Material> = {
    gurney: new THREE.MeshStandardMaterial({ color: 0x8d8f8c, roughness: 0.55, metalness: 0.5 }),
    wheelchair: new THREE.MeshStandardMaterial({ color: 0x2a2b2c, roughness: 0.6, metalness: 0.4 }),
    'iv-stand': new THREE.MeshStandardMaterial({ color: 0xa3a6a6, roughness: 0.4, metalness: 0.7 }),
    bed: new THREE.MeshStandardMaterial({ color: 0xa8a294, roughness: 0.85 }),
    cart: new THREE.MeshStandardMaterial({ color: 0x5a4638, roughness: 0.8, metalness: 0.35 }),
    cross: new THREE.MeshStandardMaterial({ color: 0x9c9a92, roughness: 0.9 }),
    bench: new THREE.MeshStandardMaterial({ color: 0x5b4632, roughness: 0.85 }),
    woodpile: new THREE.MeshStandardMaterial({ color: 0x6d5238, roughness: 0.95 }),
    'cable-cabin': new THREE.MeshStandardMaterial({ color: 0x7a3a30, roughness: 0.6, metalness: 0.35 }),
  }
  for (const kind of PROP_KINDS) {
    const props = (map.props ?? []).filter((prop) => prop.kind === kind)
    if (props.length === 0) continue
    const mesh = new THREE.InstancedMesh(createPropGeometry(kind), propMaterials[kind], props.length)
    mesh.receiveShadow = true
    props.forEach((prop, index) => {
      transform.position.set(prop.x, prop.y ?? 0, prop.z)
      transform.rotation.set(0, prop.rotation, 0)
      transform.scale.setScalar(1)
      transform.updateMatrix()
      mesh.setMatrixAt(index, transform.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.name = `prop-${kind}`
    group.add(mesh)
  }

  // Detriti decorativi (nessuna collisione): un InstancedMesh per tipo, ombre solo ricevute.
  const debrisMaterials: Record<DebrisKind, THREE.Material> = {
    rubble: new THREE.MeshStandardMaterial({ color: 0x8a867e, map: wallMaps.map, roughness: 0.95 }),
    slab: new THREE.MeshStandardMaterial({ color: 0x9a968d, map: wallMaps.map, normalMap: wallMaps.normalMap, roughness: 0.92 }),
    bags: new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.45, metalness: 0.05 }),
    tire: new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.95 }),
  }
  const debris = placeDebris(map, 1)
  for (const kind of DEBRIS_KINDS) {
    const pieces = debris.filter((piece) => piece.kind === kind)
    if (pieces.length === 0) continue
    const mesh = new THREE.InstancedMesh(createDebrisGeometry(kind), debrisMaterials[kind], pieces.length)
    mesh.receiveShadow = true
    pieces.forEach((piece, index) => {
      transform.position.set(piece.x, -0.04, piece.z)
      transform.rotation.set(0, piece.rotation, 0)
      transform.scale.setScalar(piece.scale)
      transform.updateMatrix()
      mesh.setMatrixAt(index, transform.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.name = `debris-${kind}`
    group.add(mesh)
  }

  const dustPositions = new Float32Array(1200)
  for (let index = 0; index < dustPositions.length; index += 3) {
    dustPositions[index] = (Math.random() - 0.5) * map.arenaLimit * 2
    dustPositions[index + 1] = 0.2 + Math.random() * 9
    dustPositions[index + 2] = (Math.random() - 0.5) * map.arenaLimit * 2
  }
  const dustGeometry = new THREE.BufferGeometry()
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3))
  const ambient = new THREE.Points(dustGeometry, new THREE.PointsMaterial({ color: theme.particles, size: 0.05, transparent: true, opacity: 0.3, depthWrite: false }))
  group.add(ambient)
  const weather = createWeather(theme, extent)
  if (weather) group.add(weather)

  addLightShafts(group)
  const embers = createEmbers(theme.weather, extent)
  if (embers) {
    embers.position.y = -EMBER_HEIGHT
    group.add(embers)
  }

  const lightSources: LightSource[] = []
  if (lighting.overcastSky) lightSources.push(...addLampPosts(group, map))
  const bonfires = addBonfires(group, map.bonfires ?? [])
  lightSources.push(...bonfires.lightSources)
  group.updateMatrixWorld(true)
  const lightPosition = new THREE.Vector3()
  group.traverse((object) => {
    if (!(object instanceof THREE.PointLight)) return
    object.getWorldPosition(lightPosition)
    lightSources.push({ position: { x: lightPosition.x, y: lightPosition.y, z: lightPosition.z }, color: object.color.getHex(), intensity: object.intensity, distance: object.distance, decay: object.decay })
  })
  return { group, obstacles, doors, ambient, weather, embers, covers, theme, lightSources, flames: bonfires.flames }
}

/**
 * Aggiunge il modello 3D a una mappa costruita prima che arrivasse (partita già iniziata):
 * toglie il terreno provvisorio. False se non serve o se il modello non è ancora pronto.
 */
export function attachMapModel(built: BuiltMap, map: MapDefinition): boolean {
  if (!map.model || built.group.getObjectByName('map-model')) return false
  const model = createMapModel(map, getMapUnderground(map).openings)
  if (!model) return false
  const ground = built.group.getObjectByName('map-ground')
  if (ground instanceof THREE.Mesh) {
    built.group.remove(ground)
    ground.geometry.dispose()
  }
  built.group.add(model)
  return true
}

/** Lampioni: pali, lampade accese e pozze di luce a terra, tre InstancedMesh in tutto. */
function addLampPosts(group: THREE.Group, map: MapDefinition): LightSource[] {
  const lamps = placeLampPosts(map)
  if (lamps.length === 0) return []
  const transform = new THREE.Object3D()
  const posts = new THREE.InstancedMesh(createLampPostGeometry(), new THREE.MeshStandardMaterial({ color: 0x2c2f30, roughness: 0.6, metalness: 0.6 }), lamps.length)
  const heads = new THREE.InstancedMesh(createLampHeadGeometry(), new THREE.MeshBasicMaterial({ color: 0xffffff }), lamps.length)
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
    map: createLightPoolTexture(), transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }), lamps.length)
  posts.castShadow = true
  posts.receiveShadow = true
  const color = new THREE.Color()
  lamps.forEach((lamp, index) => {
    transform.position.set(lamp.x, 0, lamp.z)
    transform.rotation.set(0, lamp.rotation, 0)
    transform.scale.setScalar(1)
    transform.updateMatrix()
    posts.setMatrixAt(index, transform.matrix)
    heads.setMatrixAt(index, transform.matrix)
    const head = lampHead(lamp)
    transform.position.set(head.x, 0.03, head.z)
    transform.rotation.set(0, 0, 0)
    transform.scale.set(LAMP.poolRadius * 2, 1, LAMP.poolRadius * 2)
    transform.updateMatrix()
    pools.setMatrixAt(index, transform.matrix)
    color.setHex(lamp.warm ? LAMP.warmColor : LAMP.coldColor)
    heads.setColorAt(index, color.clone().multiplyScalar(3))
    pools.setColorAt(index, color)
  })
  for (const mesh of [posts, heads, pools]) {
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    group.add(mesh)
  }
  pools.renderOrder = 1
  posts.name = 'lamp-posts'
  return lampLightSources(lamps)
}
