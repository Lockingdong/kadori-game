import { dropped } from './flashlight'
import type { Gates } from './gates'
import { onClimb } from './coaster'
import { boardAt } from './entrance'
import { signAt } from './memory'
import { checkpoints, floorHeight } from './route'
import type { Ride } from './ride'
import { steady, unsteady, type Sway } from './quake'
import * as T from 'three'
import type { Wall } from './greybox'
import {
  canPost, canRecall, canTake, goalOf, itemsOf, newProgress, onBoard, startSearch, post, recall, resumePoint, shake, takeLamp, takePiece, takeTicket, worldOf,
  type Piece, type Progress,
} from './progress'

const radius = 0.24
const eye = 1.18
// Seconds between putting the notice up and the gate starting to move.
// closeup.ts is over just before.
export const gateAfter = 10.4
const keys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'ShiftLeft', 'ShiftRight'])

type EntryAction = Parameters<typeof startSearch>[1]
type Action = EntryAction | Ride['action'] | '看告示牌' | '貼啟事' | '拿起手電筒'

export class Player {
  private stick = new T.Vector2()
  private fast = false
  private held = new Set<string>()
  private yaw = 0
  private pitch = 0
  // Thrown about by the climb, and for how long still unable to walk.
  private sway = steady
  private stagger = 0
  checkpoint = checkpoints[0]
  progress = newProgress()
  // Called after every event worth saving. Walking out is not one of them.
  saved: (progress: Progress) => void = () => {}
  found: (piece: Piece) => void = () => {}
  entryChanged: (action: EntryAction) => void = () => {}
  // Looks at the sign. `remember` is for when that is over.
  reading: () => void = () => {}
  posted: () => void = () => {}
  left: () => void = () => {}
  // Set only in test mode, where running also works on the climb.
  testSpeed = 0
  pickedUp: () => void = () => {}
  closedBehind: () => void = () => {}
  // Out on the street. Loading always comes back inside.
  ended = false

  get goal() {
    if (this.ended) return { title: '', detail: '' }
    if (this.gates.held) return { title: '辦公室的門都關著。', detail: '布滑下來了，後面有東西。' }
    return goalOf(this.progress)
  }
  get items() { return itemsOf(this.progress) }
  constructor(
    private camera: T.PerspectiveCamera,
    private walls: Wall[],
    private corner: T.Object3D,
    private notice: T.Object3D,
    private rides: Ride[],
    private gates: Gates,
  ) {
    this.sync()
  }

  // Rebuilds everything from progress. Nothing else may touch gates or papers.
  sync() {
    const world = worldOf(this.progress)
    this.gates.office(!world.officeOpen)
    this.gates.side(!world.sideOpen)
    this.gates.exit(world.exitOpen)
    this.corner.visible = onBoard(this.progress)
    this.notice.visible = this.progress.posted
  }

