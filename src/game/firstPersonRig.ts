import * as THREE from 'three'
import { collapseStaticModel } from './environmentAssets'

export interface FirstPersonHands {
  triggerHand: THREE.Group
  supportHand: THREE.Group
}

const UP = new THREE.Vector3(0, 1, 0)

function segment(parent: THREE.Object3D, start: THREE.Vector3, end: THREE.Vector3, radius: number, material: THREE.Material): THREE.Mesh {
  const direction = end.clone().sub(start)
  const length = direction.length()
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, Math.max(0.001, length - radius * 2), 3, 8), material)
  mesh.position.copy(start).add(end).multiplyScalar(0.5)
  mesh.quaternion.setFromUnitVectors(UP, direction.normalize())
  mesh.frustumCulled = false
  parent.add(mesh)
  return mesh
}

function palm(parent: THREE.Object3D, material: THREE.Material, position: THREE.Vector3, scale: THREE.Vector3): void {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), material)
  mesh.position.copy(position)
  mesh.scale.copy(scale)
  mesh.frustumCulled = false
  parent.add(mesh)
}

function taperedSegment(parent: THREE.Object3D, start: THREE.Vector3, end: THREE.Vector3, startRadius: number, endRadius: number, material: THREE.Material): void {
  const direction = end.clone().sub(start)
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(endRadius, startRadius, direction.length(), 10, 1), material)
  mesh.position.copy(start).add(end).multiplyScalar(0.5)
  mesh.quaternion.setFromUnitVectors(UP, direction.normalize())
  mesh.frustumCulled = false
  parent.add(mesh)
}

function addSleeve(hand: THREE.Group, material: THREE.Material, support: boolean): void {
  const side = support ? -1 : 1
  const wrist = new THREE.Vector3(side * 0.045, -0.065, 0.035)
  const cuff = new THREE.Vector3(side * 0.075, -0.105, 0.075)
  const elbow = new THREE.Vector3(side * 0.22, -0.2, 0.08)
  const shoulder = new THREE.Vector3(side * 0.55, -0.55, 0.12)
  taperedSegment(hand, wrist, cuff, 0.035, 0.04, material)
  taperedSegment(hand, cuff, elbow, 0.044, 0.058, material)
  taperedSegment(hand, elbow, shoulder, 0.058, 0.073, material)
}

function createTriggerHand(glove: THREE.Material, sleeve: THREE.Material): THREE.Group {
  const hand = new THREE.Group()
  hand.name = 'TriggerHand'
  palm(hand, glove, new THREE.Vector3(0.025, 0, 0.012), new THREE.Vector3(0.038, 0.055, 0.029))
  for (let finger = 0; finger < 4; finger += 1) {
    const y = 0.034 - finger * 0.019
    const knuckle = new THREE.Vector3(0.008, y, -0.018)
    const middle = new THREE.Vector3(-0.031, y - 0.003, -0.027)
    const tip = new THREE.Vector3(-0.037, y - 0.008, 0.002)
    segment(hand, knuckle, middle, 0.0075, glove)
    segment(hand, middle, tip, 0.007, glove)
  }
  segment(hand, new THREE.Vector3(0.042, 0.032, 0.02), new THREE.Vector3(0.003, 0.012, 0.032), 0.009, glove)
  addSleeve(hand, sleeve, false)
  return hand
}

function createSupportHand(glove: THREE.Material, sleeve: THREE.Material): THREE.Group {
  const hand = new THREE.Group()
  hand.name = 'SupportHand'
  palm(hand, glove, new THREE.Vector3(-0.026, -0.038, 0), new THREE.Vector3(0.035, 0.026, 0.068))
  for (let finger = 0; finger < 4; finger += 1) {
    const z = (finger - 1.5) * 0.026
    const knuckle = new THREE.Vector3(-0.024, -0.025, z)
    const middle = new THREE.Vector3(0.026, -0.008, z)
    const tip = new THREE.Vector3(0.039, 0.026, z)
    segment(hand, knuckle, middle, 0.0075, glove)
    segment(hand, middle, tip, 0.007, glove)
  }
  segment(hand, new THREE.Vector3(-0.052, -0.025, 0.05), new THREE.Vector3(-0.022, 0.012, 0.025), 0.009, glove)
  addSleeve(hand, sleeve, true)
  return hand
}

function compactHand(source: THREE.Group, name: string): THREE.Group {
  const hand = collapseStaticModel(source)
  hand.name = name
  source.traverse((object) => {
    if (object instanceof THREE.Mesh) object.geometry.dispose()
  })
  return hand
}

export function createFirstPersonHands(gloveColor: number, pistol: boolean, supportZ: number): FirstPersonHands {
  const glove = new THREE.MeshStandardMaterial({ color: new THREE.Color(gloveColor).lerp(new THREE.Color(0x666d62), 0.24), roughness: 0.88, metalness: 0.02 })
  const sleeve = new THREE.MeshStandardMaterial({ color: 0x343a35, roughness: 0.96, metalness: 0 })
  const triggerHand = compactHand(createTriggerHand(glove, sleeve), 'TriggerHand')
  triggerHand.position.set(0.025, pistol ? -0.105 : -0.11, pistol ? 0.025 : -0.045)
  const supportHand = compactHand(createSupportHand(glove, sleeve), 'SupportHand')
  supportHand.position.set(pistol ? -0.04 : -0.025, pistol ? -0.13 : -0.065, pistol ? 0.015 : supportZ)
  if (pistol) {
    supportHand.rotation.set(-0.12, -0.3, -0.18)
    supportHand.scale.setScalar(0.9)
  }
  return { triggerHand, supportHand }
}
