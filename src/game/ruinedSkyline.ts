/**
 * Orizzonte da città in rovina (tappa 4): palazzi con i tetti crollati, quasi tutte le finestre
 * spente, sotto un cielo coperto senza stelle. Una sola mesh unita (una draw call), non illuminata:
 * a 50–110 m dentro la nebbia conta solo la sagoma contro il cielo.
 */
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { MapDefinition } from './maps'

/** Attributo per vertice: -1 muro, 0 finestra spenta, 1 finestra accesa. */
export const SKYLINE_LIT_ATTRIBUTE = 'aLit'

const BUILDINGS = 64
const LIT_SHARE = 0.05
const WALL = new THREE.Color(0x0d0f12)
const DARK_WINDOW = new THREE.Color(0x050506)
const LIT_WINDOW = new THREE.Color(0x8a5a2a)

function seeded(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = state
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

function paint(geometry: THREE.BufferGeometry, color: THREE.Color, lit: number): THREE.BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry
  if (flat !== geometry) geometry.dispose()
  flat.deleteAttribute('uv')
  flat.deleteAttribute('normal')
  const count = flat.getAttribute('position').count
  const colors = new Float32Array(count * 3)
  for (let index = 0; index < count; index += 1) color.toArray(colors, index * 3)
  flat.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  flat.setAttribute(SKYLINE_LIT_ATTRIBUTE, new THREE.BufferAttribute(new Float32Array(count).fill(lit), 1))
  return flat
}

/** Blocco con la faccia superiore inclinata (solaio crollato da un lato). */
function brokenBlock(width: number, height: number, depth: number, drop: number, random: () => number): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(width, height, depth)
  geometry.translate(0, height / 2, 0)
  const position = geometry.getAttribute('position') as THREE.BufferAttribute
  const corner = Math.floor(random() * 4)
  for (let index = 0; index < position.count; index += 1) {
    if (position.getY(index) < height - 0.01) continue
    const sx = position.getX(index) > 0 ? 1 : 0
    const sz = position.getZ(index) > 0 ? 1 : 0
    const which = sx + sz * 2
    if (which === corner) position.setY(index, height - drop)
    else if (which === (corner ^ 1) || which === (corner ^ 2)) position.setY(index, height - drop * 0.4)
  }
  return geometry
}

function building(random: () => number, distance: number, angle: number): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = []
  const width = 8 + random() * 14
  const depth = 6 + random() * 8
  const height = 10 + random() * 34
  const placement = new THREE.Matrix4()
    .makeTranslation(Math.cos(angle) * distance, -1, Math.sin(angle) * distance)
    .multiply(new THREE.Matrix4().makeRotationY(-angle + Math.PI / 2))
  // Corpo principale con il tetto crollato, più due o tre monconi di piani più in alto o più in basso.
  parts.push(paint(brokenBlock(width, height, depth, 2 + random() * 6, random), WALL, -1).applyMatrix4(placement))
  const stubs = 1 + Math.floor(random() * 3)
  for (let stub = 0; stub < stubs; stub += 1) {
    const stubWidth = width * (0.15 + random() * 0.3)
    const stubHeight = 2 + random() * 9
    const block = brokenBlock(stubWidth, stubHeight, depth * (0.4 + random() * 0.5), 1 + random() * stubHeight * 0.6, random)
    block.translate((random() - 0.5) * (width - stubWidth), height - 3, (random() - 0.5) * depth * 0.4)
    parts.push(paint(block, WALL, -1).applyMatrix4(placement))
  }
  // Finestre sulla facciata che guarda l'arena (+z locale dopo la rotazione).
  const floors = Math.floor((height - 4) / 3.2)
  const columns = Math.max(2, Math.floor(width / 2.6))
  for (let floor = 0; floor < floors; floor += 1) {
    for (let column = 0; column < columns; column += 1) {
      if (random() < 0.35) continue
      const lit = random() < LIT_SHARE ? 1 : 0
      const window = new THREE.PlaneGeometry(1.1, 1.4)
      window.rotateY(Math.PI)
      window.translate(-width / 2 + (column + 0.5) * (width / columns), 2.4 + floor * 3.2, -depth / 2 - 0.05)
      parts.push(paint(window, lit ? LIT_WINDOW : DARK_WINDOW, lit).applyMatrix4(placement))
    }
  }
  return parts
}

