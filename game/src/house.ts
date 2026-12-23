import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { gold, iron, red, type Wall } from './greybox'
import { glass, lantern, litByLamp } from './lantern'

// Where the lamp waits, how far the child goes without it, and where to stand
// to use it. The way straight ahead in the hall is kept for the red raincoat.
export const lampSpot = { x: 53.45, z: 16.7 }
export const darkFrom = 55.4
export const mirrorSpot = { x: 66.1, y: 1.18, z: glass.z, yaw: -Math.PI / 2, pitch: 0 }
export const lampMarkSpot = { x: 53.1, y: 1.18, z: 17.7, yaw: 0, pitch: 0 }
export const flickerTime = 2.4
const curtainTime = 1.4

// Seen only in the mirror: the light itself, with nobody holding it.
const mirrorOnly = 1

function disc() {
  const face = document.createElement('canvas')
  face.width = face.height = 64
  const ctx = face.getContext('2d')!
  const fade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  fade.addColorStop(0, '#fff')
  fade.addColorStop(0.25, '#ffe9bdcc')
  fade.addColorStop(1, '#ffd48a00')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, 64, 64)
  return new T.CanvasTexture(face)
}

// Old reflective paint. No words, since the mirror would turn them round.
function arrowFace() {
  const face = document.createElement('canvas')
  face.width = 384
  face.height = 256
  const ctx = face.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.beginPath()
  for (const [x, y] of [[20, 92], [210, 92], [210, 24], [366, 128], [210, 232], [210, 164], [20, 164]]) ctx.lineTo(x, y)
  ctx.fill()
  // Flaked with age, though never enough to lose the shape.
  ctx.globalCompositeOperation = 'destination-out'
  let seed = 23
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  for (let i = 0; i < 70; i++) {
    ctx.beginPath()
    ctx.arc(384 * random(), 256 * random(), 1 + 5 * random(), 0, 7)
    ctx.fill()
  }
  return new T.CanvasTexture(face)
}

function lampModel() {
  const lamp = new T.Group()
  const add = (shape: T.BufferGeometry, color: number, x: number, y: number, z: number) => {
    const part = new T.Mesh(shape, new T.MeshLambertMaterial({ color }))
    part.position.set(x, y, z)
    lamp.add(part)
    return part
  }
  add(new T.CylinderGeometry(0.075, 0.06, 0.26, 20), gold, 0, 0, 0).rotation.x = Math.PI / 2
  add(new T.CylinderGeometry(0.1, 0.075, 0.07, 24), iron, 0, 0, -0.16).rotation.x = -Math.PI / 2
  const lens = new T.Mesh(new T.CircleGeometry(0.088, 24), new T.MeshBasicMaterial({ color: 0xfff0c8 }))
  lens.position.z = -0.197
  lens.rotation.y = Math.PI
  lamp.add(lens)
  const crank = new T.Group()
  crank.position.set(0.085, 0, 0.03)
  lamp.add(crank)
  const arm = new T.Mesh(new T.BoxGeometry(0.02, 0.12, 0.025), new T.MeshLambertMaterial({ color: iron }))
  arm.position.y = 0.05
  const knob = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 0.07, 12), new T.MeshLambertMaterial({ color: red }))
  knob.rotation.z = Math.PI / 2
  knob.position.set(0.035, 0.105, 0)
  crank.add(arm, knob)
  return { lamp, crank, lens }
}

export type LampState = {
  // On the way in it waits on its crate.
  waiting: boolean
  held: boolean
  // 0 to 1, how far it has been cranked.
  charge: number
  pressed: boolean
  // The arrow has been seen, so everything stays as it was left.
  found: boolean
  // First light outside. The house is no longer a dark place.
  over: boolean
}

export class House {
  private still = matchMedia('(prefers-reduced-motion: reduce)')
  private waiting = lampModel().lamp
  private block: Wall = { x: darkFrom + 0.1, z: 18, width: 0.2, depth: 4 }
  private door: Wall = { x: 66, z: 16, width: 2.2, depth: 0.16 }
  private folds: T.Mesh[] = []
  private curtain = Infinity
  private mirror: Reflector
  private dull: T.Mesh
  private arrow: T.MeshBasicMaterial
  private glint: T.MeshBasicMaterial
  private glow: T.Sprite
  private flickering = Infinity
  private flickered = false
  private level = 0
  private arrowLevel = 0

  // The lamp in hand, drawn over the view like the ticket.
  private scene = new T.Scene()
  private camera = new T.PerspectiveCamera(35, 1, 0.1, 10)
  private inHand = lampModel()
  private hand = new T.Group()
  private raised = 0
  private turn = 0

