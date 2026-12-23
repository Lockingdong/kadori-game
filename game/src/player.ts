import type { createGates } from './gates'
import type { Comparison } from './compare'
import { Hold } from './hold'
import { darkFrom, lampSpot, mirrorSpot } from './house'
import { climbEnd, climbStart, onClimb } from './coaster'
import { checkpoints, floorHeight, placeAt } from './route'
import * as T from 'three'
import type { Wall } from './greybox'
import {
  advance, canRetry, goalOf, itemsOf, newProgress, reached, recordClue, recordRetry, resumePoint, visit, worldOf,
  type Clue, type Progress, type Stage,
} from './progress'

const radius = 0.24
const eye = 1.18
const center = new T.Vector2()
// The same control settles a rough match and confirms an exact one.
const glideTime = 0.6
// The first way out: dusk under the canopy deepens with every step, then the
// park opens again on the far side of the dark.
const dusk = 18.7, dark = 19.9
const darkFor = 0.3
export const arrivalTime = 0.9
// The arrow is left in view for a moment before anything else happens.
const lookTime = 2
const keys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight'])

type Action = '拿票' | '對齊' | '投入門票' | '返回月台' | '拿燈' | '按住搖燈' | '看啟事' | '看照片' | '讀家書'

export type Paper = 'poster' | 'photo' | 'letter'
const papers: { action: Action; item: Paper; clue: Clue; x: number; z: number; reach: number }[] = [
  { action: '看啟事', item: 'poster', clue: 'poster_confirmed', x: 27.75, z: 24.2, reach: 1.5 },
  { action: '看照片', item: 'photo', clue: 'photo_aligned', x: 20.5, z: 19.9, reach: 0.95 },
  { action: '讀家書', item: 'letter', clue: 'letter_read', x: 22.7, z: 19.4, reach: 1.1 },
]

export class Player {
  private stick = new T.Vector2()
  private fast = false
  private held = new Set<string>()
  private ray = new T.Raycaster()
  private yaw = 0
  private pitch = 0
  checkpoint = checkpoints[0]
  progress = newProgress()
  // Called after every event worth saving. Leaving is not: it resumes at the choice.
  saved: (progress: Progress) => void = () => {}
  // Called once a drawing on the ticket has been matched.
  aligned: () => void = () => {}
  took: () => void = () => {}
  deposited: () => void = () => {}
  refused: () => void = () => {}
  looped: () => void = () => {}
  tookLamp: () => void = () => {}
  // Opens a paper in the office. Only `finish` counts it as read.
  opened: (item: Paper) => void = () => {}
  // While a memory is shown, nothing can be walked into or used.
  frozen = false
  // The arrow has been seen and the way behind the curtain is open.
  found: () => void = () => {}
  // Picked up but not yet used. Saved progress only knows what follows.
  private picked = false
  private withPhoto = false
  // Raising the photo once is enough to have learned how.
  photoRaised = false
  // Set where a key does it, as there is no button on screen to name it.
  raiseKey = ''
  readonly crank = new Hold(2)
  private looking = 0
  private arriving = Infinity
  raised = false
  // Set only in test mode, where running also works on the climb.
  testSpeed = 0
  // The top of the climb is left without directions at first.
  guided = false
  private glide?: { x: number; z: number; yaw: number; pitch: number; time: number }
  ending: '' | 'leaving' | 'left' = ''

