import { allGone, drawLoop, heardAfter, layers, loopSeconds, windAfter, type Layer, type Loop } from './ambience'
import { swingTime } from './gates'
import type { Heard } from './ride'
import { kinds, placeOf, type Clip, type Tape, type Tapes } from './tapes'

const windLevel = 0.22
const lifeLevel: Record<Layer, number> = { frogs: 0.075, insects: 0.022, road: 0.22, cord: 0.028, leaves: 0.05 }
const birdLevel = 0.035
// How much louder a recording has to be than what stands in for it.
const trims = { wind: 0.95, frogs: 1.3, insects: 1.7, leaves: 1.6, birds: 3 }
type Bed = keyof typeof trims

export type Floor = 'stone' | 'grass' | 'metal'

// The audio clock stops on suspension, keeping captions aligned across pauses.
export class ParkSound {
  private context = new AudioContext()
  private output = this.context.createGain()
  private startTime?: number

  private active = false
  private generation = 0

  constructor(tapes: Tapes, interrupted: () => void) {
    this.context.onstatechange = () => {
      if (this.active && this.context.state !== 'running') interrupted()
    }
    this.output.connect(this.context.destination)
    tapes.play(async (name, raw) => {
      try {
        this.tapes.set(name, await this.context.decodeAudioData(raw))
      } catch (error) {
        return console.warn(`音效 ${name} 無法解碼，改用合成音。`, error)
      }
      this.standins.get(name)?.()
      this.standins.delete(name)
    })
  }

  private tapes = new Map<Tape, AudioBuffer>()
  // Swaps what has been playing until its recording came.
  private standins = new Map<Tape, () => void>()

  // One short sound. Returns whether there is a recording of it.
  private clip(name: Clip, t: number, level: number, { rate = 1, to = this.output as AudioNode, below = 0 } = {}) {
    const buffer = this.tapes.get('effects')
    if (!buffer) return false
    const [from, length] = placeOf(name), source = this.context.createBufferSource(), gain = this.context.createGain()
    source.buffer = buffer
    source.playbackRate.value = rate
    gain.gain.value = level
    if (below) {
      const dull = this.context.createBiquadFilter()
      dull.type = 'lowpass'
      dull.frequency.value = below
      source.connect(dull).connect(gain).connect(to)
    } else source.connect(gain).connect(to)
    // A decoder may leave a little silence in front.
    source.start(t, from, length + 0.08)
    return true
  }

  private last = new Map<string, Clip>()
  // Never the same one twice in a row.
  private oneOf(kind: string) {
    const all = kinds(kind).filter(name => name !== this.last.get(kind))
    const name = all[Math.floor(Math.random() * all.length)]
    this.last.set(kind, name)
    return name
  }

  // Goes round without a seam. Both ends are repeated on the outside.
  private round(name: Exclude<Tape, 'effects'>, to: AudioNode) {
    const buffer = this.tapes.get(name)
    if (!buffer) return
    const [from, length] = placeOf(name), source = this.context.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.loopStart = from
    source.loopEnd = from + length
    source.connect(to)
    source.start(0, from + Math.random() * length)
    return source
  }

