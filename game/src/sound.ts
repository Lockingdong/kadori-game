import { chimeTime, schedule, spoken, type Broadcast } from './broadcast'
import { deposit } from './gates'

const windLevel = 0.22

// The audio clock stops on suspension, keeping captions aligned across pauses.
export class ParkSound {
  private context = new AudioContext()
  private output = this.context.createGain()
  private startTime?: number

  private active = false
  private generation = 0

  // The wind waits until the announcement on waking up is over.
  constructor(interrupted: () => void, private windAt: number) {
    this.context.onstatechange = () => {
      if (this.active && this.context.state !== 'running') interrupted()
    }
    this.output.connect(this.context.destination)
  }

  private memory?: { noise: GainNode; voice: GainNode; tone: BiquadFilterNode }
  private melody?: GainNode
  private speaker?: GainNode
  private hiss?: AudioBuffer
  private wind?: GainNode
  private quiet = false
  private gears?: GainNode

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
    this.speaker?.disconnect()
    this.melody = this.speaker = undefined
  }

  // A park loudspeaker: the chime, then something like speech. The words are
  // in the captions, and the same sentence always makes the same sound. A
  // licensed recording only has to replace this.
  announce(broadcast: Broadcast) {
    const { lines, chime, doubled } = broadcast
    const ctx = this.context
    this.hush()
    const now = ctx.currentTime + 0.05
    const { starts, end } = schedule(broadcast)
    const speaker = this.speaker = ctx.createGain()
    const echo = ctx.createDelay(1), again = ctx.createGain()
    echo.delayTime.value = 0.21
    again.gain.value = 0.28
    speaker.connect(this.output)
    speaker.connect(echo).connect(again).connect(this.output)

    // Three descending notes.
    for (const [i, hz] of (chime ? [659, 494, 392] : []).entries())
      this.ring(speaker, hz, now + i * 0.65, 0.14, Math.min(1.6, chimeTime))

    this.speak(speaker, lines, starts, now, end, 205, 0.3)
    if (doubled) this.speak(speaker, lines, starts, now + 0.5, end, 158, 0.17)
  }

  private speak(to: AudioNode, lines: string[], starts: number[], now: number, end: number, pitch: number, level: number) {
    const ctx = this.context
    const throat = ctx.createOscillator()
    throat.type = 'sawtooth'
    const mouth = ctx.createBiquadFilter()
    mouth.type = 'bandpass'
    mouth.Q.value = 1.4
    const voice = ctx.createGain()
    voice.gain.setValueAtTime(0, now)
    lines.forEach((text, i) => {
      for (const { at, code } of spoken(text).syllables) {
        const t = now + starts[i] + at
        throat.frequency.setValueAtTime(pitch + code % 7 * 9, t)
        mouth.frequency.setValueAtTime(600 + code % 11 * 110, t)
        voice.gain.setValueAtTime(0, t)
        voice.gain.linearRampToValueAtTime(level, t + 0.04)
        voice.gain.linearRampToValueAtTime(level / 15, t + 0.19)
        voice.gain.linearRampToValueAtTime(0, t + 0.215)
      }
    })
    throat.connect(mouth).connect(voice).connect(to)
    throat.start(now)
    throat.stop(now + end)
  }

  private ring(to: AudioNode, hz: number, t: number, level: number, length: number, type: OscillatorType = 'sine') {
    const tone = this.context.createOscillator()
    const envelope = this.context.createGain()
    tone.type = type
    tone.frequency.value = hz
    envelope.gain.setValueAtTime(0, t)
    envelope.gain.linearRampToValueAtTime(level, t + Math.min(0.025, length / 8))
    envelope.gain.exponentialRampToValueAtTime(0.0001, t + length)
    tone.connect(envelope).connect(to)
    tone.start(t)
    tone.stop(t + length)
  }

  private scrape(hz: number, t: number, level: number, length: number) {
    if (!this.hiss) return
    const noise = this.context.createBufferSource()
    noise.buffer = this.hiss
    const band = this.context.createBiquadFilter()
    band.type = 'bandpass'
    band.frequency.value = hz
    const envelope = this.context.createGain()
    envelope.gain.setValueAtTime(0, t)
    envelope.gain.linearRampToValueAtTime(level, t + length * 0.15)
    envelope.gain.linearRampToValueAtTime(0, t + length)
    noise.connect(band).connect(envelope).connect(this.output)
    noise.start(t)
    noise.stop(t + length)
  }

  private clack(t: number, level = 1) {
    this.scrape(1800, t, 0.5 * level, 0.06)
    this.ring(this.output, 170, t, 0.2 * level, 0.16, 'square')
    this.ring(this.output, 1240, t, 0.05 * level, 0.3)
  }

  // Paper, the flap, then old hinges, in step with the gate.
  deposit() {
    const now = this.context.currentTime
    this.scrape(3200, now, 0.16, deposit.flap)
    this.clack(now + deposit.shut)
    const from = now + deposit.gate, to = now + deposit.end
    this.scrape(700, from, 0.2, to - from)
    const hinge = this.context.createOscillator()
    hinge.type = 'sawtooth'
    const band = this.context.createBiquadFilter()
    band.type = 'bandpass'
    band.frequency.value = 900
    band.Q.value = 5
    const level = this.context.createGain()
    level.gain.setValueAtTime(0, from)
    level.gain.linearRampToValueAtTime(0.14, from + 0.2)
    level.gain.setValueAtTime(0.14, to - 0.3)
    level.gain.linearRampToValueAtTime(0, to)
    hinge.frequency.setValueAtTime(120, from)
    for (let i = 1; i <= 10; i++)
      hinge.frequency.linearRampToValueAtTime(120 + i * 7 + (i % 2 ? 34 : -12), from + i / 10 * (to - from))
    hinge.connect(band).connect(level).connect(this.output)
    hinge.start(from)
    hinge.stop(to)
    this.ring(this.output, 96, to, 0.2, 0.5, 'triangle')
  }

  // The flap of the ticket box, one clack from the direction of the exit.
  flap() { this.clack(this.context.currentTime + 0.05, 0.45) }

  // Heard from the top of the climb, so it is faint.
  sideGate() {
    const now = this.context.currentTime
    this.scrape(1500, now, 0.12, 0.08)
    this.scrape(700, now + 0.15, 0.1, 0.9)
    this.ring(this.output, 96, now + 1.05, 0.13, 0.6, 'triangle')
  }

  // A small dynamo and its gears, for as long as the crank turns.
  crank(on: boolean) {
    if (!this.hiss || (!on && !this.gears)) return
    const ctx = this.context
    if (!this.gears) {
      const whirr = ctx.createBufferSource()
      whirr.buffer = this.hiss
      whirr.loop = true
      const band = ctx.createBiquadFilter()
      band.type = 'bandpass'
      band.frequency.value = 1300
      band.Q.value = 2
      const teeth = ctx.createGain()
      teeth.gain.value = 0.5
      const beat = ctx.createOscillator()
      beat.type = 'square'
      beat.frequency.value = 17
      const depth = ctx.createGain()
      depth.gain.value = 0.45
      beat.connect(depth).connect(teeth.gain)
      this.gears = ctx.createGain()
      this.gears.gain.value = 0
      whirr.connect(band).connect(teeth).connect(this.gears).connect(this.output)
      whirr.start()
      beat.start()
    }
    this.gears.gain.setTargetAtTime(on ? 0.3 : 0, ctx.currentTime, 0.06)
  }

  // Loose wire stirring behind the dummy. Quiet, never a jolt.
  wire() {
    const now = this.context.currentTime
    for (const [at, level] of [[0.2, 0.06], [0.95, 0.09], [1.2, 0.05]]) {
      this.scrape(3400, now + at, level, 0.22)
      this.ring(this.output, 1750, now + at, level / 5, 0.5)
    }
  }

  cloth() { this.scrape(900, this.context.currentTime, 0.14, 1.3) }

  refuse() {
    const now = this.context.currentTime
    for (const at of [0.22, 0.67]) {
      this.scrape(1200, now + at, 0.3, 0.05)
      this.ring(this.output, 130, now + at, 0.16, 0.12, 'triangle')
    }
  }

  // The wind dies down while time stands at 04:52, then comes back.
  still(on: boolean) {
    this.quiet = on
    this.wind?.gain.setTargetAtTime(on ? 0 : windLevel, this.context.currentTime, on ? 0.6 : 1.2)
  }

  // Far off and slow to rise, so it never startles. The window frames answer.
  thunder() {
    const ctx = this.context
    if (!this.hiss) return
    const now = ctx.currentTime
    const roll = ctx.createBufferSource()
    roll.buffer = this.hiss
    const low = ctx.createBiquadFilter()
    low.type = 'lowpass'
    low.frequency.setValueAtTime(150, now)
    low.frequency.linearRampToValueAtTime(60, now + 4)
    const level = ctx.createGain()
    level.gain.setValueAtTime(0, now)
    for (const [at, gain] of [[0.5, 1.1], [1, 0.5], [1.5, 0.9], [2.3, 0.4], [4, 0]])
      level.gain.linearRampToValueAtTime(gain, now + at)
    roll.connect(low).connect(level).connect(this.output)
    roll.start(now)
    roll.stop(now + 4)
    for (let i = 0; i < 7; i++) this.scrape(2100, now + 0.6 + i * 0.13, 0.07 * (1 - i / 8), 0.05)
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

    const buffer = ctx.createBuffer(1, ctx.sampleRate * 6, ctx.sampleRate)
    const samples = buffer.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    this.hiss = buffer
    const wind = ctx.createBufferSource()
    wind.buffer = buffer
    wind.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 420
    const level = this.wind = ctx.createGain()
    level.gain.value = this.quiet ? 0 : windLevel
    wind.connect(filter).connect(level).connect(this.output)
    wind.start(this.startTime + this.windAt)
    this.remember(buffer)
  }

  caption() {
    if (this.startTime === undefined) return ''
    const elapsed = this.context.currentTime - this.startTime
    return elapsed >= this.windAt && elapsed < this.windAt + 4 ? '［風聲掠過摩天輪］' : ''
  }
}