  get leaving() { return this.ending === 'leaving' }
  get ended() { return this.ending === 'left' }
  // The ticket carries one drawing for each stage that has a comparison. In the
  // office the family photo takes its place, once it has been looked at.
  get comparison() { return this.progress.stage !== 'mirror' || this.hasPhoto ? this.comparisons[this.progress.stage] : undefined }
  get hasPhoto() { return this.progress.stage === 'mirror' && this.withPhoto && !this.progress.clues.photo_aligned }
  get inOffice() { return placeAt(this.camera.position.x, this.camera.position.z) === 'office' }
  get canRaise() {
    return !!this.comparison && !this.ended && !this.frozen && this.arriving >= arrivalTime && (!this.hasPhoto || this.inOffice)
  }
  get hasLamp() { return this.progress.stage === 'mirror' || (this.progress.stage === 'height' && this.picked) }
  get inHouse() { return placeAt(this.camera.position.x, this.camera.position.z) === 'house' }
  // Past the corner, where the light from the door gives out.
  get atDark() {
    const { x, z } = this.camera.position
    return this.progress.stage === 'height' && !this.picked && x > darkFrom - 0.9 && x < darkFrom + 1 && z > 16 && z < 20
  }
  // First sight of the wire, with the old lampshade above it.
  get atWire() {
    const { x, z } = this.camera.position
    return this.progress.stage === 'height' && this.picked && x > darkFrom - 0.4 && x < 59 && z > 16 && z < 20
  }
  // Where time spent without a match counts as being stuck.
  get searching() {
    if (this.progress.stage === 'height') return this.inHouse && !this.crank.full
    return this.canRaise && (this.progress.stage !== 'loop' || this.atTop)
  }
  get gliding() { return !!this.glide }
  // With reduced motion the view is covered, moved at once and shown again.
  get veil() {
    if (this.glide) return this.still.matches ? 1 - Math.abs(2 * this.glide.time / glideTime - 1) : 0
    if (this.arriving < arrivalTime) return Math.min(1, (arrivalTime - this.arriving) / (arrivalTime - darkFor))
    const { x, z } = this.camera.position
    return this.progress.stage === 'deposit' && this.throughExit(x) ? T.MathUtils.smoothstep(z, dusk, dark) : 0
  }
  private throughExit(x: number) { return this.world.exitOpen && !this.gates.opening && x > -6.3 && x < -1.7 }
  private still = matchMedia('(prefers-reduced-motion: reduce)')

  raise(up = !this.raised) {
    if (this.glide) return
    this.raised = up && this.canRaise
    if (this.raised && this.hasPhoto) this.photoRaised = true
    if (this.raised) this.comparison?.update(this.camera)
    else this.comparison?.lower()
  }
  get goal() { return this.ended ? { title: '', detail: '' } : goalOf(this.progress, this.leaving) }
  // The photo is on the sill again once it has been matched.
  get items() {
    const items = itemsOf(this.progress, this.leaving)
    if (this.hasPhoto) items.push('photo')
    return items
  }
  private get world() { return worldOf(this.progress, this.leaving) }

  // Rebuilds everything from progress. Nothing else may touch gates or tickets.
  private sync() {
    const world = this.world
    this.gates.exit(world.exitOpen, world.flapOpen)
    this.gates.side(!world.houseOpen)
    this.gates.house(!world.houseOpen)
    this.gates.dark(this.progress.stage === 'height' && !this.picked)
    this.gates.staff(!world.staffOpen)
    this.gates.office(!world.officeOpen)
    this.gates.sign(world.exitLit)
    for (const ticket of this.tickets) ticket.visible = world.ticketOnGround
  }

  private resume() {
    const name = resumePoint(this.progress)
    this.checkpoint = checkpoints.find(point => point.name === name)!
  }

  load(progress: Progress) {
    this.progress = progress
    this.ending = ''
    this.picked = this.withPhoto = this.photoRaised = this.frozen = false
    this.looking = 0
    this.crank.reset()
    this.gates.finish()
    this.resume()
    this.sync()
    this.reset()
  }

  private complete(stage: Stage) {
    if (!advance(this.progress, stage)) return false
    this.resume()
    this.sync()
    if (stage !== 'farewell') this.saved(this.progress)
    return true
  }

  private near(x: number, z: number, reach: number) {
    const p = this.camera.position
    return Math.hypot(p.x - x, p.z - z) <= reach
  }

