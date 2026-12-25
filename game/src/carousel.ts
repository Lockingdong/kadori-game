import * as T from 'three'
import { gold, iron, type Mark, type Wall } from './greybox'
import { litByLamp } from './lantern'
import { torn } from './pieces'
import { heardFrom, standing, type Ride } from './ride'
import { half, Turntable } from './turntable'

// The piece lies under a weight on the far side of the deck. A railing keeps
// everyone out, so the deck has to be pushed half way round.
const centre = { x: 25, z: -18 }
// The one gap in the railing, towards the path. Angles run from south.
const gate = Math.atan2(-6, 13), gap = 0.17
const rail = 7.9
const at = (angle: number, r: number) => ({ x: centre.x + r * Math.sin(angle), z: centre.z + r * Math.cos(angle) })

export const lags = [0.5, 0.65, 0.8], distances = [1.5, 2.5, 4]

export class Carousel implements Ride {
  readonly piece = 'carousel'
  table = new Turntable()
  // How far behind the second pair of feet is, in steps and in metres.
  lag = lags[0]
  distance = distances[1]
  private group = new T.Group()
  // The finished deck and horses are hung in here by models.ts.
  readonly turning = new T.Group()
  private paper = torn('carousel')

  constructor(scene: T.Object3D, walls: Wall[], private rides: Mark[], private camera: T.Camera) {
    const cube = new T.BoxGeometry()
    const metal = litByLamp(new T.MeshLambertMaterial({ color: iron }), true)
    const brass = litByLamp(new T.MeshLambertMaterial({ color: gold }), true)
    const add = (to: T.Group, shape: T.BufferGeometry, material: T.Material) => {
      const mesh = new T.Mesh(shape, material)
      to.add(mesh)
      return mesh
    }
    for (const [y, thick] of [[1.05, 0.04], [0.55, 0.025]]) {
      const bar = new T.TorusGeometry(rail, thick, 6, 96, 2 * (Math.PI - gap))
      add(this.group, bar.rotateZ(Math.PI / 2 - gate + gap).rotateX(Math.PI / 2), metal)
        .position.set(centre.x, y, centre.z)
    }
    const spare = new T.Object3D()
    const many = (to: T.Group, material: T.Material, count: number, put: (i: number) => void) => {
      const mesh = new T.InstancedMesh(cube, material, count)
      for (let i = 0; i < count; i++) {
        put(i)
        spare.updateMatrix()
        mesh.setMatrixAt(i, spare.matrix)
      }
      to.add(mesh)
      return mesh
    }
    const posts = 40
    const post = (i: number, h: number) => {
      const { x, z } = at(gate + gap + i / posts * 2 * (Math.PI - gap), rail)
      spare.position.set(x, h / 2, z)
      spare.scale.set(0.06, h, 0.06)
    }
    many(this.group, metal, posts - 1, i => post(i + 1, 1.05))
    many(this.group, brass, 2, i => post(i * posts, 1.3))
    // Too close to the deck to get in between.
    const count = 100
    for (let i = 0; i <= count; i++)
      walls.push({ ...at(gate + gap + i / count * 2 * (Math.PI - gap), rail), radius: 0.3 })

    // Boards make the turning visible on a round deck. The model has its own.
    this.turning.position.set(centre.x, 0, centre.z)
    many(this.turning, metal, 12, i => {
      const a = (i + 0.5) * Math.PI / 6
      spare.position.set(4 * Math.sin(a), 0.545, 4 * Math.cos(a))
      spare.rotation.y = a
      spare.scale.set(0.05, 0.02, 6.2)
    }).name = 'carousel'
    const far = gate + half
    this.turning.add(this.paper)
    this.paper.position.set(6.7 * Math.sin(far), 0.6, 6.7 * Math.cos(far))
    this.paper.rotation.set(-Math.PI / 2 + 0.08, 0, far)
    // What holds it down.
    const weight = add(this.turning, cube, metal)
    weight.position.set(6.52 * Math.sin(far), 0.62, 6.47 * Math.cos(far))
    weight.rotation.y = far
    weight.scale.set(0.42, 0.07, 0.07)
    this.group.add(this.turning)
    scene.add(this.group)
  }

  // Half a push is not saved. After the piece is taken the deck lies still.
  load(taken: boolean) {
    this.table = new Turntable()
    if (taken) this.table.rest()
    this.paper.visible = !taken
    this.show()
  }

  private away(angle: number, r: number) {
    const { x, z } = at(angle, r), p = this.camera.position
    return Math.hypot(p.x - x, p.z - z)
  }
  private get atGate() {
    const { x, z } = at(gate, 7.9)
    return standing(this.camera, x, z, gate, 1.1)
  }
  get share() { return this.table.share }
  get action() {
    if (!this.atGate) return ''
    const { state } = this.table
    return state === 'pushing' ? '按住推轉台' : state === 'ready' ? '拿碎片' : ''
  }

  get message() {
    if (this.table.state === 'pushing' && this.away(gate + half + this.table.angle, 7.9) < 2.2 && !this.atGate)
      return '紙壓在轉台上，隔著欄杆搆不到。'
    return ''
  }

  // Returns whether the piece was taken.
  press() {
    if (this.action === '按住推轉台') this.table.pressed = true
    else if (this.action === '拿碎片' && this.table.take()) {
      this.paper.visible = false
      return true
    }
    return false
  }
  release() { this.table.pressed = false }

  step(seconds: number) {
    if (this.table.pressed && !this.atGate) this.release()
    if (!this.table.step(seconds)) return false
    this.show()
    return true
  }

  // The horses are drawn in one batch with everything else, so each is moved
  // from where it was built.
  show() {
    const { angle } = this.table
    this.turning.rotation.y = angle
    const move = new T.Matrix4().makeTranslation(centre.x, 0, centre.z)
      .multiply(new T.Matrix4().makeRotationY(angle))
      .multiply(new T.Matrix4().makeTranslation(-centre.x, 0, -centre.z))
    const now = new T.Matrix4()
    for (const { mesh, index, matrix, hidden } of this.rides) {
      if (hidden) continue
      mesh.setMatrixAt(index, now.multiplyMatrices(move, matrix))
      mesh.instanceMatrix.needsUpdate = true
    }
  }

  get heard() { return heardFrom(this.camera, centre.x, centre.z) }
}
