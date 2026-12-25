import type { Gates } from './gates'
import { onClimb } from './coaster'
import { boardAt } from './entrance'
import { checkpoints, floorHeight } from './route'
import type { Ride } from './ride'
import * as T from 'three'
import type { Wall } from './greybox'
import {
  canPost, canTake, goalOf, itemsOf, newProgress, post, resumeAt, resumePoint, rideNames, rides, takePiece, takeTicket, worldOf,
  type Piece, type Progress, type Ride as SearchedRide,
} from './progress'

const radius = 0.24
const eye = 1.18
// Seconds between putting the notice up and the gate starting to move.
export const gateAfter = 5.2
// And between putting the finished notice away and the side door opening, long
// enough to look before there is somewhere to go.
export const sideAfter = 9
const center = new T.Vector2()
const keys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'ShiftLeft', 'ShiftRight'])

type Action = Ride['action'] | '拿票' | '貼啟事'

export class Player {
  private stick = new T.Vector2()
  private fast = false
  private held = new Set<string>()
  private ray = new T.Raycaster()
  private yaw = 0
  private pitch = 0
  checkpoint = checkpoints[0]
  progress = newProgress()
  // Called after every event worth saving. Walking out is not one of them.
  saved: (progress: Progress) => void = () => {}
  took: () => void = () => {}
  found: (piece: Piece) => void = () => {}
  posted: () => void = () => {}
  left: () => void = () => {}
  // Set only in test mode, where running also works on the climb.
  testSpeed = 0
  // Out on the street. Loading always comes back inside.
  ended = false

  get goal() { return this.ended ? { title: '', detail: '' } : goalOf(this.progress) }
  get items() { return itemsOf(this.progress) }
  // For someone who has been lost for a while: the nearest ride not searched
  // yet, or where to go when none is left.
  get nudge() {
    const away = (ride: SearchedRide) => {
      // To the front door, not to where the house is left.
      const { x, z } = checkpoints.find(({ name }) => name === (ride === 'house' ? '鬼屋' : resumeAt[ride]))!
      return Math.hypot(x - this.camera.position.x, z - this.camera.position.z)
    }
    const left = rides.filter(ride => !this.progress.pieces.includes(ride)).sort((a, b) => away(a) - away(b))
    return left.length ? `還沒找過${rideNames[left[0]]}。` : this.goal.detail
  }

  constructor(
    private camera: T.PerspectiveCamera,
    private walls: Wall[],
    private tickets: T.Mesh[],
    private notice: T.Object3D,
    private rides: Ride[],
    private gates: Gates,
  ) {
    this.ray.far = 2.15
    this.sync()
  }

  // Rebuilds everything from progress. Nothing else may touch gates or papers.
  sync() {
    const world = worldOf(this.progress)
    this.gates.office(!world.officeOpen)
    this.gates.side(!world.sideOpen)
    this.gates.exit(world.exitOpen)
    this.notice.visible = this.progress.posted
    for (const ticket of this.tickets) ticket.visible = world.ticketOnGround
  }

  load(progress: Progress) {
    this.progress = progress
    this.ended = false
    this.gates.finish()
    for (const ride of this.rides) ride.load(progress.pieces.includes(ride.piece))
    this.resume()
    this.sync()
    this.reset()
  }

  private resume() {
    const name = resumePoint(this.progress)
    this.checkpoint = checkpoints.find(point => point.name === name)!
  }

  private near(x: number, z: number, reach: number) {
    const p = this.camera.position
    return Math.hypot(p.x - x, p.z - z) <= reach
  }

  private get climbing() {
    const p = this.camera.position
    return onClimb(p.x, p.z)
  }

  private get facingBoard() { return this.near(boardAt.x, boardAt.z, 2.9) && Math.cos(this.yaw - Math.PI / 2) > 0.5 }

  // The ride within reach, if it still has something to do.
  get ride() { return this.rides.find(({ piece, action }) => action && canTake(this.progress, piece)) }

  get action(): Action {
    if (this.ended) return ''
    if (this.ride) return this.ride.action
    if (canPost(this.progress) && this.facingBoard) return '貼啟事'
    return !this.progress.ticket && this.tickets.some(({ position: p }) => (p.y < 0.5 || this.camera.position.z < p.z) && this.aims(p)) ? '拿票' : ''
  }

