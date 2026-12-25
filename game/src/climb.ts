import * as T from 'three'
import { climbEnd, climbHeight, climbZ } from './coaster'
import { iron } from './greybox'
import { litByLamp } from './lantern'
import { torn } from './pieces'
import { standing, type Ride } from './ride'

// The piece is caught on the last rail, with nothing beyond it. It is simply
// taken down. What matters is that the only way on is back down.
const rail = climbHeight(climbEnd) + 0.95
// How far down counts as having left the top.
const leaving = 2
// Too far away to see it stir.
const unseen = 14

export class Climb implements Ride {
  readonly piece = 'climb'
  readonly share = 0
  readonly message = ''
  // Still at the top since taking it.
  lingering = false
  private caught = new T.Group()
  private time = 0

  constructor(scene: T.Object3D, private camera: T.Camera) {
    const paper = torn('climb')
    paper.position.set(-0.012, -0.14, 0)
    paper.rotation.y = -Math.PI / 2
    // A twist of wire holds it.
    const wire = new T.Mesh(new T.BoxGeometry(0.008, 0.008, 0.24), litByLamp(new T.MeshLambertMaterial({ color: iron })))
    wire.position.x = -0.022
    this.caught.add(paper, wire)
    this.caught.position.set(climbEnd + 0.02, rail, climbZ)
    scene.add(this.caught)
    this.show()
  }

  load(taken: boolean) {
    this.caught.visible = !taken
    this.lingering = false
  }

  get action() {
    return this.caught.visible && standing(this.camera, climbEnd - 0.4, climbZ, -Math.PI / 2, 1) ? '拿碎片' : ''
  }

  press() {
    if (!this.action) return false
    this.caught.visible = false
    return this.lingering = true
  }
  release() {}

  // Returns whether it stirred in the wind.
  step(seconds: number) {
    const { x, z } = this.camera.position
    if (x < climbEnd - leaving) this.lingering = false
    if (!this.caught.visible || Math.hypot(x - climbEnd, z - climbZ) > unseen) return false
    this.time += seconds
    this.show()
    return true
  }

  // The loose end lifts towards the way up.
  private show() {
    const t = this.time
    this.caught.rotation.z = -0.13 - 0.07 * Math.sin(t * 2.1) - 0.04 * Math.sin(t * 5.3)
  }
}
