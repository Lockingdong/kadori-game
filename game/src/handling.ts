// Something heavy moved by holding on to it. It keeps whatever ground was won.
export class Effort {
  share = 0
  speed = 0
  pressed = false

  constructor(private seconds: number) {}
  get done() { return this.share === 1 }
  finish() { Object.assign(this, { share: 1, speed: 0, pressed: false }) }

  // Returns whether it moved.
  step(dt: number) {
    if (this.done) return false
    const before = this.share, fastest = 1.25 / this.seconds
    this.speed += (this.pressed ? fastest / 0.6 : -fastest / 0.3) * dt
    // Slows into place instead of stopping dead.
    this.speed = Math.max(0, Math.min(this.speed, fastest * Math.min(1, 0.12 + (1 - this.share) * 5)))
    this.share = Math.min(1, this.share + this.speed * dt)
    if (this.done) this.finish()
    return this.share !== before
  }
}

// A cabin that was swinging before anyone came near. It stops at the first
// touch and never moves by itself again.
export const swingPeriod = 2.8
const widest = 0.13, settling = 0.12
export class Swing {
  angle = widest
  touched = false
  private time = 0
  private reach = widest

  touch() { this.touched = true }
  rest() { Object.assign(this, { touched: true, reach: 0, angle: 0 }) }

  // Returns 1 or -1 when it turns back at either end, otherwise 0.
  step(dt: number) {
    if (!this.reach) return 0
    const side = (t: number) => Math.floor(t / swingPeriod * 2)
    const before = this.time
    this.time += dt
    if (this.touched) {
      this.reach *= Math.exp(-dt / settling)
      if (this.reach < 1e-3) this.reach = 0
    }
    this.angle = this.reach * Math.cos(this.time / swingPeriod * 2 * Math.PI)
    if (this.touched || side(before) === side(this.time)) return 0
    return side(this.time) % 2 ? -1 : 1
  }
}

// An arm that has been holding something up. The fingers open first, then it
// drops, swings a little and hangs still for good.
const opening = 0.45, weight = 34, drag = 3.2
export class Fall {
  // 1 while held up, 0 when hanging. Swings slightly past.
  lift = 1
  grip = 1
  resting = false
  private speed = 0
  private landed = false

  rest() { Object.assign(this, { lift: 0, grip: 0, speed: 0, resting: true, landed: true }) }

  // Returns whether it has just reached the bottom.
  step(dt: number) {
    if (this.resting) return false
    this.grip = Math.max(0, this.grip - dt / opening)
    if (this.grip) return false
    this.speed -= (weight * this.lift + drag * this.speed) * dt
    this.lift += this.speed * dt
    if (Math.abs(this.lift) < 2e-3 && Math.abs(this.speed) < 0.02) this.rest()
    if (this.landed || this.lift > 0) return false
    return this.landed = true
  }
}
