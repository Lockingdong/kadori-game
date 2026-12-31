import * as T from 'three'
import { Ball } from './ball'
import { gold, iron, teal } from './greybox'
import { Effort } from './handling'
import { litByLamp } from './lantern'
import { torn } from './pieces'
import { heardFrom, standing, type Ride } from './ride'

// The piece lies under the cup nearest the path. The cup is round, so it is
// rolled aside along the deck. What looks like a head
// in that cup is in ball.ts.
const centre = { x: 52, z: -19 }, ring = 5.5
const aside = 0.42, roll = 1.9, held = -0.75
const spot = { x: 52, z: -11.6 }

export class Cups implements Ride {
  readonly piece = 'cups'
  readonly work = new Effort(3)
  // The finished cup is hung in here by models.ts.
  readonly cup = new T.Group()
  readonly ball = new Ball()
  // How hard the ball has just come down, if it has.
  landed = 0
  private paper = torn('cups')

  constructor(scene: T.Object3D, private camera: T.Camera) {
    const drum = new T.CylinderGeometry(1, 1, 1, 32), cube = new T.BoxGeometry()
    const add = (shape: T.BufferGeometry, color: number, at: [number, number, number], size: [number, number, number]) => {
      const mesh = new T.Mesh(shape, litByLamp(new T.MeshLambertMaterial({ color })))
      mesh.position.set(...at)
      mesh.scale.set(...size)
      mesh.name = 'cups'
      this.cup.add(mesh)
    }
    add(drum, teal, [0, 1, 0], [1.04, 1, 1.04])
    add(drum, gold, [0, 1.53, 0], [1.1, 0.12, 1.1])
    add(drum, iron, [0, 1.6, 0], [0.86, 0.05, 0.86])
    add(cube, gold, [0, 1.05, 1.14], [0.1, 0.4, 0.26])
    this.cup.add(this.ball.group)
    // One end shows from the path.
    this.paper.position.set(52, 0.57, -12.62)
    this.paper.rotation.set(-Math.PI / 2, 0, 0)
    scene.add(this.cup, this.paper)
    this.show()
  }

  load(taken: boolean) {
    this.work.share = this.work.speed = 0
    this.work.pressed = false
    if (taken) this.work.finish()
    this.paper.visible = !taken
    this.ball.set(taken)
    this.show()
  }

  get share() { return this.work.share }
  get action() {
    if (!this.paper.visible || !standing(this.camera, spot.x, spot.z, 0, 1.2)) return ''
    // Taking it would stop the ball in the air.
    if (this.ball.falling) return ''
    return this.work.done ? '拿碎片' : '按住轉開杯子'
  }
  readonly message = ''

  press() {
    const { action } = this
    if (action === '按住轉開杯子') this.work.pressed = true
    if (action !== '拿碎片') return false
    this.paper.visible = false
    return true
  }
  release() { this.work.pressed = false }

  step(seconds: number) {
    if (this.work.pressed && !this.action) this.release()
    const { moved, hard } = this.ball.step(seconds)
    this.landed = hard
    if (!this.work.step(seconds)) return moved
    this.show()
    if (this.work.done) this.ball.drop()
    return true
  }

  private show() {
    const angle = aside * this.share
    this.cup.position.set(centre.x + ring * Math.sin(angle), 0, centre.z + ring * Math.cos(angle))
    this.cup.rotation.y = held + roll * this.share
  }

  get heard() { return heardFrom(this.camera, this.cup.position.x, this.cup.position.z) }
}
