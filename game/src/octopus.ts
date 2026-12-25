import * as T from 'three'
import { gold, iron, ivory } from './greybox'
import { Effort, Swing } from './handling'
import { litByLamp } from './lantern'
import { torn } from './pieces'
import { heardFrom, standing, type Ride } from './ride'

// One arm still holds its cabin up. The paper on it can be seen from afar, but
// not reached from below, and the cabin swings although all others hang still.
const centre = { x: 88, z: 2 }
export const loose = 5
const angle = (loose + 0.5) * Math.PI / 4
const at = (r: number) => ({ x: centre.x + r * Math.sin(angle), z: centre.z + r * Math.cos(angle) })
const spot = at(8.3), cabin = at(5.9)
export const hub = { y: 3.1, z: 1.5 }, hang = { y: 2.5, z: 5.9 }
const raised = 0.62
// Too far away to be seen or heard.
const unseen = 45

export const armShape = () => new T.TubeGeometry(new T.CatmullRomCurve3([
  [1.5, 3.1], [3, 4.1], [4.7, 3.7], [5.7, 2.5], [6.7, 2.35], [7.1, 3.1], [6.5, 3.6], [6.1, 3.2],
].map(([r, y]) => new T.Vector3(0, y, r))), 36, 0.17, 6)

export class Octopus implements Ride {
  readonly piece = 'octopus'
  readonly work = new Effort(2.4)
  swing = new Swing()
  // The finished arm and cabin are hung in here by models.ts.
  readonly arm = new T.Group()
  readonly cabin = new T.Group()
  private paper = torn('octopus')

  constructor(scene: T.Object3D, private camera: T.Camera) {
    const cube = new T.BoxGeometry()
    const make = (to: T.Group, shape: T.BufferGeometry, color: number, y: number, z: number, size: [number, number, number]) => {
      const mesh = new T.Mesh(shape, litByLamp(new T.MeshLambertMaterial({ color })))
      mesh.position.set(0, y, z)
      mesh.scale.set(...size)
      mesh.name = 'octopus'
      to.add(mesh)
    }
    const whole = new T.Group()
    whole.position.set(centre.x, 0, centre.z)
    whole.rotation.y = angle
    this.arm.position.set(0, hub.y, hub.z)
    make(this.arm, armShape(), ivory, -hub.y, -hub.z, [1, 1, 1])
    make(this.cabin, cube, iron, -0.7, 0, [0.12, 1.2, 0.12])
    make(this.cabin, new T.SphereGeometry(1, 20, 12), gold, -1.45, 0, [1.05, 0.62, 1.05])
    // This one has turned its back to the middle, so the seat faces out.
    make(this.cabin, cube, gold, -0.9, -0.6, [1.35, 0.75, 0.2])
    make(this.cabin, cube, iron, -0.8, 0.64, [1.1, 0.05, 0.05])
    this.paper.position.set(0, -0.82, 0.72)
    this.paper.rotation.x = -0.5
    this.cabin.add(this.paper)
    whole.add(this.arm, this.cabin)
    scene.add(whole)
    this.show()
  }

  load(taken: boolean) {
    this.work.share = this.work.speed = 0
    this.work.pressed = false
    this.swing = new Swing()
    if (taken) {
      this.work.finish()
      this.swing.rest()
    }
    this.paper.visible = !taken
    this.show()
  }

  get share() { return this.work.share }
  get action() {
    if (!this.paper.visible || !standing(this.camera, spot.x, spot.z, angle, 1.2)) return ''
    return this.work.done ? '拿碎片' : '按住拉低座艙'
  }
  readonly message = ''

  press() {
    const { action } = this
    if (action === '按住拉低座艙') {
      this.swing.touch()
      this.work.pressed = true
    }
    if (action !== '拿碎片') return false
    this.paper.visible = false
    return true
  }
  release() { this.work.pressed = false }

  // `creaked` when it turns back at one end of its swing.
  step(seconds: number) {
    if (this.work.pressed && !this.action) this.release()
    if (this.heard.away > unseen) return { moved: false, creaked: false }
    const before = this.swing.angle
    const creaked = !!this.swing.step(seconds)
    const moved = this.work.step(seconds) || this.swing.angle !== before
    if (moved) this.show()
    return { moved, creaked }
  }

  private show() {
    const s = this.share, lift = raised * (1 - s * s * (3 - 2 * s))
    this.arm.rotation.x = -Math.asin(lift / (hang.z - hub.z))
    this.cabin.position.set(0, hang.y + lift, hang.z)
    this.cabin.rotation.z = this.swing.angle
  }

  get heard() { return heardFrom(this.camera, cabin.x, cabin.z) }
}
