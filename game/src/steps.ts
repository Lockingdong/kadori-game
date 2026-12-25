// Turns distance walked into footfalls, so steps always agree with what the
// player does: none against a wall, more in a hurry, one to come to rest.
const walking = 0.68, hurrying = 0.92
const restAfter = 0.08

export class Steps {
  private since = 0
  private still = Infinity
  private beat = 0.4

  reset() {
    this.since = 0
    this.still = Infinity
  }

  // Seconds between steps when a foot lands now, otherwise 0.
  step(distance: number, seconds: number, running: boolean) {
    const stride = running ? hurrying : walking
    if (distance < 1e-4) {
      const before = this.still
      this.still += seconds
      if (before >= restAfter || this.still < restAfter) return 0
      // The other foot is put down, unless it had hardly left the ground.
      const rest = this.since > 0.2
      this.since = 0
      return rest ? this.beat : 0
    }
    // The first step from rest is a short one.
    if (this.still >= restAfter) this.since = stride * 0.6
    this.still = 0
    this.since += distance
    if (this.since < stride) return 0
    this.since -= stride
    this.beat = Math.max(0.25, Math.min(0.7, stride * seconds / distance))
    return this.beat
  }
}
