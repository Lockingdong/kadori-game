import { swingTime } from './gates'
import type { Heard } from './ride'

const windLevel = 0.22

// The audio clock stops on suspension, keeping captions aligned across pauses.
export class ParkSound {
  private context = new AudioContext()
  private output = this.context.createGain()
  private startTime?: number

  private active = false
  private generation = 0

  constructor(interrupted: () => void) {
    this.context.onstatechange = () => {
      if (this.active && this.context.state !== 'running') interrupted()
    }
    this.output.connect(this.context.destination)
  }

  private hiss?: AudioBuffer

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

  // The bolt, then old hinges, in step with the gate.
  gate() {
    const from = this.context.currentTime, to = from + swingTime
    this.clack(from)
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

  // Across the office, so it is faint.
  sideGate() {
    const now = this.context.currentTime
    this.scrape(1500, now, 0.12, 0.08)
    this.scrape(700, now + 0.15, 0.1, 0.9)
    this.ring(this.output, 96, now + 1.05, 0.13, 0.6, 'triangle')
  }

  private behind?: { panner: PannerNode; dull: BiquadFilterNode }
  private rides = new Map<string, { level: GainNode; panner: PannerNode; creak: OscillatorNode; beat: OscillatorNode }>()

  private place() {
    const panner = this.context.createPanner()
    panner.panningModel = 'HRTF'
    // Loudness is set by hand, so only the direction comes from here.
    panner.rolloffFactor = 0
    panner.connect(this.output)
    return panner
  }

  // One small shoe on wet paving or on the steel mesh: heel, scuff, toe.
  private foot(to: AudioNode, t: number, metal: boolean, level: number) {
    const ctx = this.context
    if (!this.hiss) return
    const vary = 0.92 + Math.random() * 0.16
    const heel = ctx.createOscillator(), thud = ctx.createGain()
    heel.frequency.setValueAtTime(150 * vary, t)
    heel.frequency.exponentialRampToValueAtTime(62, t + 0.07)
    thud.gain.setValueAtTime(0, t)
    thud.gain.linearRampToValueAtTime(level, t + 0.004)
    thud.gain.exponentialRampToValueAtTime(0.0001, t + 0.13)
    heel.connect(thud).connect(to)
    heel.start(t)
    heel.stop(t + 0.14)
    for (const [at, hz, share, length] of [[0, 1000, 0.75, 0.06], [0.075, 1900, 0.35, 0.07]]) {
      const grit = ctx.createBufferSource(), band = ctx.createBiquadFilter(), envelope = ctx.createGain()
      grit.buffer = this.hiss
      band.type = 'bandpass'
      band.frequency.value = hz * vary * (metal ? 1.5 : 1)
      band.Q.value = 0.8
      envelope.gain.setValueAtTime(0, t + at)
      envelope.gain.linearRampToValueAtTime(level * share, t + at + 0.006)
      envelope.gain.exponentialRampToValueAtTime(0.0001, t + at + length)
      grit.connect(band).connect(envelope).connect(to)
      grit.start(t + at, Math.random() * 5, length + 0.01)
    }
    if (metal) for (const [hz, share, length] of [[212, 0.4, 0.4], [587, 0.16, 0.3], [1330, 0.05, 0.22]])
      this.ring(to, hz * vary, t, level * share, length)
  }

  // The player's own step, and after `delay` seconds the same shoe again from
  // `back` metres behind. Both are fixed on the audio clock, so a pause keeps
  // them apart by just as much.
  step(metal: boolean, follower?: { delay: number; back: number }) {
    const now = this.context.currentTime + 0.01
    this.foot(this.output, now, metal, 0.3)
    if (!follower) return
    if (!this.behind) {
      const dull = this.context.createBiquadFilter()
      dull.type = 'lowpass'
      dull.frequency.value = 2600
      const panner = this.place()
      dull.connect(panner)
      this.behind = { panner, dull }
    }
    const { panner, dull } = this.behind
    const t = now + follower.delay
    panner.positionX.setValueAtTime((Math.random() - 0.5) * 0.7, t)
    panner.positionY.setValueAtTime(-1.1, t)
    panner.positionZ.setValueAtTime(follower.back, t)
    this.foot(dull, t, metal, 0.42 / follower.back ** 0.6)
  }

  // An old bearing, louder and quicker the faster it turns. Speed is about 0.5
  // at most. Lighter things sound higher.
  bearing(name: string, speed: number, { right, ahead, away }: Heard, pitch = 1) {
    let ride = this.rides.get(name)
    if (!this.hiss || (!speed && !ride)) return
    const ctx = this.context
    if (!ride) {
      const panner = this.place()
      const level = ctx.createGain()
      level.gain.value = 0
      level.connect(panner)
      const rumble = ctx.createBufferSource(), low = ctx.createBiquadFilter(), weight = ctx.createGain()
      rumble.buffer = this.hiss
      rumble.loop = true
      low.type = 'lowpass'
      low.frequency.value = 190
      weight.gain.value = 1.3
      rumble.connect(low).connect(weight).connect(level)
      rumble.start()
      const creak = ctx.createOscillator(), wood = ctx.createBiquadFilter(), groan = ctx.createGain()
      creak.type = 'sawtooth'
      wood.type = 'bandpass'
      wood.frequency.value = 760
      wood.Q.value = 6
      groan.gain.value = 0.14
      const beat = ctx.createOscillator(), depth = ctx.createGain()
      depth.gain.value = 0.14
      beat.connect(depth).connect(groan.gain)
      creak.connect(wood).connect(groan).connect(level)
      creak.start()
      beat.start()
      this.rides.set(name, ride = { level, panner, creak, beat })
    }
    const now = ctx.currentTime, { level, panner, creak, beat } = ride
    const share = Math.min(1, speed / 0.5)
    level.gain.setTargetAtTime(0.7 * share ** 0.6 * Math.min(1, 9 / away), now, 0.08)
    creak.frequency.setTargetAtTime((58 + 40 * share) * pitch, now, 0.1)
    beat.frequency.setTargetAtTime(0.35 + 1.5 * share, now, 0.1)
    for (const [param, value] of [[panner.positionX, right], [panner.positionZ, -ahead]] as const)
      param.setTargetAtTime(value, now, 0.03)
  }

  // A dry joint, once at either end of a swing.
  creak({ right, ahead, away }: Heard) {
    const ctx = this.context, now = ctx.currentTime
    const panner = this.place(), groan = ctx.createOscillator(), dry = ctx.createBiquadFilter(), level = ctx.createGain()
    panner.positionX.value = right
    panner.positionY.value = 1
    panner.positionZ.value = -ahead
    groan.type = 'sawtooth'
    groan.frequency.setValueAtTime(150 + Math.random() * 20, now)
    groan.frequency.linearRampToValueAtTime(205, now + 0.25)
    groan.frequency.linearRampToValueAtTime(135, now + 0.6)
    dry.type = 'bandpass'
    dry.frequency.value = 1150
    dry.Q.value = 7
    level.gain.setValueAtTime(0, now)
    level.gain.linearRampToValueAtTime(0.3 * Math.min(1, 5 / away) ** 1.3, now + 0.12)
    level.gain.linearRampToValueAtTime(0, now + 0.62)
    groan.connect(dry).connect(level).connect(panner)
    groan.start(now)
    groan.stop(now + 0.65)
    groan.onended = () => panner.disconnect()
  }

  // It comes to rest against its stop.
  halt() { this.clack(this.context.currentTime, 0.4) }

  // A light, hollow hand against a hollow body, close by.
  knock() {
    const now = this.context.currentTime
    for (const [at, level] of [[0, 0.16], [0.34, 0.05]]) {
      this.ring(this.output, 205, now + at, level, 0.12, 'triangle')
      this.scrape(620, now + at, level * 0.8, 0.05)
    }
  }

  paper() { this.scrape(3200, this.context.currentTime, 0.14, 0.35) }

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
    const level = ctx.createGain()
    level.gain.value = windLevel
    wind.connect(filter).connect(level).connect(this.output)
    wind.start()
  }

  caption() {
    if (this.startTime === undefined) return ''
    return this.context.currentTime - this.startTime < 4 ? '［風聲掠過摩天輪］' : ''
  }
}