  constructor(group: T.Group, private walls: Wall[]) {
    this.waiting.position.set(lampSpot.x, 0.72, lampSpot.z)
    this.waiting.rotation.set(0, Math.PI - 0.5, 0)
    group.add(this.waiting)

    const cloth = litByLamp(new T.MeshLambertMaterial({ color: 0x9c3330 }))
    for (let i = 0; i < 9; i++) {
      const fold = new T.Mesh(new T.BoxGeometry(0.27, 2.62, 0.05), cloth)
      this.folds.push(fold)
      group.add(fold)
    }
    this.pose(0)

    const pane = new T.PlaneGeometry(glass.width, glass.height)
    this.mirror = new Reflector(pane, { color: 0x737a78, multisample: 4 })
    this.dull = new T.Mesh(pane, litByLamp(new T.MeshLambertMaterial({ color: 0x3d4a4d })))
    for (const face of [this.mirror, this.dull]) {
      face.position.set(glass.x, glass.y, glass.z)
      face.rotation.y = -Math.PI / 2
      group.add(face)
    }
    this.mirror.visible = false

    // On the board behind anyone looking into the glass, pointing north to the
    // curtain. The mirror keeps that direction, so it reads true either way.
    this.arrow = new T.MeshBasicMaterial({ map: arrowFace(), transparent: true, depthWrite: false })
    const arrow = new T.Mesh(new T.PlaneGeometry(1.2, 0.8), this.arrow)
    arrow.position.set(62.38, 1.75, 19.3)
    arrow.rotation.y = Math.PI / 2
    group.add(arrow)

    const spot = disc()
    this.glint = new T.MeshBasicMaterial({ map: spot, transparent: true, depthWrite: false, blending: T.AdditiveBlending })
    const glint = new T.Mesh(new T.PlaneGeometry(0.42, 0.3), this.glint)
    glint.position.set(59.84, 2.47, 17.08)
    glint.rotation.y = -1
    group.add(glint)
    this.glow = new T.Sprite(new T.SpriteMaterial({ map: spot, depthWrite: false, blending: T.AdditiveBlending }))
    this.glow.layers.set(mirrorOnly)
    group.add(this.glow)

    const skin = new T.MeshLambertMaterial({ color: 0xd9a27e })
    const moon = new T.DirectionalLight(0xc3d2ee, 1.5)
    moon.position.set(1, 3, 3)
    this.scene.add(this.hand, moon, new T.HemisphereLight(0xb4c2dc, 0x525c74, 1.4))
    const sleeve = new T.Mesh(new T.CylinderGeometry(0.075, 0.12, 0.6, 20), new T.MeshLambertMaterial({ color: 0x3d5a72 }))
    sleeve.position.set(0.06, -0.3, 0.42)
    sleeve.rotation.x = 0.9
    const palm = new T.Mesh(new T.SphereGeometry(0.095, 20, 14), skin)
    palm.position.set(0.01, -0.075, 0.07)
    palm.scale.set(1, 0.7, 1.15)
    this.hand.add(this.inHand.lamp, sleeve, palm)
    for (let i = 0; i < 4; i++) {
      const finger = new T.Mesh(new T.CapsuleGeometry(0.02, 0.07, 6, 10), skin)
      finger.position.set(-0.075, -0.015, 0.042 * i)
      finger.rotation.z = -0.25
      this.hand.add(finger)
    }
  }

  // Too dark to go on without the lamp.
  dark = (locked: boolean) => this.wall(this.block, locked)
  // The curtain hangs shut until the way behind it is known.
  staff = (locked: boolean) => {
    this.wall(this.door, locked)
    if (this.curtain >= curtainTime) this.pose(Number(!locked))
  }
  private wall(wall: Wall, on: boolean) {
    const index = this.walls.indexOf(wall)
    if (on && index < 0) this.walls.push(wall)
    if (!on && index >= 0) this.walls.splice(index, 1)
  }

  private pose(open: number) {
    this.folds.forEach((fold, i) => {
      fold.position.set(65 + i * T.MathUtils.lerp(0.25, 0.02, open), 1.33, 16 + (i % 2 ? 0.045 : -0.045))
      fold.scale.x = T.MathUtils.lerp(1, 0.4, open)
    })
  }

  // Draws the curtain aside in view.
  part() {
    this.curtain = 0
    this.pose(0)
  }

  get flickerDue() { return !this.flickered }
  flicker() {
    this.flickered = true
    this.flickering = 0
  }

  finish() {
    this.curtain = this.flickering = Infinity
    this.flickered = false
    this.level = this.arrowLevel = this.raised = 0
  }

