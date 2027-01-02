import * as T from 'three'
import { chance, puddle } from './aged'
import { Effort, Fall } from './handling'
import { litByLamp } from './lantern'
import { torn } from './pieces'
import { standing, type Ride } from './ride'

// The judge behind the wire, bent over an open book with nothing written in it,
// holds a piece out through a gap. His body comes from warders.py. The paper is
// drawn out slowly, and only then does the hand let go and drop, and the book in
// the other hand falls shut.
const shoulder = { x: 60.39, y: 1.6, z: 16.64 }
const upper = 0.3, lower = 0.27
const spot = { x: 60.3, z: 17.6 }
// Radians at the shoulder, the elbow and the fingers.
const holding = [-0.21, -0.96, -1.4], hanging = [0.02, -0.1, -0.3]
const from = new T.Vector3(60.4, 1.31, 16.985), to = new T.Vector3(60.36, 1.36, 17.24)
// Where its two halves meet, leaning towards the wire, and how far each of them
// stands up while it is open.
const book = { x: 59.9, y: 1.09, z: 16.825, lean: 0.52 }, ajar = 0.07
// The moment before it lets go, once the park goes on.
const pause = 0.5

// Red columns for names, gone brown, and not one name in them.
function blank() {
  const face = document.createElement('canvas'), W = face.width = 256, H = face.height = 360
  const ctx = face.getContext('2d')!, random = chance(311)
  ctx.fillStyle = '#b7a982'
  ctx.fillRect(0, 0, W, H)
  for (let i = 0; i < 40; i++) {
    const x = W * random(), y = H * random(), r = 20 + 70 * random(), spot = ctx.createRadialGradient(x, y, 0, x, y, r)
    spot.addColorStop(0, `rgba(${random() < 0.5 ? '108,84,50' : '206,194,158'},.2)`)
    spot.addColorStop(1, 'rgba(108,84,50,0)')
    ctx.fillStyle = spot
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  ctx.strokeStyle = 'rgba(128,54,42,.62)'
  ctx.lineWidth = 4
  ctx.strokeRect(18, 26, W - 36, H - 52)
  ctx.lineWidth = 1.6
  ctx.beginPath()
  for (let i = 1; i < 8; i++) {
    const x = 18 + (W - 36) * i / 8
    ctx.moveTo(x, 26)
    ctx.lineTo(x, H - 26)
  }
  ctx.moveTo(18, 74)
  ctx.lineTo(W - 18, 74)
  ctx.stroke()
  for (let i = 0; i < 4; i++) puddle(ctx, W * random(), H * random(), 30 + 50 * random(), random, 1.6)
  const map = new T.CanvasTexture(face)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

export class Judge implements Ride {
  readonly piece = 'house'
  readonly work = new Effort(2.6)
  readonly message = ''
  private fall = new Fall()
  private arm = new T.Group()
  private elbow = new T.Group()
  private fingers = new T.Group()
  private paper = torn('house')
  private leaf = new T.Group()
  private wait = 0

  // Each arm in three, from the shoulder down, for models.ts to dress.
  readonly limbs: T.Group[][] = []

  constructor(scene: T.Object3D, private camera: T.Camera) {
    const skin = litByLamp(new T.MeshLambertMaterial({ color: 0xb0a78f }))
    const sleeve = litByLamp(new T.MeshLambertMaterial({ color: 0x858075 }))
    const limb = (to: T.Group, material: T.Material, r: number, length: number, x = 0, z = 0) => {
      const mesh = new T.Mesh(new T.CapsuleGeometry(r, length - r, 4, 12), material)
      mesh.name = 'warders'
      mesh.position.set(x, -length / 2, z)
      to.add(mesh)
      return mesh
    }
    const build = (arm: T.Group, elbow: T.Group, fingers: T.Group) => {
      limb(arm, sleeve, 0.058, upper)
      elbow.position.y = -upper
      limb(elbow, skin, 0.036, lower)
      const palm = limb(elbow, skin, 0.04, 0.1)
      palm.position.y = -lower
      palm.scale.z = 0.55
      fingers.position.y = -lower - 0.045
      for (let i = 0; i < 4; i++) limb(fingers, skin, 0.0095, 0.08, -0.03 + i * 0.02)
      limb(elbow, skin, 0.011, 0.07, -0.045, 0.02).position.y = -lower + 0.01
      elbow.add(fingers)
      arm.add(elbow)
      scene.add(arm)
      this.limbs.push([arm, elbow, fingers])
    }
    const other = new T.Group(), bent = new T.Group(), open = new T.Group()
    build(this.arm, this.elbow, this.fingers)
    build(other, bent, open)
    this.arm.position.set(shoulder.x, shoulder.y, shoulder.z)
    other.position.set(2 * 60 - shoulder.x, shoulder.y, shoulder.z)
    // The left hand under the book: aimed at it, with what the elbow bends taken back.
    const reach = new T.Vector3(book.x - 0.085, book.y - 0.06, book.z - 0.02).sub(other.position), far = reach.length()
    const hand = lower + 0.05, bend = Math.PI - Math.acos(T.MathUtils.clamp((upper ** 2 + hand ** 2 - far ** 2) / (2 * upper * hand), -1, 1))
    other.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), reach.normalize())
      .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.atan2(hand * Math.sin(bend), upper + hand * Math.cos(bend))))
    bent.rotation.x = -bend
    open.rotation.x = -0.35
    scene.add(this.paper, this.ledger())
    this.show()
  }

  // Two halves of a ledger, each a cover with its pages. The one on the left
  // stays in the hand.
  private ledger() {
    const all = new T.Group(), wide = 0.168, deep = 0.235, thick = 0.02
    const page = litByLamp(new T.MeshLambertMaterial({ map: blank() })), cover = litByLamp(new T.MeshLambertMaterial({ color: 0x2b3a42 }), true)
    const edge = litByLamp(new T.MeshLambertMaterial({ color: 0x8f8263 }))
    for (const side of [-1, 1]) {
      const half = side > 0 ? this.leaf : new T.Group()
      const block = new T.Mesh(new T.BoxGeometry(wide, thick, deep), [edge, edge, page, edge, edge, edge])
      block.position.set(side * wide / 2, -thick / 2, 0)
      const board = new T.Mesh(new T.BoxGeometry(wide + 0.007, 0.004, deep + 0.012), cover)
      board.position.set(side * (wide + 0.007) / 2, -thick - 0.002, 0)
      half.add(block, board)
      half.rotation.z = side * ajar
      all.add(half)
    }
    all.position.set(book.x, book.y, book.z)
    all.rotation.x = book.lean
    return all
  }

  load(taken: boolean) {
    this.work.share = this.work.speed = 0
    this.work.pressed = false
    this.fall = new Fall()
    this.wait = 0
    if (taken) {
      this.work.finish()
      this.fall.rest()
    }
    this.paper.visible = !taken
    this.show()
  }

  get share() { return this.work.share }
  get action() {
    if (!this.paper.visible || !standing(this.camera, spot.x, spot.z, 0, 1.1)) return ''
    return this.work.done ? '拿碎片' : '按住抽出碎片'
  }

  press() {
    const { action } = this
    if (action === '按住抽出碎片') this.work.pressed = true
    if (action !== '拿碎片') return false
    this.paper.visible = false
    this.wait = pause
    return true
  }
  release() { this.work.pressed = false }

  // `out` when the paper has just come free, `knocked` when the arm first
  // swings back against the body.
  step(seconds: number) {
    if (this.work.pressed && !this.action) this.release()
    const before = this.work.done
    let moved = this.work.step(seconds), knocked = false
    if (this.wait > 0) this.wait -= seconds
    else if (!this.paper.visible && !this.fall.resting) {
      knocked = this.fall.step(seconds)
      moved = true
    }
    if (moved) this.show()
    return { moved, out: !before && this.work.done, knocked }
  }

  private show() {
    const s = this.share, { lift, grip } = this.fall
    // It gives a little as the paper is drawn out.
    const tug = 0.09 * Math.sin(Math.min(1, s * 1.15) * Math.PI)
    const at = (i: number, k: number) => hanging[i] + (holding[i] - hanging[i]) * k
    this.arm.rotation.x = at(0, lift) - tug
    this.elbow.rotation.x = at(1, Math.max(0, lift)) + tug
    this.fingers.rotation.x = at(2, grip)
    this.paper.position.lerpVectors(from, to, s)
    this.paper.rotation.set(-0.08 - 0.12 * s, 0, 0.05 + 0.08 * s)
    // Goes over with the falling arm and lies still once it is down.
    this.leaf.rotation.z = ajar + (Math.PI - 2 * ajar) * T.MathUtils.smoothstep(1 - lift, 0.1, 1)
  }
}
