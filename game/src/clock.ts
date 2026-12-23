import type { LookName } from './daylight'
import type { Hour, Progress } from './progress'

// The hour is shown to the player alone, briefly, when the story reaches it.
// The child's own watch never moves. Which hour it is comes from progress.ts.
const shownFor = 4
const dawnTime = 20

const titleOf = (hour: string) => (hour === '23:00' ? '2005 年，台中大空 · ' : '翌日 ') + hour
const lookOf = (hour: Hour): LookName => hour === '05:00' ? 'dawn' : hour === '05:55' ? 'morning' : 'night'

type Ending = '' | 'leaving' | 'left'

export class Clock {
  private hour: Hour = '23:00'
  private ending: Ending = ''
  private title = ''
  private left = 0
  private waiting = ''
  private still = false

  constructor(
    private sky: { set(look: LookName): void; go(look: LookName, seconds: number): void },
    private hushWind: (on: boolean) => void,
  ) {}

  get text() { return this.left > 0 ? this.title : '' }
  // Counted in play, so a pause holds the fade as well.
  get opacity() { return Math.max(0, Math.min(1, this.left, (shownFor - this.left) / 0.6)) }
  // Time stands at 04:52 until truth.ts is over. Only 05:00 is ever saved.
  get holding() { return this.still }

  private show(hour: string) {
    this.title = titleOf(hour)
    this.left = shownFor
    this.waiting = ''
  }

  private release() {
    this.still = false
    this.hushWind(false)
  }

  // The truth has been seen or skipped.
  dawn() {
    if (!this.still) return
    this.release()
    this.waiting = this.hour
    this.sky.go('dawn', dawnTime)
  }

  // Straight to the saved hour. Nothing that led to it is played again.
  load({ hour }: Progress) {
    this.release()
    this.hour = hour
    this.ending = ''
    this.sky.set(lookOf(hour))
    this.show(hour)
  }

  // `busy` while other words are on screen. A newer hour replaces a waiting one.
  step(seconds: number, { hour }: Progress, ending: Ending, busy: boolean) {
    this.left -= seconds
    if (hour !== this.hour) {
      const before = lookOf(this.hour), look = lookOf(hour)
      this.hour = hour
      if (hour === '05:00') {
        this.left = 0
        this.waiting = ''
        this.still = true
        this.hushWind(true)
      } else {
        if (this.holding) this.release()
        this.waiting = hour
        if (look !== before) this.sky.go(look, dawnTime)
      }
    }
    if (ending !== this.ending) {
      // The ticket brings the day. Only walking out brings the sun.
      if (!this.ending) this.show('06:00')
      if (this.holding) this.release()
      this.sky.go(ending === 'left' ? 'sunrise' : 'day', 5)
      this.ending = ending
    }
    if (this.waiting && !busy && this.left <= 0) this.show(this.waiting)
  }
}
