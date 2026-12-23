// What the child remembers once all three clues are known. Timed by play, so a
// pause holds it. Drawn by vision.ts. Wording follows docs/story.md.
export const beats = {
  poster: 3.8, opening: 7.4, photo: 11.2, closer: 13.4, wrist: 14.6, alone: 17.4, mirror: 23, ticket: 28.6,
  letter: 35.4, hush: 40.6, clank: 42.2, end: 42.8,
}
const skipAfter = 1.5
const texts = [
  '翌日 04:52',
  '民國 79 年（1990 年）',
  '8 歲',
  '2005 年，台中大空 · 23:00',
  '你可以不用再等了。',
]

// 0 before `from` and after `to`, 1 in between.
function during(t: number, from: number, to: number, edge = 0.8) {
  return Math.max(0, Math.min(1, (t - from) / edge, (to - t) / edge))
}
const rise = (t: number, from: number, to: number) => {
  const x = Math.max(0, Math.min(1, (t - from) / (to - from)))
  return x * x * (3 - 2 * x)
}

export type TruthEvents = {
  ticket: () => void
  // The flap by the exit. Heard once, never when looking back.
  clank: () => void
  done: (again: boolean) => void
}

export class Truth {
  private time = Infinity
  private again = false

  constructor(private events: TruthEvents) {}

  get active() { return this.time < beats.end }
  get skippable() { return this.time >= skipAfter && this.time < beats.hush }

  start(again = false) {
    this.again = again
    this.time = 0
  }
  stop() { this.time = Infinity }

  // Straight to the quiet at the end, so the way out is still heard opening.
  skip() {
    if (!this.skippable) return false
    this.time = beats.hush
    return true
  }

  step(seconds: number) {
    if (!this.active) return
    const before = this.time
    this.time += seconds
    const passed = (at: number) => before < at && this.time >= at
    if (passed(beats.ticket)) this.events.ticket()
    if (passed(beats.clank) && !this.again) this.events.clank()
    if (!this.active) this.events.done(this.again)
  }

  // How much of the office is covered.
  get dark() {
    const t = this.time
    if (!this.active) return 0
    if (this.mirror) return 1 - during(t, beats.mirror, beats.ticket, 1.1)
    return Math.min(rise(t, 0.4, beats.poster), 1 - rise(t, beats.hush, beats.clank))
  }

  get lines() {
    const t = this.time
    // The old notice stays behind the hour the night began with.
    const fading = 1 - 0.65 * rise(t, beats.opening, beats.opening + 1)
    const levels = !this.active ? [0, 0, 0, 0, 0] : [
      during(t, 0.2, beats.poster),
      during(t, beats.poster, beats.photo) * fading,
      during(t, beats.poster + 1.2, beats.photo) * fading,
      during(t, beats.opening, beats.photo),
      during(t, beats.letter, beats.hush, 1),
    ]
    return texts.map((text, i) => ({ text, level: levels[i] }))
  }

  get mirror() { return this.time >= beats.mirror && this.time < beats.ticket }
  // Seconds into the mirror, for the light that keeps moving.
  get mirrorTime() { return this.time - beats.mirror }

  get photo() {
    const t = this.time
    return this.active ? Math.min(rise(t, beats.photo, beats.photo + 1), 1 - rise(t, beats.alone, beats.alone + 1.8)) : 0
  }
  get closer() { return rise(this.time, beats.closer, beats.closer + 2) }
  // The child's own arm, raised to the one in the photo.
  get arm() {
    const t = this.time
    return this.active ? Math.min(rise(t, beats.wrist, beats.wrist + 1.4), 1 - rise(t, beats.mirror - 1, beats.mirror)) : 0
  }
}
