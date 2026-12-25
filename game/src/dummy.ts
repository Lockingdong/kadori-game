import * as T from 'three'
import { Effort, Fall } from './handling'
import { litByLamp } from './lantern'
import { torn } from './pieces'
import { standing, type Ride } from './ride'

// The dummy behind the wire holds a piece out through a gap in it. The body is
// built in route.ts. The paper is drawn out slowly, and only then does the hand
// let go and drop.
const shoulder = { x: 60.39, y: 1.6, z: 16.64 }
const upper = 0.3, lower = 0.27
const spot = { x: 60.3, z: 17.6 }
// Radians at the shoulder, the elbow and the fingers.
const holding = [-0.21, -0.96, -1.4], hanging = [0.02, -0.1, -0.3]
const from = new T.Vector3(60.4, 1.31, 16.985), to = new T.Vector3(60.36, 1.36, 17.24)
// The moment before it lets go, once the park goes on.
const pause = 0.5

export class Dummy implements Ride {
  readonly piece = 'house'
  readonly work = new Effort(2.6)
  readonly message = ''
  private fall = new Fall()
  private arm = new T.Group()
  private elbow = new T.Group()
  private fingers = new T.Group()
  private paper = torn('house')
  private wait = 0

  // Each arm in three, from the shoulder down, for models.ts to dress.
  readonly limbs: T.Group[][] = []

  constructor(scene: T.Object3D, private camera: T.Camera) {
    const skin = litByLamp(new T.MeshLambertMaterial({ color: 0xb0a78f }))
    const sleeve = litByLamp(new T.MeshLambertMaterial({ color: 0x858075 }))
    const limb = (to: T.Group, material: T.Material, r: number, length: number, x = 0, z = 0) => {
      const mesh = new T.Mesh(new T.CapsuleGeometry(r, length - r, 4, 12), material)
      mesh.name = 'house'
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
    ;[other.rotation.x, bent.rotation.x, open.rotation.x] = hanging
    scene.add(this.paper)
    this.show()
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
  }
}
