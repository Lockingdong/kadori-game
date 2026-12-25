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
