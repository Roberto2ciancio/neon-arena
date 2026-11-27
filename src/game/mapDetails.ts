import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { MapDefinition } from './maps'
import { getBuildingHeight } from './structures'
import { getMapUnderground } from './mapGeometry'

interface InstanceTransform {
  position: [number, number, number]
  scale: [number, number, number]
  rotation?: [number, number, number]
}

function addInstances(group: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, transforms: InstanceTransform[], shadows = true): void {
  if (transforms.length === 0) return
  const mesh = new THREE.InstancedMesh(geometry, material, transforms.length)
  const transform = new THREE.Object3D()
  transforms.forEach((entry, index) => {
    transform.position.set(...entry.position)
    transform.scale.set(...entry.scale)
    transform.rotation.set(...(entry.rotation ?? [0, 0, 0]))
    transform.updateMatrix()
    mesh.setMatrixAt(index, transform.matrix)
  })
  mesh.instanceMatrix.needsUpdate = true
  mesh.castShadow = shadows
  mesh.receiveShadow = shadows
  group.add(mesh)
}

function addStructuralFrames(group: THREE.Group, map: MapDefinition): void {
  const metal = new THREE.MeshStandardMaterial({ color: 0x252d32, metalness: 0.85, roughness: 0.34 })
  const box = new THREE.BoxGeometry(1, 1, 1)
  const covers: InstanceTransform[] = []
  const caps: InstanceTransform[] = []
  for (const obstacle of map.obstacles) {
    if (obstacle.style === 'cover') {
      for (const xSide of [-1, 1]) {
        for (const zSide of [-1, 1]) {
          covers.push({
            position: [obstacle.x + xSide * (obstacle.width / 2 - 0.05), obstacle.height / 2, obstacle.z + zSide * (obstacle.depth / 2 - 0.05)],
            scale: [0.09, obstacle.height + 0.08, 0.09],
          })
        }
      }
      for (const y of [0.08, obstacle.height - 0.08]) {
        for (const side of [-1, 1]) {
          covers.push({ position: [obstacle.x, y, obstacle.z + side * obstacle.depth / 2], scale: [obstacle.width, 0.08, 0.08] })
          covers.push({ position: [obstacle.x + side * obstacle.width / 2, y, obstacle.z], scale: [0.08, 0.08, obstacle.depth] })
        }
      }
    }
    if (obstacle.style === 'wall') caps.push({ position: [obstacle.x, obstacle.height + 0.035, obstacle.z], scale: [obstacle.width + 0.1, 0.07, obstacle.depth + 0.1] })
  }
  addInstances(group, box, metal, covers)
  addInstances(group, box, metal, caps)
}

function addStation(group: THREE.Group, map: MapDefinition): void {
  const railMaterial = new THREE.MeshStandardMaterial({ color: 0x71777a, metalness: 0.95, roughness: 0.24 })
  const sleeperMaterial = new THREE.MeshStandardMaterial({ color: 0x292421, roughness: 0.92 })
  const rails: InstanceTransform[] = []
  const sleepers: InstanceTransform[] = []
  for (const track of [-3.3, 3.3]) {
    for (const side of [-0.55, 0.55]) rails.push({ position: [track + side, 0.015, 0], scale: [0.075, 0.09, map.arenaLimit * 2] })
    for (let z = -map.arenaLimit; z <= map.arenaLimit; z += 1.15) sleepers.push({ position: [track, -0.015, z], scale: [1.75, 0.06, 0.22] })
  }
  addInstances(group, new THREE.BoxGeometry(1, 1, 1), railMaterial, rails)
  addInstances(group, new THREE.BoxGeometry(1, 1, 1), sleeperMaterial, sleepers)
}

function addDepot(group: THREE.Group, map: MapDefinition): void {
  const paint = new THREE.MeshStandardMaterial({ color: 0xd5a94d, roughness: 0.8, emissive: 0x3a2708, emissiveIntensity: 0.15 })
  const lines: InstanceTransform[] = []
  for (const x of [-5.8, 5.8]) {
    for (let z = -map.arenaLimit + 1; z < map.arenaLimit - 1; z += 2.4) lines.push({ position: [x, -0.02, z], scale: [0.12, 0.025, 1.25] })
  }
  addInstances(group, new THREE.BoxGeometry(1, 1, 1), paint, lines)
  const pipes: InstanceTransform[] = []
  for (const y of [2.4, 2.7]) pipes.push({ position: [0, y, -map.arenaLimit - 0.95], scale: [1, map.arenaLimit * 1.6, 1], rotation: [0, 0, Math.PI / 2] })
  addInstances(group, new THREE.CylinderGeometry(0.09, 0.09, 1, 12), new THREE.MeshStandardMaterial({ color: 0x4b5559, metalness: 0.82, roughness: 0.38 }), pipes)
}

