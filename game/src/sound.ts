// The audio clock stops on suspension, keeping captions aligned across pauses.
export class ParkSound {
  private context = new AudioContext()
  private output = this.context.createGain()
  private startTime?: number

  private active = false
  private generation = 0

  // The chime belongs to waking up. Resumed games start with the wind.
  constructor(interrupted: () => void, private chime: boolean) {
    this.context.onstatechange = () => {
      if (this.active && this.context.state !== 'running') interrupted()
    }
    this.output.connect(this.context.destination)
  }

  private get windAt() { return this.chime ? 3 : 0 }

  volume(value: number) {
    this.output.gain.value = value / 100
  }

  pause() {
    this.generation++
    this.active = false
    return this.context.suspend()
  }

  async play() {
    const ctx = this.context
    const generation = this.generation
    await ctx.resume()
    if (generation !== this.generation) return
    if (ctx.state !== 'running') return
    this.active = true
    if (this.startTime !== undefined) return
    this.startTime = ctx.currentTime

    // Three descending notes from the park loudspeaker.
    for (const [i, hz] of (this.chime ? [659, 494, 392] : []).entries()) {
      const tone = ctx.createOscillator()
      const envelope = ctx.createGain()
      const t = this.startTime + i * 0.65
      tone.frequency.value = hz
      envelope.gain.setValueAtTime(0, t)
      envelope.gain.linearRampToValueAtTime(0.14, t + 0.025)
      envelope.gain.exponentialRampToValueAtTime(0.0001, t + 1.6)
      tone.connect(envelope).connect(this.output)
      tone.start(t)
      tone.stop(t + 1.6)
    }

    const buffer = ctx.createBuffer(1, ctx.sampleRate * 6, ctx.sampleRate)
    const samples = buffer.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    const wind = ctx.createBufferSource()
    wind.buffer = buffer
    wind.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 420
    const level = ctx.createGain()
    level.gain.value = 0.22
    wind.connect(filter).connect(level).connect(this.output)
    wind.start(this.startTime + this.windAt)
  }

  caption() {
    if (this.startTime === undefined) return ''
    const elapsed = this.context.currentTime - this.startTime
    if (elapsed < this.windAt) return '［園區廣播響起三聲提示音］'
    return elapsed < this.windAt + 4 ? '［風聲掠過摩天輪］' : ''
  }
}