  // Only what matters right here. The goal itself is shown separately.
  get message() {
    if (this.ended) return ''
    const said = this.rides.find(({ message }) => message)
    if (said) return said.message
    if (this.near(-14.2, 19, 2.5)) return '單向入口，請從出口離園。'
    const world = worldOf(this.progress)
    if (!world.officeOpen && this.near(26, 16, 2)) return '辦公室鎖著。'
    if (!world.sideOpen && this.near(20, 23.5, 2.5)) return '側門鎖著。'
    if (!world.exitOpen && !canPost(this.progress) && this.near(-4, 18.5, 2.6)) return '鐵門鎖著。'
    return ''
  }

  interact() {
    const { action, progress, ride } = this
    if (ride) {
      if (!ride.press() || !takePiece(progress, ride.piece)) return
      if (ride.piece === 'office') this.gates.holdSide(sideAfter)
      this.keep()
      this.found(ride.piece)
    } else if (action === '拿票' && takeTicket(progress)) {
      this.keep(false)
      this.took()
    } else if (action === '貼啟事' && post(progress)) {
      // Not before there has been time to read what is now whole.
      this.gates.open(gateAfter)
      this.keep()
      this.posted()
    }
  }

  // Saved at once. What follows is only shown.
  private keep(moved = true) {
    if (moved) this.resume()
    this.sync()
    this.saved(this.progress)
  }

  reset() {
    if (!this.ended) this.place(this.checkpoint)
  }

  place({ x, z, yaw, pitch }: { x: number; z: number; yaw: number; pitch: number }) {
    this.stop()
    this.camera.position.set(x, eye + floorHeight(x, z), z)
    this.yaw = yaw
    this.pitch = pitch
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
  }

  // Only walking is allowed from the first step on the mesh back to the platform.
  get running() {
    return (!this.climbing || !!this.testSpeed) && (this.fast || this.held.has('ShiftLeft') || this.held.has('ShiftRight'))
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

  // Returns whether the player is trying to move.
  step(dt: number) {
    const down = (...codes: string[]) => Number(codes.some(code => this.held.has(code)))
    const forward = down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown') + this.stick.y
    const right = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft') + this.stick.x
    const length = Math.hypot(forward, right)
    if (!length) return false
    const speed = this.running ? this.testSpeed || 2.7 : 1.6
    const distance = speed * Math.min(dt, 0.05)
    // Short steps, so test speed cannot skip through a thin wall.
    const steps = Math.ceil(distance / 0.2)
    for (let i = 0; i < steps; i++) {
      this.move(forward / length, right / length, distance / steps)
    }
    return true
  }

  private move(forward: number, right: number, distance: number) {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw)
    const pos = this.camera.position
    const dx = (right * c - forward * s) * distance
    const dz = (-forward * c - right * s) * distance
    // The nearest point of a wall, so its corners are as round as the player.
    const away = (w: Wall, x: number, z: number) => {
      const dx = x - w.x, dz = z - w.z
      if ('radius' in w) {
        const length = Math.hypot(dx, dz), gap = length - w.radius
        return { gap, x: dx / length, z: dz / length }
      }
      const ax = dx - T.MathUtils.clamp(dx, -w.width / 2, w.width / 2)
      const az = dz - T.MathUtils.clamp(dz, -w.depth / 2, w.depth / 2)
      const gap = Math.hypot(ax, az)
      return { gap, x: ax / gap, z: az / gap }
    }
    const clear = (x: number, z: number) => this.walls.every(w => away(w, x, z).gap >= radius)
    // Slide along walls and round the end of a post instead of catching on it.
    let x = pos.x + dx, z = pos.z + dz
    for (const wall of this.walls) {
      const { gap, ...out } = away(wall, x, z)
      if (gap <= 0 || gap >= radius) continue
      x += out.x * (radius + 0.001 - gap)
      z += out.z * (radius + 0.001 - gap)
    }
    if (clear(x, z)) {
      pos.x = x
      pos.z = z
    } else {
      if (clear(pos.x + dx, pos.z)) pos.x += dx
      if (clear(pos.x, pos.z + dz)) pos.z += dz
    }
    pos.y = eye + floorHeight(pos.x, pos.z)
    if (this.ended) return
    if (this.progress.posted && pos.x > -6.3 && pos.x < -1.7 && pos.z > 19.4 && pos.z < 20.5) {
      this.ended = true
      this.left()
      return
    }
    this.checkpoint = checkpoints.find(p => this.near(p.x, p.z, p.reach)) ?? this.checkpoint
  }

  private aims(point: T.Vector3) {
    this.camera.updateMatrixWorld()
    this.ray.setFromCamera(center, this.camera)
    return !!this.ray.ray.intersectSphere(new T.Sphere(point, 0.2), new T.Vector3())
      && this.camera.position.distanceTo(point) <= this.ray.far
  }
}
