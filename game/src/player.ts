import * as T from 'three'
import type { Wall } from './entrance'

const radius = 0.24
const eye = 1.18
const center = new T.Vector2()
const keys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight'])

export class Player {
  private stick = new T.Vector2()
  private fast = false
  private held = new Set<string>()
  private ray = new T.Raycaster()
  private yaw = 0
  private pitch = 0
  hasTicket = false

  constructor(private camera: T.PerspectiveCamera, private walls: Wall[], private tickets: T.Mesh[]) {
    this.ray.far = 2.15
  }

  reset() {
    this.stop()
    this.camera.position.set(-3, eye, 19)
    this.yaw = 0
    this.pitch = -0.23
    this.look(0, 0)
  }

  stop() {
    this.held.clear()
    this.setStick(0, 0)
  }

  setStick(right: number, forward: number) {
    this.stick.set(right, forward)
    const radius = this.stick.length()
    if (radius < 0.16) this.stick.set(0, 0)
    this.fast = radius >= 0.85
    return this.fast
  }

  key(code: string, down: boolean) {
    if (!keys.has(code)) return
    if (down) this.held.add(code)
    else this.held.delete(code)
  }

  look(dx: number, dy: number) {
    this.yaw -= dx
    this.pitch = T.MathUtils.clamp(this.pitch - dy, -1.55, 1.45)
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ')
  }

  step(dt: number) {
    const down = (code: string) => Number(this.held.has(code))
    const forward = down('KeyW') - down('KeyS') + this.stick.y
    const right = down('KeyD') - down('KeyA') + this.stick.x
    const length = Math.hypot(forward, right)
    if (!length) return false
    const speed = this.fast || down('ShiftLeft') || down('ShiftRight') ? 4 : 2.6
    this.move(forward / length, right / length, speed * Math.min(dt, 0.05))
    return true
  }

  private move(forward: number, right: number, distance: number) {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw)
    const pos = this.camera.position
    const dx = (right * c - forward * s) * distance
    const dz = (-forward * c - right * s) * distance
    // Resolve axes independently to slide along walls.
    const blocked = (x: number, z: number) => this.walls.some(w =>
      Math.abs(x - w.x) < w.width / 2 + radius && Math.abs(z - w.z) < w.depth / 2 + radius)
    if (!blocked(pos.x + dx, pos.z)) pos.x += dx
    if (!blocked(pos.x, pos.z + dz)) pos.z += dz
  }

  canTake() {
    if (this.hasTicket) return false
    this.camera.updateMatrixWorld()
    this.ray.setFromCamera(center, this.camera)
    return this.tickets.some(ticket => {
      const p = ticket.position
      if (p.y > 0.5 && this.camera.position.z < p.z) return false
      const hit = this.ray.ray.intersectSphere(new T.Sphere(p, 0.2), new T.Vector3())
      return hit && this.camera.position.distanceTo(p) <= this.ray.far
    })
  }

  take() {
    if (!this.canTake()) return
    this.hasTicket = true
    for (const ticket of this.tickets) ticket.visible = false
  }
}