  // Two dips, the second longer and deeper. Slow and shallow with reduced motion.
  private get steady() {
    const t = this.flickering
    if (t >= flickerTime) return 1
    const { smoothstep } = T.MathUtils
    const calm = this.still.matches
    const edge = calm ? 0.35 : 0.07
    const dip = (from: number, to: number, depth: number) =>
      1 - (calm ? depth / 2 : depth) * smoothstep(t, from, from + edge) * (1 - smoothstep(t, to - edge, to))
    return calm ? dip(0.1, 1, 0.7) * dip(1.2, 2.3, 0.9) : dip(0.2, 0.45, 0.7) * dip(0.95, 1.6, 0.9)
  }

  // Returns whether the view changed.
  step(seconds: number, state: LampState, view: T.PerspectiveCamera) {
    const { held, charge, pressed, found, over, waiting } = state
    const { x, y, z } = view.position
    const near = x > 54.5 && z > 16 && z < 20
    const before = [this.level, this.arrowLevel, this.raised, lantern.gloom.value, lantern.lampLevel.value].join()
    this.waiting.visible = waiting
    this.mirror.visible = near
    this.dull.visible = !near

    const towards = (now: number, target: number, rate: number) =>
      now + T.MathUtils.clamp(target - now, -rate * seconds, rate * seconds)
    this.level = towards(this.level, !held ? 0 : found ? 1.5 : 0.9 + 1.7 * charge, 3)
    this.raised = towards(this.raised, Number(held), 2.5)
    lantern.gloom.value = towards(lantern.gloom.value, over ? 0.8 : held ? 0.3 : 0.07, 0.5)
    const flickering = this.flickering < flickerTime
    if (flickering) this.flickering += seconds
    const steady = this.steady
    lantern.lampLevel.value = this.level * steady

    const ahead = view.getWorldDirection(new T.Vector3())
    const right = new T.Vector3(-ahead.z, 0, ahead.x).normalize()
    lantern.lampAt.value.set(x, y - 0.25, z).addScaledVector(right, 0.2)
    lantern.lampTo.value.copy(ahead)
    this.glow.position.copy(lantern.lampAt.value)
    this.glow.visible = held
    this.glow.scale.setScalar(0.3 + 0.07 * this.level * steady)

    // The beam has to reach the board by way of the glass.
    const aimed = near && held ? T.MathUtils.smoothstep(ahead.x, 0.6, 0.9) : 0
    this.arrowLevel = towards(this.arrowLevel, Math.max(found ? 0.4 : 0.035, aimed * (found ? 1 : charge)), 2)
    this.arrow.color.setRGB(1, 0.8, 0.42).multiplyScalar(this.arrowLevel * 1.5)
    this.arrow.opacity = Math.min(1, 0.25 + 1.5 * this.arrowLevel)
    const reach = near ? T.MathUtils.clamp(1.3 - Math.hypot(x - 60, z - 17) / 8, 0, 1) : 0
    this.glint.opacity = reach * Math.min(1, lantern.lampLevel.value)

    const curtain = this.curtain < curtainTime
    if (curtain) {
      this.curtain += seconds
      this.pose(T.MathUtils.smoothstep(this.curtain, 0, curtainTime))
    }
    if (pressed) this.turn -= seconds * 11
    return flickering || curtain || pressed ||
      before !== [this.level, this.arrowLevel, this.raised, lantern.gloom.value, lantern.lampLevel.value].join()
  }

  // Half the screen is enough behind old glass.
  size(width: number, height: number) {
    const scale = Math.min(0.6, 720 / width)
    this.mirror.getRenderTarget().setSize(Math.round(width * scale), Math.round(height * scale))
  }

  // Lets the mirror alone see the light that hangs in it.
  watch(view: T.PerspectiveCamera) {
    (this.mirror as unknown as { getReflectionCamera(camera: T.Camera): T.Camera })
      .getReflectionCamera(view).layers.enable(mirrorOnly)
  }

  draw(renderer: T.WebGLRenderer, aspect: number) {
    if (!this.raised) return
    const up = T.MathUtils.smoothstep(this.raised, 0, 1)
    this.hand.position.set(0.34 * Math.min(1, aspect / 1.6), -0.86 + 0.42 * up, -1.7)
    this.hand.rotation.set(0.12, 0.16, 0)
    this.inHand.crank.rotation.x = this.turn
    ;(this.inHand.lens.material as T.MeshBasicMaterial).color.setScalar(0.35 + 0.4 * lantern.lampLevel.value)
    this.camera.aspect = aspect
    this.camera.updateProjectionMatrix()
    const { autoClear } = renderer
    renderer.autoClear = false
    renderer.clearDepth()
    renderer.render(this.scene, this.camera)
    renderer.autoClear = autoClear
  }
}
