import * as T from 'three'
import { iron } from './greybox'
import { Effort } from './handling'
import { litByLamp } from './lantern'
import { torn } from './pieces'
import { standing, type Ride } from './ride'

// The last piece is in a filing drawer that has rusted shut. It gives a little,
// jams, and comes open all at once. The mirror stands just to the right of it.
export const cabinet = { x: 23.45, z: 24.6, width: 0.56, height: 0.98, depth: 0.56 }
const front = cabinet.z - cabinet.depth / 2
const spot = { x: cabinet.x, z: 23.6 }
const reach = 0.36, slack = 0.05
// Shares of the work at which it jams and at which it lets go.
const jams = 0.15, gives = 0.82

export class Drawer implements Ride {
  readonly piece = 'office'
  readonly work = new Effort(3.2)
  readonly message = ''
  readonly box = new T.Group()
  private paper = torn('office')
  private time = 0

  constructor(scene: T.Object3D, private camera: T.Camera) {
    const cube = new T.BoxGeometry()
    const add = (color: number, at: [number, number, number], size: [number, number, number]) => {
      const mesh = new T.Mesh(cube, litByLamp(new T.MeshLambertMaterial({ color })))
      mesh.position.set(...at)
      mesh.scale.set(...size)
      mesh.name = 'office'
      this.box.add(mesh)
    }
    const steel = 0x6f7a74, inside = 0x3d4441
    add(steel, [0, 0, 0], [0.5, 0.27, 0.025])
    add(iron, [0, 0.03, -0.03], [0.16, 0.025, 0.035])
    add(inside, [0, -0.11, 0.25], [0.46, 0.02, 0.48])
    for (const side of [-1, 1]) add(inside, [side * 0.23, -0.02, 0.25], [0.015, 0.2, 0.48])
    // Propped up on old folders, face down.
    add(0x9a8a62, [0, -0.05, 0.21], [0.42, 0.1, 0.36])
    this.paper.position.set(0, 0.045, 0.19)
    this.paper.rotation.set(-Math.PI / 2 + 0.3, Math.PI, 0, 'YXZ')
    this.paper.scale.setScalar(0.72)
    this.box.add(this.paper)
    scene.add(this.box)
    this.show()
  }

  load(taken: boolean) {
    this.work.share = this.work.speed = 0
    this.work.pressed = false
    if (taken) this.work.finish()
    this.paper.visible = !taken
    this.show()
  }

  get share() { return this.work.share }
  get action() {
    if (!this.paper.visible || !standing(this.camera, spot.x, spot.z, Math.PI, 0.95)) return ''
    return this.work.done ? '拿碎片' : '按住拉開抽屜'
  }

  press() {
    const { action } = this
    if (action === '按住拉開抽屜') this.work.pressed = true
    if (action !== '拿碎片') return false
    this.paper.visible = false
    return true
  }
  release() { this.work.pressed = false }

  // `rattled` now and then while it is jammed.
  step(seconds: number) {
    if (this.work.pressed && !this.action) this.release()
    const before = this.share
    const moved = this.work.step(seconds)
    if (moved) {
      this.time += seconds
      this.show()
    }
    const jolt = (s: number) => Math.floor(s * 7)
    return { moved, rattled: this.share < gives && jolt(before) !== jolt(this.share), gave: before < gives && this.share >= gives }
  }

  private show() {
    const s = this.share, { smoothstep } = T.MathUtils
    const jammed = s > jams && s < gives
    const open = slack * smoothstep(s, 0, jams) + (reach - slack) * smoothstep(s, gives, 1)
      + (jammed && this.work.pressed ? 0.006 * Math.sin(this.time * 43) : 0)
    this.box.position.set(cabinet.x, 0.78, front - open)
  }
}
