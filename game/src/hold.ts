// A control that has to be held. Letting go loses ground slowly and never fails.
export class Hold {
  private down = false
  // From 0 to 1. Once full it stays full until reset.
  value = 0

  constructor(private seconds: number) {}

  get pressed() { return this.down }
  get full() { return this.value >= 1 }

  press() { this.down = true }
  release() { this.down = false }
  reset() {
    this.down = false
    this.value = 0
  }

  // Returns whether anything moved.
  step(seconds: number) {
    if (this.full || (!this.down && !this.value)) return false
    const change = this.down ? seconds / this.seconds : -seconds / this.seconds / 2
    this.value = Math.max(0, Math.min(1, this.value + change))
    if (this.full) this.down = false
    return true
  }
}