  load(progress: Progress) {
    this.progress = progress
    this.ended = false
    this.gates.finish()
    for (const ride of this.rides) ride.load(progress.pieces.includes(ride.piece))
    // Coming back to the office is coming back to the mirror.
    if (canRecall(progress)) this.gates.hold()
    this.gates.house(worldOf(progress).houseOpen, progress.hasLamp)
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

  get climbing() {
    const p = this.camera.position
    return onClimb(p.x, p.z)
  }

  private get facingBoard() { return this.near(boardAt.x, boardAt.z, 2.9) && Math.cos(this.yaw - Math.PI / 2) > 0.5 }

  // From anywhere in front of it, whichever way he came.
  private get facingSign() {
    const p = this.camera.position, x = signAt.x - p.x, z = signAt.z - p.z, far = Math.hypot(x, z)
    return far < 2.6 && z > 0.3 * far && -Math.sin(this.yaw) * x - Math.cos(this.yaw) * z > 0.6 * far
  }

  // The ride within reach, if it still has something to do.
  get ride() { return this.rides.find(({ piece, action }) => action && canTake(this.progress, piece)) }

  get action(): Action {
    if (this.ended) return ''
    const { entry, ticket } = this.progress
    if (entry !== 'search') {
      if (!ticket) return ''
      if (entry === 'locked') return this.facingBoard ? '取下紙角' : ''
      if (this.camera.position.x > -6.2 && this.near(-4, 19, 3.15) && Math.cos(this.yaw - Math.PI) > 0.55)
        return entry === 'exit' ? '試門' : '再試門'
      return ''
    }
    if (this.gates.lampReady && this.near(dropped.x, dropped.z, 1.65)) return '拿起手電筒'
    if (this.ride) return this.ride.action
    if (canRecall(this.progress) && !this.gates.held && this.facingSign) return '看告示牌'
    return canPost(this.progress) && this.facingBoard ? '貼啟事' : ''
  }

  // Only what matters right here. The goal itself is shown separately.
  get message() {
    if (this.ended) return ''
    if (this.progress.entry !== 'search') {
      if (this.progress.entry === 'locked') return '風把紙吹得啪啪響。看看門柱旁的公告欄。'
      if (this.progress.entry === 'scrap') return '門鎖響了一聲。再試一次。'
      if (this.near(-4, 19, 4)) return '試試出口的鐵門。'
      return '沿著售票亭旁的牆找出口。'
    }
    const said = this.rides.find(({ message }) => message)
    if (said) return said.message
    const world = worldOf(this.progress)
    if (!world.officeOpen && this.near(26, 16, 2)) return '辦公室鎖著。'
    if ((!world.sideOpen || this.gates.held) && this.near(20, 23.5, this.gates.held ? 1.4 : 2.5)) return '側門鎖著。'
    if (this.gates.held && this.near(26, 17, 2)) return '門關著。'
    if (canRecall(this.progress)) {
      if (this.gates.held || this.action || !this.near(signAt.x, signAt.z, 5)) return ''
      return this.facingBoard ? '旁邊的柱子上，有一塊告示牌。' : '柱子上有一塊褪色的告示牌。'
    }
    if (!world.exitOpen && !canPost(this.progress) && this.near(-4, 18.5, 2.6)) return '鐵門鎖著。'
    return ''
  }

  interact() {
    const { action, progress, ride } = this
    if (action === '試門' || action === '取下紙角' || action === '再試門') {
      if (!startSearch(progress, action)) return
      this.keep()
      if (action === '再試門') this.gates.tug()
      this.entryChanged(action)
    } else if (ride) {
      const locked = !worldOf(progress).houseOpen
      if (!ride.press() || !takePiece(progress, ride.piece)) return
      if (locked && worldOf(progress).houseOpen) this.gates.house(true, progress.hasLamp, true)
      if (ride.piece === 'office') this.gates.hold()
      this.keep()
      this.found(ride.piece)
    } else if (action === '拿起手電筒' && takeLamp(progress)) {
      this.gates.house(true, true)
      this.keep()
      this.pickedUp()
    } else if (action === '看告示牌') {
      this.reading()
    } else if (action === '貼啟事' && post(progress)) {
      // Not before there has been time to read what is now whole.
      this.gates.open(gateAfter)
      this.keep()
      this.posted()
    }
  }

  // Once it has been looked at.
  pocketTicket() { if (takeTicket(this.progress)) this.keep(false) }

  // Once all of it has been heard. Until then the way back starts over.
  remember() { if (recall(this.progress)) this.keep() }

  // Whether the climb gives way under him, which it does only once.
  jolt() {
    if (!shake(this.progress)) return false
    this.stagger = unsteady
    this.keep(false)
    return true
  }

  // Only for the picture. He never really leaves the middle of the plate.
  get aside() { return this.sway.aside }

  // On top of where he stands and looks. Never adds up.
  toss(sway: Sway) {
    const { x, z } = this.camera.position
    this.sway = sway
    this.camera.position.y = eye + floorHeight(x, z) + sway.drop
    this.look(0, 0)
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
    this.sway = steady
    this.stagger = 0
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
    const { lean, pitch, yaw, roll } = this.sway
    // Never past straight down, which would turn the view over.
    const tilt = T.MathUtils.clamp(this.pitch + pitch + lean * Math.cos(this.yaw), -1.56, 1.56)
    this.camera.rotation.set(tilt, this.yaw + yaw, roll + lean * Math.sin(this.yaw), 'YXZ')
  }

  // Returns whether the player is trying to move.
  step(dt: number) {
    if (this.stagger > 0) {
      this.stagger -= dt
      return false
    }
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
    pos.y = eye + floorHeight(pos.x, pos.z) + this.sway.drop
    if (this.ended) return
    if (this.progress.posted && pos.x > -6.3 && pos.x < -1.7 && pos.z > 19.4 && pos.z < 20.5) {
      this.ended = true
      this.left()
      return
    }
    const progress = this.progress
    if (!progress.enteredHouse && progress.hasLamp && worldOf(progress).houseOpen
      && pos.z > 16 && pos.z < 20 && pos.x > 54 && pos.x < 57 && !progress.pieces.includes('office')) {
      progress.enteredHouse = true
      this.gates.house(false, true, true)
      this.keep()
      this.closedBehind()
    }
    if (progress.enteredHouse && !worldOf(progress).sideOpen) return
    this.checkpoint = checkpoints.find(p => (p.name !== '鬼屋門內' || progress.hasLamp) && this.near(p.x, p.z, p.reach)) ?? this.checkpoint
  }
}