  private get climbing() {
    const p = this.camera.position
    return onClimb(p.x, p.z)
  }

  get atTop() { return this.climbing && this.camera.position.x > climbEnd - 2.5 }
  // The far end of the platform and the first steps up.
  get atPlatformEnd() {
    const { x, z } = this.camera.position
    return this.near(33, -67.5, 3) || (onClimb(x, z) && x < climbStart + 11)
  }

  // Radians off north, positive to the left.
  private get bearing() { return Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw)) }
  private get level() { return Math.abs(this.pitch) < 0.32 }
  // The wheel and the raceway share the view only when facing north. Going back
  // needs a turn west, so a double tap on the comparison cannot trigger it.
  get facingView() { return Math.abs(this.bearing) < Math.PI / 12 }
  private get facingDown() { return Math.abs(this.bearing - Math.PI / 2) < Math.PI / 4 }

  get action(): Action | '' {
    if (this.ended || this.leaving || this.frozen) return ''
    const { stage } = this.progress
    if (stage === 'awake') return this.canTake() ? '拿票' : ''
    if (this.raised) return !this.glide && this.comparison?.within(this.camera) ? '對齊' : ''
    const choosing = stage === 'finale' && this.progress.at_exit
    if ((stage === 'entrance' || choosing || canRetry(this.progress)) && this.near(-6, 16.2, 1.5)) return '投入門票'
    if (stage === 'height' && !this.picked && this.near(lampSpot.x, lampSpot.z, 1.7)) return '拿燈'
    if (stage === 'height' && this.picked && !this.crank.full && this.near(mirrorSpot.x, mirrorSpot.z, 1.7)
      && this.facingGlass) return '按住搖燈'
    if (stage === 'mirror') {
      const spot = papers.find(s => !this.progress.clues[s.clue] && !(s.item === 'photo' && this.hasPhoto)
        && this.near(s.x, s.z, s.reach))
      if (spot) return spot.action
    }
    if (stage !== 'loop' && this.atTop && this.facingDown) return '返回月台'
    return ''
  }

  private get facingGlass() { return Math.abs(this.bearing + Math.PI / 2) < Math.PI / 4 && Math.abs(this.pitch) < 0.6 }

  // Read to the end, or for the photo, taken along to the window.
  finish(item: Paper) {
    if (item === 'photo') this.withPhoto = this.progress.stage === 'mirror'
    else this.learn(papers.find(paper => paper.item === item)!.clue)
  }

  private learn(clue: Clue) {
    if (!recordClue(this.progress, clue)) return false
    this.resume()
    this.sync()
    this.saved(this.progress)
    return true
  }

  takeLamp() {
    this.picked = true
    this.sync()
  }

  // Only what matters right here. The goal itself is shown separately.
  get message() {
    if (this.ending === 'left') return '已離開卡哆里樂園'
    if (this.hasPhoto && this.raised) return ''
    if (this.hasPhoto && this.inOffice && !this.photoRaised) return `照片裡的入口，好像就在窗外。${this.raiseKey}舉起照片比對。`
    if (this.near(-14.2, 19, 2.5)) return '單向入口，請從出口離園。'
    const { stage } = this.progress
    const world = this.world
    const { title } = this.goal
    if (!world.houseOpen && this.near(52, 27, 4)) return '鬼屋鎖著。' + title
    if (!world.staffOpen && this.near(66, 16, 2)) return this.crank.full ? '' : '布幕後面好像沒有路。'
    if (!world.officeOpen && this.near(20, 23.5, 2.5)) return '側門鎖著。' + title
    if (!world.flapOpen && !world.exitOpen && this.near(-5, 16, 4)) {
      if (reached(this.progress, 'loop')) return canRetry(this.progress) ? '' : '投入口關著。'
      return (stage === 'awake' ? '離園要投入門票。' : '投入口關著。') + title
    }
    if (!this.climbing) {
      const boarding = stage === 'loop' && this.near(28.5, -65, 7) ? '從紅色車頭旁踏上鋼網。' : ''
      return !world.houseOpen && this.near(28.5, -62, 1.8) ? '側門鎖著。' + (boarding || title) : boarding
    }
    if (!reached(this.progress, 'loop')) return title
    if (stage === 'loop' && this.atTop) {
      if (!this.guided) return ''
      if (!this.facingView) return `往${this.bearing < 0 ? '左' : '右'}看，找摩天輪和賽車場。`
      if (!this.level) return '視線放平，找摩天輪和賽車場。'
      return this.raised ? '' : '票背也畫著摩天輪和賽車場。舉起門票比對。'
    }
    if (stage === 'loop') return '沿鋼網往上走。'
    return this.atTop ? '回頭下坡，或直接返回月台。' : '回頭下坡就是月台。'
  }

  interact() {
    const action = this.action
    if (!action) return
    const paper = papers.find(s => s.action === action)
    if (paper) return this.opened(paper.item)
    if (action === '拿票') {
      if (this.complete('ticket')) this.took()
    }
    else if (action === '對齊') {
      const { x, z } = this.camera.position
      this.held.clear()
      this.glide = { x, z, yaw: this.yaw, pitch: this.pitch, time: 0 }
    }
    else if (action === '拿燈') {
      this.takeLamp()
      this.tookLamp()
    }
    else if (action === '按住搖燈') this.crank.press()
    else if (action === '返回月台') this.place(checkpoints[4])
    else if (action === '投入門票') {
      if (recordRetry(this.progress)) {
        this.saved(this.progress)
        this.gates.refuse()
        this.refused()
        return
      }
      // Saved at once. What follows is only shown.
      this.gates.receive()
      if (!this.complete('deposit')) this.ending = 'leaving'
      this.deposited()
    }
    this.sync()
  }

  constructor(
    private camera: T.PerspectiveCamera,
    private walls: Wall[],
    private tickets: T.Mesh[],
    private gates: ReturnType<typeof createGates> & {
      sign: (lit: boolean) => void; dark: (locked: boolean) => void; staff: (locked: boolean) => void
    },
    private comparisons: Partial<Record<Stage, Comparison>>,
  ) {
    this.ray.far = 2.15
    this.sync()
  }

  reset() {
    if (!this.ended) this.place(this.checkpoint)
  }

  place({ x, z, yaw, pitch }: { x: number; z: number; yaw: number; pitch: number }) {
    this.stop()
    this.arriving = Infinity
    this.camera.position.set(x, eye + floorHeight(x, z), z)
    this.yaw = yaw
    this.pitch = pitch
    this.look(0, 0)
  }

  // Pausing or moving to a safe point also puts the ticket away.
  stop() {
    this.glide = undefined
    this.raise(false)
    this.crank.release()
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
    return (!this.climbing || !!this.testSpeed) && !this.raised && (this.fast || this.held.has('ShiftLeft') || this.held.has('ShiftRight'))
  }

  key(code: string, down: boolean) {
    if (!keys.has(code)) return
    if (down) this.held.add(code)
    else this.held.delete(code)
  }

  look(dx: number, dy: number) {
    if (this.glide || this.frozen) return
    this.yaw -= dx
    this.pitch = T.MathUtils.clamp(this.pitch - dy, -1.55, 1.45)
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ')
    if (this.raised) this.comparison?.update(this.camera)
  }

  // The player asked for this move, so it may turn the view. It takes the
  // short way round and ends exactly where the drawing was made.
  private settle(dt: number) {
    const from = this.glide!, comparison = this.comparison!
    from.time += dt
    const time = Math.min(1, from.time / glideTime)
    const t = this.still.matches ? Number(time >= 0.5) : time * time * (3 - 2 * time)
    const { x, z, yaw, pitch } = comparison.spot
    const turn = Math.atan2(Math.sin(yaw - from.yaw), Math.cos(yaw - from.yaw))
    const px = T.MathUtils.lerp(from.x, x, t), pz = T.MathUtils.lerp(from.z, z, t)
    this.camera.position.set(px, eye + floorHeight(px, pz), pz)
    this.yaw = from.yaw + turn * t
    this.pitch = T.MathUtils.lerp(from.pitch, pitch, t)
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ')
    comparison.update(this.camera)
    if (time < 1) return
    this.glide = undefined
    this.raise(false)
    if (this.hasPhoto ? this.learn('photo_aligned') : this.complete(this.progress.stage === 'ticket' ? 'entrance' : 'height')) this.aligned()
  }

  step(dt: number) {
    const arriving = this.arriving < arrivalTime
    if (arriving) this.arriving += Math.min(dt, 0.1)
    return [this.walk(dt), this.turnCrank(Math.min(dt, 0.1)), arriving].some(Boolean)
  }

  private turnCrank(dt: number) {
    if (this.progress.stage !== 'height') return false
    if (this.crank.pressed && this.action !== '按住搖燈') this.crank.release()
    const moved = this.crank.step(dt)
    if (!this.crank.full) return moved
    this.looking += dt
    if (this.looking >= lookTime && this.complete('mirror')) this.found()
    return true
  }

  private walk(dt: number) {
    if (this.glide) {
      this.settle(dt)
      return true
    }
    const down = (code: string) => Number(this.held.has(code))
    const forward = down('KeyW') - down('KeyS') + this.stick.y
    const right = down('KeyD') - down('KeyA') + this.stick.x
    const length = Math.hypot(forward, right)
    if (!length || this.frozen) return false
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
    // Resolve axes independently to slide along walls.
    const blocked = (x: number, z: number) => this.walls.some(w => {
      const dx = x - w.x, dz = z - w.z
      if ('radius' in w) return dx * dx + dz * dz < (w.radius + radius) ** 2
      return Math.abs(dx) < w.width / 2 + radius && Math.abs(dz) < w.depth / 2 + radius
    })
    if (!blocked(pos.x + dx, pos.z)) pos.x += dx
    if (!blocked(pos.x, pos.z + dz)) pos.z += dz
    pos.y = eye + floorHeight(pos.x, pos.z)
    if (this.raised) this.comparison?.update(this.camera)
    if (this.ended) return
    if (this.world.exitOpen) {
      if (this.throughExit(pos.x) && pos.z > (this.leaving ? 19.4 : dark) && pos.z < 20.5) this.leave()
      return
    }
    const landing = checkpoints.find(p => this.near(p.x, p.z, p.reach))
    if (landing) {
      if (landing.name === '出口' || landing.name === '回程入口') this.complete('finale')
      this.checkpoint = landing
    }
    const place = placeAt(pos.x, pos.z)
    if (place && visit(this.progress, place)) this.saved(this.progress)
  }

  // The first crossing loops back. Only a chosen farewell really leaves.
  private leave() {
    if (this.leaving) {
      this.ending = 'left'
      this.complete('farewell')
    } else if (this.complete('loop')) {
      // Out becomes in. Input and the angle of the glance carry straight on.
      const { x, z, yaw } = this.checkpoint
      this.camera.position.set(x, eye + floorHeight(x, z), z)
      this.yaw += yaw - Math.PI
      this.look(0, 0)
      this.arriving = 0
      this.looped()
    }
  }

  private canTake() {
    this.camera.updateMatrixWorld()
    this.ray.setFromCamera(center, this.camera)
    return this.tickets.some(ticket => {
      const p = ticket.position
      if (p.y > 0.5 && this.camera.position.z > p.z) return false
      const hit = this.ray.ray.intersectSphere(new T.Sphere(p, 0.2), new T.Vector3())
      return hit && this.camera.position.distanceTo(p) <= this.ray.far
    })
  }
}
