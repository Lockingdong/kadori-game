// Two lines on black, and nothing else. On the clock of play, so a pause holds it.
const lines = [[0.9, 1.2], [3.4, 1.2]], fadeAt = 6.6, parkAt = 7.8, end = 9.4
const ramp = (t: number, from: number, length: number) => Math.min(1, Math.max(0, (t - from) / length))

export class Opening {
  private element = document.querySelector<HTMLElement>('#opening')!
  private time = end
  // Called once the park can be seen.
  done: () => void = () => {}

  get active() { return this.time < end }

  start() {
    this.time = 0
    this.element.hidden = false
    this.step(0)
  }
  stop() {
    this.time = end
    this.element.hidden = true
  }
  skip() { this.time = Math.max(this.time, fadeAt) }

  step(seconds: number) {
    if (!this.active) return
    this.time += seconds
    const out = 1 - ramp(this.time, fadeAt, 1)
    ;[...this.element.children].forEach((line, i) => {
      (line as HTMLElement).style.opacity = String(ramp(this.time, lines[i][0], lines[i][1]) * out)
    })
    this.element.style.opacity = String(1 - ramp(this.time, parkAt, end - parkAt))
    if (this.active) return
    this.stop()
    this.done()
  }
}