function addDistrict(group: THREE.Group, map: MapDefinition): void {
  const asphalt = new THREE.MeshStandardMaterial({ color: 0x171b1e, roughness: 0.98 })
  for (const vertical of [true, false]) {
    const road = new THREE.Mesh(new THREE.PlaneGeometry(map.arenaLimit * 2, 9), asphalt)
    road.rotation.x = -Math.PI / 2
    road.rotation.z = vertical ? 0 : Math.PI / 2
    road.position.y = -0.045
    road.receiveShadow = true
    group.add(road)
  }
  const concrete = new THREE.MeshStandardMaterial({ color: 0x555b5c, roughness: 0.93 })
  const sidewalks: InstanceTransform[] = []
  for (const side of [-1, 1]) {
    sidewalks.push({ position: [side * 5.1, 0, 0], scale: [1.1, 0.1, map.arenaLimit * 2] })
    sidewalks.push({ position: [0, 0, side * 5.1], scale: [map.arenaLimit * 2, 0.1, 1.1] })
  }
  addInstances(group, new THREE.BoxGeometry(1, 1, 1), concrete, sidewalks)

  const poles: InstanceTransform[] = []
  const lamps: InstanceTransform[] = []
  const lampSpots: [number, number][] = [[-6, -8], [6, -8], [-6, 8], [6, 8]]
  for (const distance of [16, 26, 36]) lampSpots.push([-5.6, -distance], [5.6, distance], [-distance, 5.6], [distance, -5.6])
  lampSpots.forEach(([x, z], index) => {
    poles.push({ position: [x, 2.1, z], scale: [1, 4.2, 1] })
    lamps.push({ position: [x, 4.25, z], scale: [0.5, 0.16, 0.5] })
    if (index >= 4) return
    const light = new THREE.PointLight(0xffd5a0, 26, 14)
    light.position.set(x, 4.1, z)
    group.add(light)
  })
  // Strisce pedonali all'incrocio.
  const stripes: InstanceTransform[] = []
  for (const side of [-1, 1]) {
    for (let offset = -3.5; offset <= 3.5; offset += 1) {
      stripes.push({ position: [offset, -0.035, side * 6.2], scale: [0.5, 0.02, 1.6] })
      stripes.push({ position: [side * 6.2, -0.035, offset], scale: [1.6, 0.02, 0.5] })
    }
  }
  addInstances(group, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xd9d9d0, roughness: 0.8 }), stripes)
  addInstances(group, new THREE.CylinderGeometry(0.07, 0.1, 1, 10), new THREE.MeshStandardMaterial({ color: 0x242b2d, metalness: 0.8, roughness: 0.42 }), poles)
  addInstances(group, new RoundedBoxGeometry(1, 1, 1, 2, 0.08), new THREE.MeshStandardMaterial({ color: 0xffd9a8, emissive: 0xffb85d, emissiveIntensity: 2 }), lamps)
}

function addSign(group: THREE.Group, map: MapDefinition): void {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 256
  const context = canvas.getContext('2d')
  if (!context) return
  context.fillStyle = '#111820'
  context.fillRect(0, 0, 1024, 256)
  context.strokeStyle = '#58f5e5'
  context.lineWidth = 8
  context.strokeRect(12, 12, 1000, 232)
  context.fillStyle = '#dce9e8'
  context.font = 'bold 92px sans-serif'
  context.textAlign = 'center'
  context.fillText(map.name.toUpperCase(), 512, 125)
  context.fillStyle = '#58f5e5'
  context.font = '32px sans-serif'
  context.fillText('AUTHORIZED PERSONNEL // SECTOR ACTIVE', 512, 190)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const z = -map.arenaLimit - 0.95
  const backing = new THREE.Mesh(new RoundedBoxGeometry(6.4, 1.65, 0.15, 3, 0.06), new THREE.MeshStandardMaterial({ color: 0x1a2228, metalness: 0.75, roughness: 0.35 }))
  backing.position.set(0, 2.8, z)
  group.add(backing)
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(6.1, 1.45), new THREE.MeshBasicMaterial({ map: texture }))
  sign.position.set(0, 2.8, z + 0.081)
  group.add(sign)
}

