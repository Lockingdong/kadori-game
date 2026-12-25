// The carousel as a heavy thing to push. It never loses ground, and once the
// piece has been taken it goes round once more by itself.
export const half = Math.PI
const push = 0.35, drag = 0.3, fastest = 0.5
const pause = 1.4
// One slow turn: gathers speed, runs, then takes its time to stop.
const gather = 3, turn = 18, settle = 5
const cruise = 2 * Math.PI / (turn - (gather + settle) / 2)

function aloneAt(t: number) {
  if (t <= 0) return 0
  if (t < gather) return cruise * t * t / gather / 2
  if (t < turn - settle) return cruise * (t - gather / 2)
  const left = Math.max(0, turn - t)
  return 2 * Math.PI - cruise * left * left / settle / 2
}

export class Turntable {
  angle = 0
  speed = 0
  pressed = false
  // pushing until half way, ready to take from, turning alone, then still.
  state: 'pushing' | 'ready' | 'alone' | 'still' = 'pushing'
  private time = 0

  get share() { return Math.min(1, this.angle / half) }
  // Actually moving by itself, not just about to.
  get haunted() { return this.state === 'alone' && this.time > pause }

  take() {
    if (this.state !== 'ready') return false
    this.state = 'alone'
    this.time = 0
    return true
  }

  // As found when the piece was taken earlier.
  rest() {
    this.angle = 3 * half
    this.state = 'still'
  }

  // Returns whether it moved.
  step(seconds: number) {
    const before = this.angle
    if (this.state === 'pushing') {
      const left = half - this.angle
      this.speed = this.pressed ? this.speed + push * seconds : this.speed - drag * seconds
      // Slows into place instead of stopping dead.
      this.speed = Math.max(0, Math.min(this.speed, fastest, Math.sqrt(2 * drag * left) + 0.02))
      this.angle = Math.min(half, this.angle + this.speed * seconds)
      if (this.angle === half) {
        this.speed = 0
        this.pressed = false
        this.state = 'ready'
      }
    } else if (this.state === 'alone') {
      this.time += seconds
      this.angle = half + aloneAt(this.time - pause)
      this.speed = seconds > 0 ? (this.angle - before) / seconds : 0
      if (this.time >= pause + turn) {
        this.angle = 3 * half
        this.speed = 0
        this.state = 'still'
      }
    }
    return this.angle !== before
  }
}
