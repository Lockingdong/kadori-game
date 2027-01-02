import * as T from 'three'
import { paint } from './greybox'
import { lantern, mistFor } from './lantern'

// Every look of the sky and the light that goes with it.
type Look = {
  zenith: number; middle: number; horizon: number; glow: number; fog: number
  beam: number; above: number; below: number; paint: number
  moon: number; sun: number; beamLevel: number; ambientLevel: number
  // How thick the fog on the ground is.
  mist?: number
  // Share of the light still there, on things and in the sky. Only the night
  // gets darker. The sky keeps more, so what is far away stands black against it.
  dusk?: number; air?: number
}
const looks = {
  // Until the notice is whole. Blue and dim, yet paths, signs and landmarks stay readable.
  night: {
    zenith: 0x0f1a2c, middle: 0x1c2f49, horizon: 0x3c516b, glow: 0x000000, fog: 0x34475e,
    beam: 0xb4c8ee, above: 0x9db4d8, below: 0x5c6b88, paint: 0xa2afc4,
    moon: 1, sun: 0, beamLevel: 1.35, ambientLevel: 1.9,
  },
  // The notice is whole. The edge of the sky pales.
  dawn: {
    zenith: 0x1f2f48, middle: 0x405673, horizon: 0x90a1b0, glow: 0x544f4e, fog: 0x62748a,
    beam: 0xc3d0e6, above: 0xb0c1da, below: 0x68758c, paint: 0xb0bac9,
    moon: 0.5, sun: 0, beamLevel: 1.35, ambientLevel: 2.1, mist: mistFor(30),
  },
  // The gate is open. Lighter again under thick cloud, with no sun yet.
  morning: {
    zenith: 0x52657c, middle: 0x7a8b9c, horizon: 0xa3adb5, glow: 0x3f3a38, fog: 0x8b98a5,
    beam: 0xd5dce6, above: 0xc9d2de, below: 0x6f7787, paint: 0xcad0d8,
    moon: 0, sun: 0, beamLevel: 1.4, ambientLevel: 2.2, mist: mistFor(60),
  },
  // Only past the gate. The mist still lies on everything as the first view of
  // the morning opens, and then lifts.
  sunrise: {
    zenith: 0x6f93b8, middle: 0xb0bcc2, horizon: 0xeac9a0, glow: 0x9a6236, fog: 0xc9b49c,
    beam: 0xffdfb4, above: 0xfff0dc, below: 0x8f8a90, paint: 0xffffff,
    moon: 0, sun: 1, beamLevel: 2.1, ambientLevel: 2, mist: mistFor(160),
  },
} satisfies Record<string, Look>
const thick = { ...looks.sunrise, mist: mistFor(22) }
const all = { ...looks, misty: thick }
export type LookName = keyof typeof all

const colours = ['zenith', 'middle', 'horizon', 'glow', 'fog', 'beam', 'above', 'below', 'paint'] as const
const levels = ['moon', 'sun', 'beamLevel', 'ambientLevel', 'mist', 'dusk', 'air'] as const

// By how many of the five rides have been searched. Without a lamp,
// landmarks keep an outline against the sky, and the fog
// closes in. `sight` is how many metres away it has swallowed the ground.
export const darkness = [
  { dusk: 0.26, air: 0.5, sight: 25 }, { dusk: 0.23, air: 0.46, sight: 22 }, { dusk: 0.2, air: 0.42, sight: 19.5 },
  { dusk: 0.17, air: 0.38, sight: 17 }, { dusk: 0.14, air: 0.34, sight: 14.5 }, { dusk: 0.12, air: 0.3, sight: 12 },
]

type State = Record<typeof colours[number], T.Color> & Record<typeof levels[number], number>
const stateOf = (look: Look) => {
  const state = {} as State
  for (const name of colours) state[name] = new T.Color(look[name])
  for (const name of levels) state[name] = look[name] ?? (name === 'mist' ? 0 : 1)
  return state
}

export type SkyUniforms = Record<'zenith' | 'middle' | 'horizon' | 'glow', { value: T.Color }>
  & Record<'moon' | 'sun' | 'air', { value: number }>
  & Pick<typeof lantern, 'lampAt' | 'lampTo' | 'lampLevel' | 'mistColor' | 'mist' | 'outside'>

export class Daylight {
  private now = stateOf(looks.night)
  private from = stateOf(looks.night)
  private to = stateOf(looks.night)
  private time = 0
  private length = 0
  readonly uniforms: SkyUniforms = {
    zenith: { value: this.now.zenith }, middle: { value: this.now.middle },
    horizon: { value: this.now.horizon }, glow: { value: this.now.glow },
    moon: { value: 1 }, sun: { value: 0 }, air: { value: 1 },
    ...lantern,
  }
  readonly fog = new T.FogExp2(0, 0.0036)
  // The title keeps its moonlight until the park is entered, under a greyer sky.
  private night: Look = { ...looks.night, zenith: 0x141c28, middle: 0x263241, horizon: 0x4b5a68, fog: 0x4a5a69, air: 0.86 }
  private look: LookName = 'night'
  private lights?: { beam: T.DirectionalLight; ambient: T.HemisphereLight }

  get changing() { return this.time < this.length }

  bind(lights: { beam: T.DirectionalLight; ambient: T.HemisphereLight }) {
    this.lights = lights
    this.set('night')
  }

  // Applies at once in the night and otherwise the next time it is night.
  // `sight` only for trying out other fogs.
  darken(searched: number, seconds = 0, sight = darkness[searched].sight) {
    const { dusk, air } = darkness[searched]
    this.night = { ...looks.night, dusk: dusk * 0.8, air: air * 0.8, mist: mistFor(sight) }
    if (this.look === 'night') this.go('night', seconds)
  }

  set(look: LookName) { this.go(look, 0) }

  // Starts from whatever is in the sky now, so a change can be overtaken.
  go(look: LookName, seconds: number) {
    this.blend(this.from, this.now, this.now, 0)
    this.look = look
    this.to = stateOf(look === 'night' ? this.night : all[look])
    this.time = 0
    this.length = seconds
    if (!seconds) this.apply(1)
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
    uniforms.air.value = now.air
    lantern.dusk.value = now.dusk
    lantern.mist.value = now.mist
    lantern.mistColor.value.copy(now.fog).multiplyScalar(now.air)
    fog.color.copy(now.fog).multiplyScalar(now.air)
    paint.copy(now.paint)
    if (!lights) return
    lights.beam.color.copy(now.beam)
    lights.beam.intensity = now.beamLevel
    lights.ambient.color.copy(now.above)
    lights.ambient.groundColor.copy(now.below)
    lights.ambient.intensity = now.ambientLevel
  }
}
