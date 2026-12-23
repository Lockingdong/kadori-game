import * as T from 'three'
import { paint } from './greybox'

// Every look of the sky and the light that goes with it.
type Look = {
  zenith: number; middle: number; horizon: number; glow: number; fog: number
  beam: number; above: number; below: number; paint: number
  moon: number; sun: number; beamLevel: number; ambientLevel: number
}
const looks = {
  // 23:00 to 04:52. Blue and dim, yet paths, signs and landmarks stay readable.
  night: {
    zenith: 0x0f1a2c, middle: 0x1c2f49, horizon: 0x3c516b, glow: 0x000000, fog: 0x34475e,
    beam: 0xb4c8ee, above: 0x9db4d8, below: 0x5c6b88, paint: 0xa2afc4,
    moon: 1, sun: 0, beamLevel: 1.35, ambientLevel: 1.9,
  },
  // 05:00. The edge of the sky pales.
  dawn: {
    zenith: 0x1f2f48, middle: 0x405673, horizon: 0x90a1b0, glow: 0x544f4e, fog: 0x62748a,
    beam: 0xc3d0e6, above: 0xb0c1da, below: 0x68758c, paint: 0xb0bac9,
    moon: 0.5, sun: 0, beamLevel: 1.35, ambientLevel: 2.1,
  },
  // 05:55. Lighter again under thick cloud, with no sun yet.
  morning: {
    zenith: 0x52657c, middle: 0x7a8b9c, horizon: 0xa3adb5, glow: 0x3f3a38, fog: 0x8b98a5,
    beam: 0xd5dce6, above: 0xc9d2de, below: 0x6f7787, paint: 0xcad0d8,
    moon: 0, sun: 0, beamLevel: 1.4, ambientLevel: 2.2,
  },
  // 06:00. Broad daylight, still overcast.
  day: {
    zenith: 0x8494a3, middle: 0xa2adb6, horizon: 0xc3c8ca, glow: 0x35302b, fog: 0xabb3b9,
    beam: 0xeeeeec, above: 0xe2e6ea, below: 0x858a94, paint: 0xe6e8ea,
    moon: 0, sun: 0, beamLevel: 1.6, ambientLevel: 2.4,
  },
  // Only past the gate after the farewell.
  sunrise: {
    zenith: 0x6f93b8, middle: 0xb0bcc2, horizon: 0xeac9a0, glow: 0x9a6236, fog: 0xc9b49c,
    beam: 0xffdfb4, above: 0xfff0dc, below: 0x8f8a90, paint: 0xffffff,
    moon: 0, sun: 1, beamLevel: 2.1, ambientLevel: 2,
  },
} satisfies Record<string, Look>
export type LookName = keyof typeof looks

const colours = ['zenith', 'middle', 'horizon', 'glow', 'fog', 'beam', 'above', 'below', 'paint'] as const
const levels = ['moon', 'sun', 'beamLevel', 'ambientLevel'] as const

type State = Record<typeof colours[number], T.Color> & Record<typeof levels[number], number>
const stateOf = (look: Look) => {
  const state = {} as State
  for (const name of colours) state[name] = new T.Color(look[name])
  for (const name of levels) state[name] = look[name]
  return state
}

export type SkyUniforms = Record<'zenith' | 'middle' | 'horizon' | 'glow', { value: T.Color }>
  & Record<'moon' | 'sun', { value: number }>

export class Daylight {
  private now = stateOf(looks.night)
  private from = stateOf(looks.night)
  private to = stateOf(looks.night)
  private time = 0
  private length = 0
  readonly uniforms: SkyUniforms = {
    zenith: { value: this.now.zenith }, middle: { value: this.now.middle },
    horizon: { value: this.now.horizon }, glow: { value: this.now.glow },
    moon: { value: 1 }, sun: { value: 0 },
  }
  readonly fog = new T.FogExp2(0, 0.0036)
  private lights?: { beam: T.DirectionalLight; ambient: T.HemisphereLight }

  get changing() { return this.time < this.length }

  bind(lights: { beam: T.DirectionalLight; ambient: T.HemisphereLight }) {
    this.lights = lights
    this.set('night')
  }

  set(look: LookName) { this.go(look, 0) }

  // Starts from whatever is in the sky now, so a change can be overtaken.
  go(look: LookName, seconds: number) {
    this.blend(this.from, this.now, this.now, 0)
    this.to = stateOf(looks[look])
    this.time = 0
    this.length = seconds
    if (!seconds) this.apply(1)
  }

  // Another light for the length of one picture.
  during(look: LookName, run: () => void) {
    const { from, to, time, length } = this
    this.from = this.to = stateOf(looks[look])
    this.apply(1)
    run()
    Object.assign(this, { from, to, time, length })
    this.apply(length ? T.MathUtils.smoothstep(time / length, 0, 1) : 1)
  }

  step(seconds: number) {
    if (!this.changing) return
    this.time = Math.min(this.length, this.time + seconds)
    this.apply(T.MathUtils.smoothstep(this.time / this.length, 0, 1))
  }

  private blend(out: State, a: State, b: State, t: number) {
    for (const name of colours) out[name].lerpColors(a[name], b[name], t)
    for (const name of levels) out[name] = T.MathUtils.lerp(a[name], b[name], t)
  }

  private apply(t: number) {
    const { now, uniforms, fog, lights } = this
    this.blend(now, this.from, this.to, t)
    uniforms.moon.value = now.moon
    uniforms.sun.value = now.sun
    fog.color.copy(now.fog)
    paint.copy(now.paint)
    if (!lights) return
    lights.beam.color.copy(now.beam)
    lights.beam.intensity = now.beamLevel
    lights.ambient.color.copy(now.above)
    lights.ambient.groundColor.copy(now.below)
    lights.ambient.intensity = now.ambientLevel
  }
}
