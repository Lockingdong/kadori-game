import type { createGates } from './gates'
import { climbEnd, onClimb } from './coaster'
import { exitSeat } from './entrance'
import { checkpoints, floorHeight } from './route'
import * as T from 'three'
import type { Wall } from './greybox'

const radius = 0.24
const eye = 1.18
const center = new T.Vector2()
const keys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight'])

export const actionKeys = {
  拿票: 'KeyE', 投入門票: 'KeyE', 坐下: 'KeyE', 返回月台: 'KeyE', 高處比對: 'F6', 揭露真相: 'F7',
} as const

export class Player {
  private stick = new T.Vector2()
  private fast = false
  private held = new Set<string>()
  private ray = new T.Raycaster()
  private yaw = 0
  private pitch = 0
  checkpoint = checkpoints[0]
  hasTicket = false
  private phase: 'first' | 'loop' | 'house' | 'truth' | 'left' | 'seated' = 'first'
  private paid = false

  get seated() { return this.phase === 'seated' }
  get ticketDeposited() { return this.paid }
  get ended() { return this.phase === 'left' || this.phase === 'seated' }

  private updateGates() {
    this.gates.exit(!this.paid)
    this.gates.house(this.houseLocked)
    this.gates.office(this.phase !== 'truth' && !this.ended)
    this.gates.flap.visible = !this.canPay()
  }

  private canPay() {
    return !this.paid && (this.phase === 'first' || this.phase === 'truth')
  }

  private near(x: number, z: number, reach: number) {
    const p = this.camera.position
    return Math.hypot(p.x - x, p.z - z) <= reach
  }

  private get climbing() {
    const p = this.camera.position
    return onClimb(p.x, p.z)
  }

  private get atTop() { return this.climbing && this.camera.position.x > climbEnd - 2.5 }