function addContainerDetails(group: THREE.Group, map: MapDefinition): void {
  const ribs: InstanceTransform[] = []
  for (const obstacle of map.obstacles) {
    if (obstacle.style !== 'container') continue
    const alongZ = obstacle.depth >= obstacle.width
    const length = alongZ ? obstacle.depth : obstacle.width
    const width = alongZ ? obstacle.width : obstacle.depth
    const count = Math.max(3, Math.floor(length / 0.42))
    for (let index = 0; index <= count; index += 1) {
      const offset = -length / 2 + index * length / count
      for (const side of [-1, 1]) {
        ribs.push(alongZ
          ? { position: [obstacle.x + side * (width / 2 + 0.025), obstacle.height / 2, obstacle.z + offset], scale: [0.055, obstacle.height * 0.88, 0.075] }
          : { position: [obstacle.x + offset, obstacle.height / 2, obstacle.z + side * (width / 2 + 0.025)], scale: [0.075, obstacle.height * 0.88, 0.055] })
      }
    }
    for (const xSide of [-1, 1]) {
      for (const zSide of [-1, 1]) ribs.push({
        position: [obstacle.x + xSide * obstacle.width / 2, obstacle.height / 2, obstacle.z + zSide * obstacle.depth / 2],
        scale: [0.11, obstacle.height + 0.08, 0.11],
      })
    }
    for (const side of [-1, 1]) {
      for (const offset of [-0.23, 0.23]) ribs.push(alongZ
        ? { position: [obstacle.x + offset * width, obstacle.height / 2, obstacle.z + side * (length / 2 + 0.04)], scale: [0.035, obstacle.height * 0.82, 0.055] }
        : { position: [obstacle.x + side * (length / 2 + 0.04), obstacle.height / 2, obstacle.z + offset * width], scale: [0.055, obstacle.height * 0.82, 0.035] })
    }
  }
  addInstances(group, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x4b504e, metalness: 0.62, roughness: 0.58 }), ribs)
}

function addFacadeDetails(group: THREE.Group, map: MapDefinition): void {
  const boxes: InstanceTransform[] = []
  const pipes: InstanceTransform[] = []
  const vents: InstanceTransform[] = []
  for (const building of map.buildings) {
    if (building.kind !== 'building') continue
    const height = getBuildingHeight(building)
    const frontZ = building.z + building.depth / 2
    const pipeX = building.x - building.width / 2 + 0.24
    pipes.push({ position: [pipeX, height / 2, frontZ + 0.13], scale: [1, height, 1] })
    for (const y of [1.1, height - 0.7]) boxes.push({ position: [pipeX, y, frontZ + 0.13], scale: [0.16, 0.06, 0.16] })
    const unitX = building.x + building.width * 0.25
    const unitY = Math.min(2.25, height - 0.7)
    boxes.push({ position: [unitX, unitY, frontZ + 0.24], scale: [0.86, 0.52, 0.38] })
    for (let index = 0; index < 6; index += 1) vents.push({ position: [unitX, unitY - 0.18 + index * 0.07, frontZ + 0.445], scale: [0.68, 0.025, 0.025] })
    boxes.push({ position: [building.x, 0.32, frontZ + 0.1], scale: [building.width * 0.72, 0.08, 0.12] })
  }
  const metal = new THREE.MeshStandardMaterial({ color: 0x454b4b, metalness: 0.68, roughness: 0.5 })
  const painted = new THREE.MeshStandardMaterial({ color: 0x898b82, metalness: 0.28, roughness: 0.72 })
  addInstances(group, new THREE.BoxGeometry(1, 1, 1), painted, boxes)
  addInstances(group, new THREE.BoxGeometry(1, 1, 1), metal, vents)
  addInstances(group, new THREE.CylinderGeometry(0.055, 0.055, 1, 8), metal, pipes)
}

function createGroundDecalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const context = canvas.getContext('2d')
  if (context) {
    let seed = 7187
    const random = () => {
      seed = seed * 16807 % 2147483647
      return (seed - 1) / 2147483646
    }
    const stain = context.createRadialGradient(128, 128, 8, 128, 128, 118)
    stain.addColorStop(0, 'rgba(13,15,14,0.42)')
    stain.addColorStop(0.6, 'rgba(20,22,20,0.18)')
    stain.addColorStop(1, 'rgba(20,22,20,0)')
    context.fillStyle = stain
    context.fillRect(0, 0, 256, 256)
    context.strokeStyle = 'rgba(8,10,10,0.68)'
    context.lineWidth = 2
    for (let crack = 0; crack < 7; crack += 1) {
      let x = 128
      let y = 128
      context.beginPath()
      context.moveTo(x, y)
      for (let segment = 0; segment < 6; segment += 1) {
        x += (random() - 0.5) * 50
        y += (random() - 0.5) * 50
        context.lineTo(x, y)
      }
      context.stroke()
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function addGroundWear(group: THREE.Group, map: MapDefinition): void {
  let seed = map.id.length * 7919 + 17
  const random = () => {
    seed = seed * 16807 % 2147483647
    return (seed - 1) / 2147483646
  }
  const openings = getMapUnderground(map).openings
  const position = (): [number, number] | null => {
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const x = (random() - 0.5) * map.arenaLimit * 1.9
      const z = (random() - 0.5) * map.arenaLimit * 1.9
      if (!openings.some((opening) => x > opening.minX - 1 && x < opening.maxX + 1 && z > opening.minZ - 1 && z < opening.maxZ + 1)) return [x, z]
    }
    return null
  }
  const decals: InstanceTransform[] = []
  const debris: InstanceTransform[] = []
  const litter: InstanceTransform[] = []
  for (let index = 0; index < Math.round(map.arenaLimit * 1.4); index += 1) {
    const point = position()
    if (!point) continue
    const [x, z] = point
    if (index % 3 === 0) decals.push({ position: [x, -0.038, z], scale: [1.8 + random() * 2.4, 1.8 + random() * 2.4, 1], rotation: [-Math.PI / 2, 0, random() * Math.PI] })
    const size = 0.025 + random() * 0.055
    debris.push({ position: [x, size * 0.4 - 0.035, z], scale: [size * 1.4, size * 0.65, size], rotation: [random(), random() * Math.PI, random()] })
    if (index % 5 === 0) litter.push({ position: [x + 0.15, -0.032, z - 0.1], scale: [0.16 + random() * 0.12, 0.2 + random() * 0.14, 1], rotation: [-Math.PI / 2, 0, random() * Math.PI] })
  }
  addInstances(group, new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: createGroundDecalTexture(), transparent: true, opacity: 0.72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }), decals, false)
  addInstances(group, new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x555650, roughness: 0.98 }), debris)
  addInstances(group, new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0x8c8878, roughness: 0.96, side: THREE.DoubleSide }), litter, false)
}

