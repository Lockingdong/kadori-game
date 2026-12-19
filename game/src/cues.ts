type Cue = { at: number; text?: string; run?: () => void }

// Lines and events on the clock of play, so a pause holds them.
export class Cues {
  private cues: Cue[] = []
  private time = 0
  private end = 0
  private next = 0
  text = ''

  get active() { return this.time < this.end }

  start(cues: Cue[], end: number) {
    Object.assign(this, { cues, end, time: 0, next: 0, text: '' })
    this.step(0)
  }

  stop() { this.start([], 0) }

  step(seconds: number) {
    if (!this.active) return
    this.time += seconds
    while (this.next < this.cues.length && this.cues[this.next].at <= this.time) {
      const { text, run } = this.cues[this.next++]
      if (text !== undefined) this.text = text
      run?.()
    }
    if (!this.active) this.text = ''
  }
}
