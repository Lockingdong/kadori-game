// The promise remembered at the entrance. Timed by play, so a pause holds it.
export const promise = '要是走散了，就到出口鐵門邊等我。'
const rise = 1, fall = 2

export class Recall {
  private elapsed = Infinity
  private hold = 0
  private words = ''
  get active() { return this.elapsed < this.hold + fall }
  get caption() { return this.elapsed < this.hold ? this.words : '' }
  // How much of the old colour is back.
  get colour() {
    if (!this.active) return 0
    return this.elapsed < this.hold ? Math.min(1, this.elapsed / rise) : 1 - (this.elapsed - this.hold) / fall
  }
  start(words: string, hold = 6) { Object.assign(this, { words, hold, elapsed: 0 }) }
  stop() { this.elapsed = Infinity }
  step(seconds: number) { this.elapsed += seconds }
}

// What can be made out of the noise while the ticket is held up.
export function murmur(closeness: number, words: string) {
  return closeness > 0.75 ? words : '［雜訊裡好像有人說話］'
}
