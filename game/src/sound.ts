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

  private memory?: { noise: GainNode; voice: GainNode; tone: BiquadFilterNode }
  private melody?: GainNode

  // Something like speech under static. Words are left to the captions until a
  // licensed recording exists.
  private remember(buffer: AudioBuffer) {
    const ctx = this.context
    const hiss = ctx.createBufferSource()
    hiss.buffer = buffer
    hiss.loop = true
    const band = ctx.createBiquadFilter()
    band.type = 'bandpass'
    band.frequency.value = 2200
    band.Q.value = 0.6
    const noise = ctx.createGain()
    noise.gain.value = 0
    hiss.connect(band).connect(noise).connect(this.output)
    hiss.start()

    const throat = ctx.createOscillator()
    throat.type = 'sawtooth'
    throat.frequency.value = 196
    const syllables = ctx.createGain()
    syllables.gain.value = 0.5
    // Uneven beats keep the rise and fall from sounding mechanical.
    for (const [hz, pitch, level] of [[3.1, 9, 0.3], [0.47, 22, 0.2]]) {
      const beat = ctx.createOscillator()
      beat.frequency.value = hz
      for (const [amount, param] of [[pitch, throat.frequency], [level, syllables.gain]] as const) {
        const depth = ctx.createGain()
        depth.gain.value = amount
        beat.connect(depth).connect(param)
      }
      beat.start()
    }
    const tone = ctx.createBiquadFilter()
    tone.type = 'lowpass'
    tone.frequency.value = 240
    const voice = ctx.createGain()
    voice.gain.value = 0
    throat.connect(syllables).connect(tone).connect(voice).connect(this.output)
    throat.start()
    this.memory = { noise, voice, tone }
  }

  // Closeness from 0 to 1 while the ticket is up, otherwise nothing.
  listen(closeness?: number) {
    if (!this.memory) return
    const { noise, voice, tone } = this.memory
    const now = this.context.currentTime
    const up = closeness !== undefined
    const near = closeness ?? 0
    noise.gain.setTargetAtTime(up ? 0.16 * (1 - 0.8 * near) : 0, now, 0.12)
    voice.gain.setTargetAtTime(up ? 0.03 + 0.09 * near : 0, now, 0.12)
    tone.frequency.setTargetAtTime(240 + 1100 * near * near, now, 0.12)
  }

  // Stands for the promise. The ending repeats it by the exit gate.
  promise() {
    const ctx = this.context
    this.hush()
    const melody = this.melody = ctx.createGain()
    const soft = ctx.createBiquadFilter()
    soft.type = 'lowpass'
    soft.frequency.value = 1500
    melody.connect(soft).connect(this.output)
    const notes = [[392, 0], [523, 0.55], [659, 1.1], [587, 2], [523, 2.55], [440, 3.1], [523, 3.9]]
    for (const [hz, at] of notes) for (const [times, level] of [[1, 0.16], [2, 0.035]]) {
      const note = ctx.createOscillator()
      const envelope = ctx.createGain()
      const t = ctx.currentTime + 0.1 + at
      note.type = 'triangle'
      note.frequency.value = hz * times
      envelope.gain.setValueAtTime(0, t)
      envelope.gain.linearRampToValueAtTime(level, t + 0.06)
      envelope.gain.exponentialRampToValueAtTime(0.0001, t + 1.7)
      note.connect(envelope).connect(melody)
      note.start(t)
      note.stop(t + 1.7)
    }
  }

  hush() {
    this.melody?.disconnect()
    this.melody = undefined
  }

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
    this.remember(buffer)
  }

  caption() {
    if (this.startTime === undefined) return ''
    const elapsed = this.context.currentTime - this.startTime
    if (elapsed < this.windAt) return '［園區廣播響起三聲提示音］'
    return elapsed < this.windAt + 4 ? '［風聲掠過摩天輪］' : ''
  }
}
