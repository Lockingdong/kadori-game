// The promise remembered at the entrance. Timed by play, so a pause holds it.
export const promise = '要是走散了，就到出口鐵門邊等我。'
const rise = 1, hold = 6, end = 8

export class Recall {
  private elapsed = Infinity
  get active() { return this.elapsed < end }
  get caption() { return this.elapsed < hold ? promise : '' }
  // How much of the old colour is back.
  get colour() {
    if (!this.active) return 0
    return this.elapsed < hold ? Math.min(1, this.elapsed / rise) : (end - this.elapsed) / (end - hold)
  }
  start() { this.elapsed = 0 }
  stop() { this.elapsed = Infinity }
  step(seconds: number) { this.elapsed += seconds }
}

// What can be made out of the noise while the ticket is held up.
export function murmur(closeness: number) {
  return closeness > 0.75 ? '……走散了……鐵門……' : '［雜訊裡好像有人說話］'
}