  // The recording if it is here, or something like it until it is.
  private feed(name: Bed, to: AudioNode, like: () => AudioScheduledSourceNode) {
    const trim = this.context.createGain()
    trim.gain.value = trims[name]
    trim.connect(to)
    if (this.round(name, trim)) return
    const standin = like()
    this.standins.set(name, () => {
      standin.stop()
      this.round(name, trim)
    })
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

  private scrape(hz: number, t: number, level: number, length: number, to: AudioNode = this.output) {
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
    noise.connect(band).connect(envelope).connect(to)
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
    if (this.clip('bolt', from, 0.5)) {
      this.clip('gate', from + 0.1, 0.55, { rate: 0.94 })
      this.clip('slam', to, 0.5, { rate: 0.8 })
      return
    }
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
    if (this.clip('bolt', now, 0.13, { below: 2600 })) {
      this.clip('hinge', now + 0.15, 0.13, { below: 1800, rate: 1.05 })
      this.clip('slam', now + 1.45, 0.18, { below: 900 })
      return
    }
    this.scrape(1500, now, 0.12, 0.08)
    this.scrape(700, now + 0.15, 0.1, 0.9)
    this.ring(this.output, 96, now + 1.05, 0.13, 0.6, 'triangle')
  }

  private behind?: { panner: PannerNode; dull: BiquadFilterNode }
  private rides = new Map<string, { level: GainNode; panner: PannerNode; groan: (share: number, pitch: number) => void }>()

  private place() {
    const panner = this.context.createPanner()
    panner.panningModel = 'HRTF'
    // Loudness is set by hand, so only the direction comes from here.
    panner.rolloffFactor = 0
    panner.connect(this.output)
    return panner
  }

  // One small shoe on paving, in the weeds or on the steel mesh.
  private foot(to: AudioNode, t: number, floor: Floor, level: number) {
    const ctx = this.context, metal = floor === 'metal'
    // Light feet, so a little quicker than they were recorded.
    const rate = 1.03 + Math.random() * 0.12, soft = 0.85 + Math.random() * 0.3
    if (this.clip(this.oneOf(floor === 'grass' ? 'grass' : 'stone'), t, level * soft * { stone: 2.1, grass: 1.4, metal: 1.3 }[floor], { to, rate })) {
      if (metal) this.clip(this.oneOf('mesh'), t, level * soft, { to, rate: rate * 0.8 })
      return
    }
    // Heel, scuff, toe.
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
  step(floor: Floor, follower?: { delay: number; back: number }) {
    const now = this.context.currentTime + 0.01
    this.foot(this.output, now, floor, 0.3)
    if (follower) this.follow(floor, now + follower.delay, follower.back)
  }

  // The one step nobody took, a little nearer than the last.
  another(floor: Floor, back: number) {
    this.follow(floor, this.context.currentTime + 0.01, back)
  }

  private follow(floor: Floor, t: number, back: number) {
    if (!this.behind) {
      const dull = this.context.createBiquadFilter()
      dull.type = 'lowpass'
      dull.frequency.value = 2600
      const panner = this.place()
      dull.connect(panner)
      this.behind = { panner, dull }
    }
    const { panner, dull } = this.behind
    panner.positionX.setValueAtTime((Math.random() - 0.5) * 0.7, t)
    panner.positionY.setValueAtTime(-1.1, t)
    panner.positionZ.setValueAtTime(back, t)
    this.foot(dull, t, floor, 0.42 / back ** 0.6)
  }

  private saw(to: AudioNode) {
    const ctx = this.context
    const creak = ctx.createOscillator(), wood = ctx.createBiquadFilter(), groan = ctx.createGain()
    creak.type = 'sawtooth'
    wood.type = 'bandpass'
    wood.frequency.value = 760
    wood.Q.value = 6
    groan.gain.value = 0.14
    const beat = ctx.createOscillator(), depth = ctx.createGain()
    depth.gain.value = 0.14
    beat.connect(depth).connect(groan.gain)
    creak.connect(wood).connect(groan).connect(to)
    creak.start()
    beat.start()
    return (share: number, pitch: number) => {
      creak.frequency.setTargetAtTime((58 + 40 * share) * pitch, ctx.currentTime, 0.1)
      beat.frequency.setTargetAtTime(0.35 + 1.5 * share, ctx.currentTime, 0.1)
    }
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
      // The chains of a swing, or else a saw through wood.
      const chains = ctx.createGain()
      chains.gain.value = 0.55
      chains.connect(level)
      const swing = this.round('swing', chains)
      let groan: (share: number, pitch: number) => void
      if (swing) groan = (share, pitch) => swing.playbackRate.setTargetAtTime((0.5 + 0.45 * share) * Math.sqrt(pitch), ctx.currentTime, 0.1)
      else groan = this.saw(level)
      this.rides.set(name, ride = { level, panner, groan })
    }
    const now = ctx.currentTime, { level, panner, groan } = ride
    const share = Math.min(1, speed / 0.5)
    level.gain.setTargetAtTime(0.7 * share ** 0.6 * Math.min(1, 9 / away), now, 0.08)
    groan(share, pitch)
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
    if (this.clip('creak', now, 0.5 * Math.min(1, 5 / away) ** 1.3, { to: panner, rate: 0.85 + Math.random() * 0.2 })) {
      setTimeout(() => panner.disconnect(), 4000)
      return
    }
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
  halt() {
    const now = this.context.currentTime
    if (this.clip('stop', now, 0.4)) this.clip('slam', now, 0.16, { rate: 0.7, below: 1500 })
    else this.clack(now, 0.4)
  }

  // Rusted runners that will not give, then give.
  rattle(gave: boolean) {
    const now = this.context.currentTime
    if (this.clip(gave ? 'drawer' : this.oneOf('stuck'), now, gave ? 0.5 : 0.35)) return
    this.scrape(gave ? 1300 : 2100, now, gave ? 0.26 : 0.12, gave ? 0.4 : 0.09)
    this.ring(this.output, 320, now, 0.05, 0.1, 'square')
    if (gave) this.ring(this.output, 130, now + 0.34, 0.16, 0.3, 'triangle')
  }

  // A heavy sheet running down off the frame. The only thing to be heard.
  slide({ right, ahead }: Heard) {
    const now = this.context.currentTime, panner = this.place()
    panner.positionX.value = right
    panner.positionZ.value = -ahead
    this.scrape(1500, now, 0.09, 0.5, panner)
    this.scrape(900, now + 0.35, 0.28, 1.2, panner)
    this.scrape(260, now + 1.15, 0.42, 0.55, panner)
    setTimeout(() => panner.disconnect(), 6000)
  }

  // A light, hollow hand against a hollow body, close by.
  knock() {
    const now = this.context.currentTime
    for (const [at, level] of [[0, 0.16], [0.34, 0.05]]) {
      if (this.clip('knock', now + at, level * 2)) continue
      this.ring(this.output, 205, now + at, level, 0.12, 'triangle')
      this.scrape(620, now + at, level * 0.8, 0.05)
    }
  }

  paper() {
    const now = this.context.currentTime
    if (!this.clip(this.oneOf('paper'), now, 0.4)) this.scrape(3200, now, 0.14, 0.35)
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
    const noise = (type: BiquadFilterType, hz: number, to: AudioNode) => {
      const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter()
      source.buffer = buffer
      source.loop = true
      filter.type = type
      filter.frequency.value = hz
      source.connect(filter).connect(to)
      source.start(0, Math.random() * 5)
      return source
    }
    // Comes up slowly, which also covers the change to the recordings.
    const bed = ctx.createGain(), life = ctx.createGain(), air = ctx.createGain(), wind = ctx.createGain()
    bed.gain.setValueAtTime(0, ctx.currentTime)
    bed.gain.linearRampToValueAtTime(1, ctx.currentTime + 2.5)
    bed.connect(this.output)
    life.connect(bed)
    wind.connect(air).connect(bed)
    this.feed('wind', wind, () => noise('lowpass', 420, wind))
    const drawn = (name: Loop, to: AudioNode) => {
      const loop = ctx.createBuffer(1, ctx.sampleRate * loopSeconds, ctx.sampleRate), source = ctx.createBufferSource()
      drawLoop(name, loop.getChannelData(0), ctx.sampleRate)
      source.buffer = loop
      source.loop = true
      source.connect(to)
      source.start()
      return source
    }
    const gains = {} as Record<Layer, GainNode>
    for (const { name } of layers) {
      const gain = gains[name] = ctx.createGain()
      gain.connect(life)
      if (name === 'road') noise('lowpass', 110, gain)
      else if (name === 'leaves') {
        // Comes and goes in slow gusts.
        const gust = ctx.createGain(), slow = ctx.createOscillator(), depth = ctx.createGain()
        gust.gain.value = 0.6
        depth.gain.value = 0.4
        slow.frequency.value = 0.13
        slow.connect(depth).connect(gust.gain)
        slow.start()
        gust.connect(gain)
        this.feed('leaves', gust, () => noise('bandpass', 3400, gust))
      } else if (name === 'cord') drawn(name, gain)
      else this.feed(name, gain, () => drawn(name, gain))
    }
    const birds = ctx.createGain()
    birds.connect(life)
    birds.gain.value = 0
    this.feed('birds', birds, () => drawn('birds', birds))
    this.night = { life, air, wind, gains, birds }
    this.wake(this.awake, 0)
    this.thin(this.found, 0)
    this.surround(this.open)
  }

  private night?: { life: GainNode; air: GainNode; wind: GainNode; birds: GainNode; gains: Record<Layer, GainNode> }
  private found = 0
  private open = { life: 1, wind: 1 }
  private lost = { text: '', from: 0 }

  // One layer fewer for every piece. Nothing is cut off short.
  thin(found: number, seconds: number) {
    const fewer = found > this.found
    this.found = found
    if (!this.night) return
    const now = this.context.currentTime, left = heardAfter(found)
    this.lost = { text: seconds && fewer ? layers[found - 1]?.gone ?? allGone : '', from: now + seconds * 0.5 }
    const fade = ({ gain }: GainNode, to: number) => {
      const from = gain.value
      gain.cancelScheduledValues(now)
      gain.setValueAtTime(from, now)
      gain.linearRampToValueAtTime(to, now + Math.max(0.05, seconds))
    }
    for (const { name } of layers) fade(this.night.gains[name], left.includes(name) ? lifeLevel[name] : 0)
    fade(this.night.wind, windLevel * windAfter(found))
  }

  private awake = false
  // The first birds, once the way out is open.
  wake(on: boolean, seconds: number) {
    this.awake = on
    if (!this.night) return
    const now = this.context.currentTime, { gain } = this.night.birds
    gain.cancelScheduledValues(now)
    gain.setTargetAtTime(on ? birdLevel : 0, now, Math.max(0.01, seconds / 3))
  }

  private truck?: { level: GainNode; stop: (at?: number) => void }
  // The machines that will take the park down. From far off to close by.
  approach(seconds: number) {
    this.leave(0)
    const ctx = this.context, now = ctx.currentTime
    const level = ctx.createGain(), far = ctx.createBiquadFilter(), sources: AudioScheduledSourceNode[] = []
    far.type = 'lowpass'
    far.frequency.setValueAtTime(110, now)
    far.frequency.exponentialRampToValueAtTime(620, now + seconds)
    level.gain.setValueAtTime(0.004, now)
    level.gain.exponentialRampToValueAtTime(0.3, now + seconds)
    far.connect(level).connect(this.output)
    // An excavator on its tracks, over an engine that is felt more than heard.
    const tracks = ctx.createGain()
    tracks.gain.value = 3.6
    tracks.connect(far)
    const machine = this.round('truck', tracks)
    if (machine) sources.push(machine)
    for (const [hz, share] of machine ? [[41, 0.22]] : [[41, 0.5], [61.5, 0.3], [83, 0.18]]) {
      const engine = ctx.createOscillator(), gain = ctx.createGain()
      engine.type = 'sawtooth'
      engine.frequency.setValueAtTime(hz, now)
      engine.frequency.linearRampToValueAtTime(hz * 1.12, now + seconds)
      gain.gain.value = share
      engine.connect(gain).connect(far)
      sources.push(engine)
    }
    if (this.hiss && !machine) {
      const tracks = ctx.createBufferSource(), gain = ctx.createGain()
      tracks.buffer = this.hiss
      tracks.loop = true
      gain.gain.value = 0.35
      tracks.connect(gain).connect(far)
      sources.push(tracks)
    }
    for (const source of sources) if (source !== machine) source.start(now)
    this.truck = { level, stop: at => sources.forEach(source => source.stop(at)) }
  }
  leave(seconds: number) {
    const { truck } = this
    if (!truck) return
    this.truck = undefined
    if (!seconds) return truck.stop()
    const now = this.context.currentTime, { gain } = truck.level, at = gain.value
    gain.cancelScheduledValues(now)
    gain.setValueAtTime(at, now)
    gain.linearRampToValueAtTime(0, now + seconds)
    truck.stop(now + seconds)
  }

  // How much of the night reaches the listener.
  surround(open: { life: number; wind: number }) {
    this.open = open
    if (!this.night) return
    const now = this.context.currentTime
    this.night.life.gain.setTargetAtTime(open.life, now, 0.4)
    this.night.air.gain.setTargetAtTime(open.wind, now, 0.4)
  }

  caption() {
    if (this.startTime === undefined) return ''
    const now = this.context.currentTime, { text, from } = this.lost
    if (text && now >= from && now < from + 4) return text
    return windAfter(this.found) && now - this.startTime < 4 ? '［風聲掠過摩天輪］' : ''
  }
}
