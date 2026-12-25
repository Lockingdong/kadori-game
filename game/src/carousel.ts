import * as T from 'three'
import { gold, iron, type Mark, type Wall } from './greybox'
import { litByLamp } from './lantern'
import { torn } from './pieces'
import { wordsOn } from './progress'
import { Steps } from './steps'
import { half, Turntable } from './turntable'

// K01 trial, only started from the test menu. Nothing of it exists in the
// park until then, and it never touches progress.
const centre = { x: 25, z: -18 }
// The one gap in the railing, towards the path. Angles run from south.
const gate = Math.atan2(-6, 13), gap = 0.17
const rail = 7.9
const at = (angle: number, r: number) => ({ x: centre.x + r * Math.sin(angle), z: centre.z + r * Math.cos(angle) })
export const trialSpot = { ...at(gate, 13), yaw: gate, pitch: 0 }

export const lags = [0.5, 0.65, 0.8], distances = [1.5, 2.5, 4]

export class Carousel {
  active = false
  table = new Turntable()
  readonly steps = new Steps()
  // How far behind the second pair of feet is, in steps and in metres.
  lag = lags[0]
  distance = distances[1]
  private group = new T.Group()
  private turning = new T.Group()
  private piece: T.Mesh
  private fence: Wall[] = []

  constructor(scene: T.Object3D, private walls: Wall[], private rides: Mark[], private camera: T.Camera) {
    const cube = new T.BoxGeometry()
    const metal = litByLamp(new T.MeshLambertMaterial({ color: iron }))
    const brass = litByLamp(new T.MeshLambertMaterial({ color: gold }))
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
    const posts = 40
    for (let i = 0; i <= posts; i++) {
      const { x, z } = at(gate + gap + i / posts * 2 * (Math.PI - gap), rail)
      const post = add(this.group, cube, i % posts ? metal : brass)
      const h = i % posts ? 1.05 : 1.3
      post.position.set(x, h / 2, z)
      post.scale.set(0.06, h, 0.06)
    }
    // Too close to the deck to get in between.
    const count = 100
    for (let i = 0; i <= count; i++)
      this.fence.push({ ...at(gate + gap + i / count * 2 * (Math.PI - gap), rail), radius: 0.3 })

    // Boards make the turning visible on a round deck.
    this.turning.position.set(centre.x, 0, centre.z)
    for (let i = 0; i < 12; i++) {
      const a = (i + 0.5) * Math.PI / 6
      const board = add(this.turning, cube, metal)
      board.position.set(4 * Math.sin(a), 0.545, 4 * Math.cos(a))
      board.rotation.y = a
      board.scale.set(0.05, 0.02, 6.2)
    }
    const far = gate + half
    this.piece = torn(wordsOn('carousel'))
    this.turning.add(this.piece)
    this.piece.position.set(6.7 * Math.sin(far), 0.57, 6.7 * Math.cos(far))
    this.piece.rotation.set(-Math.PI / 2 + 0.08, 0, far)
    // What holds it down.
    const weight = add(this.turning, cube, metal)
    weight.position.set(6.52 * Math.sin(far), 0.59, 6.52 * Math.cos(far))
    weight.rotation.y = far
    weight.scale.set(0.42, 0.07, 0.07)
    this.group.add(this.turning)
    this.group.visible = false
    scene.add(this.group)
  }

  start() {
    this.stop()
    this.active = this.group.visible = this.piece.visible = true
    this.walls.push(...this.fence)
  }

  stop() {
    if (this.active) this.walls.splice(0, this.walls.length, ...this.walls.filter(wall => !this.fence.includes(wall)))
    this.active = this.group.visible = false
    this.table = new Turntable()
    this.steps.reset()
    this.show()
  }

  private away(angle: number, r: number) {
    const { x, z } = at(angle, r), p = this.camera.position
    return Math.hypot(p.x - x, p.z - z)
  }
  private get atGate() {
    // Looking at the deck, not away from it.
    const yaw = this.camera.rotation.y - gate
    return this.away(gate, 7.9) < 1.1 && Math.cos(yaw) > 0.4
  }
  // The steps behind only begin once the carousel is still again.
  get followed() { return this.table.state === 'still' }

  get action(): '按住推轉台' | '拿碎片' | '' {
    if (!this.atGate) return ''
    const { state } = this.table
    return state === 'pushing' ? '按住推轉台' : state === 'ready' ? '拿碎片' : ''
  }

  get message() {
    if (this.table.state === 'pushing' && this.away(gate + half + this.table.angle, 7.9) < 2.2 && !this.atGate)
      return '紙壓在轉台上，隔著欄杆搆不到。'
    return ''
  }

  get goal() {
    if (this.table.state === 'pushing') return { title: '轉台另一側壓著一張紙。', detail: '從欄杆的缺口，按住推轉台。' }
    if (this.table.state === 'ready') return { title: '紙轉過來了。', detail: '伸手拿起來。' }
    return this.followed ? { title: '在園裡走走。', detail: '走一段，停一下，再走。' } : { title: '', detail: '' }
  }

  // Returns whether the piece was taken.
  press() {
    if (this.action === '按住推轉台') this.table.pressed = true
    else if (this.action === '拿碎片' && this.table.take()) {
      this.piece.visible = false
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
  private show() {
    const { angle } = this.table
    this.turning.rotation.y = angle
    const move = new T.Matrix4().makeTranslation(centre.x, 0, centre.z)
      .multiply(new T.Matrix4().makeRotationY(angle))
      .multiply(new T.Matrix4().makeTranslation(-centre.x, 0, -centre.z))
    const now = new T.Matrix4()
    for (const { mesh, index, matrix } of this.rides) {
      mesh.setMatrixAt(index, now.multiplyMatrices(move, matrix))
      mesh.instanceMatrix.needsUpdate = true
    }
  }

  // Where the carousel is from the listener: right, ahead and how far.
  get heard() {
    const p = this.camera.position, yaw = this.camera.rotation.y
    const dx = centre.x - p.x, dz = centre.z - p.z
    return {
      right: dx * Math.cos(yaw) - dz * Math.sin(yaw), ahead: -dx * Math.sin(yaw) - dz * Math.cos(yaw),
      away: Math.hypot(dx, dz),
    }
  }
}