  // Radians off north, positive to the left.
  private get bearing() { return Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw)) }
  private get level() { return Math.abs(this.pitch) < 0.32 }
  // The wheel and the raceway share the view only when facing north. Going back
  // needs a turn west, so a double tap on the comparison cannot trigger it.
  private get facingView() { return Math.abs(this.bearing) < Math.PI / 12 }
  private get facingDown() { return Math.abs(this.bearing - Math.PI / 2) < Math.PI / 4 }

  get action(): keyof typeof actionKeys | '' {
    if (this.ended) return ''
    if (!this.paid && this.canTake()) return '拿票'
    if (this.canPay() && this.hasTicket && this.near(-6, 16.2, 1.5)) return '投入門票'
    if (this.phase === 'truth' && !this.paid && this.near(exitSeat.x, exitSeat.z, 1.5)) return '坐下'
    if (this.phase === 'loop' && this.atTop) return this.facingView && this.level ? '高處比對' : ''
    if (this.phase === 'house' && this.near(25.5, 20.5, 2.8)) return '揭露真相'
    if (this.atTop && this.facingDown) return '返回月台'
    return ''
  }

  get message() {
    if (this.phase === 'left') return '已離開卡哆里樂園'
    if (this.phase === 'seated') return '你選擇留下來。'
    if (this.paid) return '已投入門票，請穿過出口鐵門。'
    if (this.near(-14.2, 19, 2.5)) return '單向入口，請從出口離園。'
    if (this.near(52, 27, 4) && this.houseLocked) return '鬼屋尚未開放，需先完成高處比對。'
    if (this.near(20, 23.5, 2.5) && this.phase !== 'truth') return '側門鎖著。'
    if (!this.canPay() && this.near(-5, 16, 4))
      return this.phase === 'loop' ? '投入口關著。請前往月台。' : '投入口關著。請前往鬼屋。'
    if (this.phase === 'loop' && this.atTop) {
      if (!this.facingView) return `往${this.bearing < 0 ? '左' : '右'}看，找摩天輪和賽車場。`
      return this.level ? '左側摩天輪，右側賽車場。' : '視線放平，找摩天輪和賽車場。'
    }
    if (this.phase === 'loop' && this.climbing) return '沿鋼網往上走。'
    if (this.phase === 'loop' && this.near(28.5, -65, 7)) return '從紅色車頭旁踏上鋼網。'
    if (this.phase === 'house' && this.atTop) return '回頭下坡，或直接返回月台。'
    if (this.phase === 'house' && this.climbing) return '回頭下坡，再走紅扶手階梯去鬼屋。'
    if (this.phase === 'loop') return '門票回到手中，前往月台。'
    if (this.phase === 'house') return '鬼屋已開放，經員工通道前往辦公室。'
    if (this.phase === 'truth') return '側門已開，回出口投票，或到門柱旁的矮牆坐下。'
    if (!this.hasTicket) return this.near(-4, 16.5, 4) ? '需要門票，請回園內售票亭取票。' : ''
    return '已取得門票　× 1　沿木馬旁的步道前往出口。'
  }

  private get houseLocked() { return this.phase === 'first' || this.phase === 'loop' }

  interact(code?: string) {
    const action = this.action
    if (!action || (code && code !== actionKeys[action])) return
    if (action === '高處比對') this.phase = 'house'
    else if (action === '揭露真相') this.phase = 'truth'
    else if (action === '返回月台') this.place(checkpoints[4])
    else if (action === '拿票') this.take()
    else if (action === '投入門票') {
      this.hasTicket = false
      this.paid = true
      this.checkpoint = checkpoints[3]
    } else if (action === '坐下') {
      this.phase = 'seated'
      this.stop()
      // On the park end of the wall, back to the gate and feet off the ground.
      this.camera.position.set(exitSeat.x, 1.08, exitSeat.z - 0.9)
      this.yaw = 0
      this.pitch = 0.08
      this.look(0, 0)
    }
    this.updateGates()
  }

  constructor(
    private camera: T.PerspectiveCamera,
    private walls: Wall[],
    private tickets: T.Mesh[],
    private gates: ReturnType<typeof createGates>,
  ) {
    this.ray.far = 2.15
    this.updateGates()
  }

  reset() {
    if (!this.ended) this.place(this.checkpoint)
  }

  private place({ x, z, yaw, pitch }: typeof this.checkpoint) {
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
    return !this.climbing && (this.fast || this.held.has('ShiftLeft') || this.held.has('ShiftRight'))
  }

  key(code: string, down: boolean) {
    if (!keys.has(code)) return
    if (down) this.held.add(code)
    else this.held.delete(code)
  }

  look(dx: number, dy: number) {
    this.yaw -= dx
    // Far enough over the left shoulder to see the gate and awnings.
    if (this.seated) this.yaw = T.MathUtils.clamp(this.yaw, -1.05, 2.1)
    this.pitch = T.MathUtils.clamp(this.pitch - dy, -1.55, 1.45)
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ')
  }

  step(dt: number) {
    if (this.phase === 'seated') return false
    const down = (code: string) => Number(this.held.has(code))
    const forward = down('KeyW') - down('KeyS') + this.stick.y
    const right = down('KeyD') - down('KeyA') + this.stick.x
    const length = Math.hypot(forward, right)
    if (!length) return false
    const speed = this.running ? 2.7 : 1.6
    this.move(forward / length, right / length, speed * Math.min(dt, 0.05))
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
    if (this.ended) return
    if (this.paid) {
      if (pos.x > -6.3 && pos.x < -1.7 && pos.z > 19.4 && pos.z < 20.5) {
        this.paid = false
        if (this.phase === 'first') {
          this.phase = 'loop'
          this.hasTicket = true
          this.checkpoint = checkpoints[0]
          this.reset()
        } else {
          this.phase = 'left'
        }
        this.updateGates()
      }
      return
    }
    const landing = checkpoints.find(p => this.near(p.x, p.z, p.reach))
    if (landing) this.checkpoint = landing
  }

  private canTake() {
    if (this.hasTicket) return false
    this.camera.updateMatrixWorld()
    this.ray.setFromCamera(center, this.camera)
    return this.tickets.some(ticket => {
      const p = ticket.position
      if (p.y > 0.5 && this.camera.position.z > p.z) return false
      const hit = this.ray.ray.intersectSphere(new T.Sphere(p, 0.2), new T.Vector3())
      return hit && this.camera.position.distanceTo(p) <= this.ray.far
    })
  }

  private take() {
    this.hasTicket = true
    for (const ticket of this.tickets) ticket.visible = false
  }
}