function createWallPosterTexture(title: string, subtitle: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 320
  const context = canvas.getContext('2d')
  if (context) {
    context.fillStyle = '#d2ceba'
    context.fillRect(0, 0, 512, 320)
    context.fillStyle = '#242824'
    context.fillRect(14, 14, 484, 292)
    context.fillStyle = accent
    context.fillRect(28, 28, 12, 264)
    context.font = 'bold 56px sans-serif'
    context.fillText(title, 62, 105)
    context.fillStyle = '#d2ceba'
    context.font = '28px sans-serif'
    context.fillText(subtitle, 62, 158)
    context.fillStyle = '#8f958b'
    context.font = '20px sans-serif'
    context.fillText('AUTORITÀ FERROVIARIA · PROTOCOLLO 06', 62, 245)
    for (let index = 0; index < 80; index += 1) {
      const x = (index * 83) % 512
      const y = (index * 47) % 320
      context.fillStyle = `rgba(15,18,15,${0.04 + (index % 5) * 0.02})`
      context.fillRect(x, y, 3 + index % 9, 2 + index % 4)
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function addStationSpawnFacade(group: THREE.Group): void {
  const frames: InstanceTransform[] = []
  for (const x of [-7.45, -1.55, 1.55, 7.45]) frames.push({ position: [x, 1.3, 2.29], scale: [0.16, 2.6, 0.2] })
  for (const x of [-4.5, 4.5]) {
    frames.push({ position: [x, 0.38, 2.28], scale: [5.75, 0.12, 0.04] })
    frames.push({ position: [x, 2.38, 2.28], scale: [5.75, 0.07, 0.04] })
  }
  addInstances(group, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x585d58, metalness: 0.48, roughness: 0.64 }), frames)
  const posters = [
    { x: -4.5, title: 'SETTORE 13', subtitle: 'BINARIO NORD · ACCESSO LIMITATO', accent: '#c8a641' },
    { x: 4.5, title: 'PERICOLO', subtitle: 'QUARANTENA BIOLOGICA ATTIVA', accent: '#b44e3e' },
  ]
  for (const poster of posters) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.25, 1.4), new THREE.MeshStandardMaterial({ map: createWallPosterTexture(poster.title, poster.subtitle, poster.accent), roughness: 0.88, metalness: 0 }))
    mesh.position.set(poster.x, 1.48, 2.265)
    group.add(mesh)
  }
  const lampMaterial = new THREE.MeshStandardMaterial({ color: 0xffd8a3, emissive: 0xffb55f, emissiveIntensity: 1.5, roughness: 0.4 })
  for (const x of [-1.25, 1.25]) {
    const lamp = new THREE.Mesh(new RoundedBoxGeometry(0.35, 0.12, 0.16, 1, 0.025), lampMaterial)
    lamp.position.set(x, 2.72, 2.3)
    group.add(lamp)
  }
}

export function addMapDetails(group: THREE.Group, map: MapDefinition): void {
  addStructuralFrames(group, map)
  addContainerDetails(group, map)
  addFacadeDetails(group, map)
  addGroundWear(group, map)
  addSign(group, map)
  if (map.id === 'station-13') {
    addStation(group, map)
    addStationSpawnFacade(group)
  }
  else if (map.id === 'depot-06') addDepot(group, map)
  else if (map.id === 'district-zero') addDistrict(group, map)
}