/** Due catene di monti concentriche: quella lontana più alta e più chiara per la foschia. */
function mountainRange(random: () => number, distance: number, height: number, color: THREE.Color): THREE.BufferGeometry {
  const segments = 96
  const phases = [random() * 6, random() * 6, random() * 6]
  const positions: number[] = []
  const top = (index: number) => {
    const angle = ((index % segments) / segments) * Math.PI * 2
    const wave = Math.sin(angle * 5 + phases[0]!) * 0.22 + Math.sin(angle * 11 + phases[1]!) * 0.14 + Math.sin(angle * 23 + phases[2]!) * 0.07
    return height * (0.75 + wave)
  }
  const point = (index: number, y: number) => {
    const angle = ((index % segments) / segments) * Math.PI * 2
    return [Math.cos(angle) * distance, y, Math.sin(angle) * distance]
  }
  for (let index = 0; index < segments; index += 1) {
    const a = point(index, -2)
    const b = point(index + 1, -2)
    const c = point(index + 1, top(index + 1))
    const d = point(index, top(index))
    positions.push(...a, ...b, ...c, ...a, ...c, ...d)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  return paint(geometry, color, -1)
}

export function createRuinedSkyline(map: MapDefinition): THREE.Mesh {
  const random = seeded(map.arenaLimit * 31 + map.id.length * 7 + map.id.charCodeAt(0))
  const parts: THREE.BufferGeometry[] = []
  if (map.horizon === 'mountains') {
    parts.push(mountainRange(random, map.arenaLimit + 110, 62, new THREE.Color(0x161b22)))
    parts.push(mountainRange(random, map.arenaLimit + 66, 34, WALL))
  } else for (let index = 0; index < BUILDINGS; index += 1) {
    const angle = (index / BUILDINGS) * Math.PI * 2 + random() * 0.04
    parts.push(...building(random, map.arenaLimit + 58 + random() * 55, angle))
  }
  const merged = mergeGeometries(parts, false)!
  for (const part of parts) part.dispose()
  const mesh = new THREE.Mesh(merged, new THREE.MeshBasicMaterial({ vertexColors: true, fog: true, side: map.horizon === 'mountains' ? THREE.DoubleSide : THREE.FrontSide }))
  mesh.name = 'ruined-skyline'
  mesh.matrixAutoUpdate = false
  return mesh
}

/** Cielo notturno coperto: nuvole basse a strati, alone della luna dietro le nuvole, niente stelle. */
export function createOvercastSky(colors: { top: number; horizon: number; glow: number }): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color(colors.top) },
      horizon: { value: new THREE.Color(colors.horizon) },
      glow: { value: new THREE.Color(colors.glow) },
      moon: { value: new THREE.Vector3(-0.45, 0.42, -0.78).normalize() },
    },
    vertexShader: 'varying vec3 vDirection; void main() { vDirection = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 top; uniform vec3 horizon; uniform vec3 glow; uniform vec3 moon; varying vec3 vDirection;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float clouds(vec2 p) { return noise(p) * 0.5 + noise(p * 2.1) * 0.27 + noise(p * 4.3) * 0.15 + noise(p * 8.7) * 0.08; }
      void main() {
        vec3 direction = normalize(vDirection);
        float h = clamp(direction.y, -0.2, 1.0);
        vec3 color = mix(horizon, top, smoothstep(0.0, 0.5, h));
        // Nuvole proiettate su un piano alto: più fitte e scure verso l'orizzonte.
        vec2 plane = direction.xz / max(direction.y + 0.12, 0.05);
        float cover = smoothstep(0.35, 0.75, clouds(plane * 1.3));
        float moonGlow = pow(max(dot(direction, moon), 0.0), 18.0);
        color = mix(color, color * 0.55, cover);
        color += glow * (moonGlow * (1.0 - cover * 0.7) * 0.5 + exp(-abs(h) * 8.0) * 0.18);
        gl_FragColor = vec4(color, 1.0);
      }`,
  })
  const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 16), material)
  sky.renderOrder = -1
  return sky
}
