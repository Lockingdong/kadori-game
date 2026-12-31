import * as T from 'three'
import type { Span } from './coaster'

// Once, half way down from the broken crest with the piece in hand, the old
// frame gives way under the player. It drops and seems to be caught. Then it
// goes again, deeper, and tips him towards the side with nothing to hold on to.
// Nothing leads up to it and nothing is ever said about it. One stretch of rail
// stays bent.
export const quakeAt = 44.5
// Seconds: the second drop, unable to walk, shaking, and until the wind and
// whoever follows are heard again.
export const again = 1.05, unsteady = 2.6, shaking = 4.6, hushed = 6.6
// How far above it counts as coming down.
const above = 1
// How long the two falls last and how deep they end, in metres.
const first = 0.2, second = 0.3, ledge = 0.4, bottom = 0.85
// Left hanging there, still slipping, before it slowly comes back.
const hanging = 1
// How far the plate tips over, and how high the eyes are above it.
const tipped = 0.44, eyes = 1.18

export type Sway = {
  // Of the eyes, down and towards the open side, in metres.
  drop: number; aside: number
  // Tipped towards the open side, whichever way he looks.
  lean: number
  pitch: number; yaw: number; roll: number
  // Degrees added to the view, as if the ground came closer.
  wide: number
}
export const steady: Sway = { drop: 0, aside: 0, lean: 0, pitch: 0, yaw: 0, roll: 0, wide: 0 }

const { sin, cos, exp } = Math
// 0 at the end, so everything comes to rest exactly.
const fading = (t: number) => t < 0 || t >= shaking ? 0 : 1 - T.MathUtils.smoothstep(t, shaking - 1.2, shaking)

// How deep the plate is under the player. It falls freely, faster and faster.
export function depthAt(t: number) {
  if (t < 0 || t >= shaking) return 0
  if (t < first) return ledge * (t / first) ** 2
  if (t < again) return ledge * (1 - 0.3 * exp(-6 * (t - first)) * sin(17 * (t - first)))
  if (t < again + second) return ledge + (bottom - ledge) * ((t - again) / second) ** 2
  const since = t - again - second
  if (since < hanging) return bottom * (1 + 0.1 * since / hanging - 0.1 * exp(-5 * since) * sin(17 * since))
  return bottom * 1.1 * exp(-2 * (since - hanging)) * fading(t)
}
const leanAt = (t: number) => tipped * (depthAt(t) / bottom) ** 1.3
// Struck twice.
const rattle = (t: number) => fading(t) * Math.min(1, exp(-1.6 * t) + (t > again + second * 0.6 ? exp(-0.8 * (t - again - second)) : 0))

// What the eyes do.
export function swayAt(t: number): Sway {
  if (!fading(t)) return steady
  const depth = depthAt(t), share = depth / bottom, lean = leanAt(t), hard = rattle(t)
  // Two beats that never fall together, so it rattles instead of humming.
  const shiver = (a: number, b: number) => hard * (0.6 * sin(a * t) + 0.4 * sin(b * t))
  return {
    drop: -depth - eyes * (1 - cos(lean)) - 0.12 * share + 0.04 * shiver(43, 61),
    aside: eyes * sin(lean),
    lean,
    pitch: -0.4 * share ** 2 + 0.03 * shiver(37, 55),
    yaw: 0.03 * shiver(29, 47),
    roll: 0.035 * shiver(33, 51),
    wide: 14 * share,
  }
}

export class Quake {
  private time = Infinity
  private high = false

  constructor(private span: Span) {}

  // Straight to what progress says.
  load(done: boolean) {
    this.time = Infinity
    this.high = false
    this.pose(1)
    this.span.bend(done ? 1 : 0)
  }

  // Whether the player has just come down to the spot.
  arrived({ x }: T.Vector3, climbing: boolean) {
    if (!climbing || x > quakeAt) {
      this.high = climbing && (this.high || x > quakeAt + above)
      return false
    }
    const { high } = this
    this.high = false
    return high
  }

  start() { this.time = 0 }

  get hushed() { return this.time < hushed }
  get shaking() { return this.time < shaking }
  get sway() { return swayAt(this.time) }

  // Returns whether anything moved. With eyes that stay still the plate may not
  // leave them behind, so then it moves only a little.
  step(seconds: number, calm = false) {
    if (!this.hushed) return false
    const { shaking } = this
    this.time += seconds
    if (!shaking) return false
    this.pose(calm ? 0.2 : 1)
    // It is torn off with the second drop.
    this.span.bend(T.MathUtils.clamp((this.time - again) / second, 0, 1))
    return true
  }

  // Hinged at the platform, so no gap opens there. The rails lag behind the plate.
  private pose(share: number) {
    // At rest the time is endless, and no wave has a value there.
    const t = Math.min(this.time, shaking), { frame, plate, rails, axis } = this.span, hard = share * rattle(t)
    frame.rotation.set(0, 0.012 * hard * sin(23 * t), -share * depthAt(t) / (quakeAt - frame.position.x))
    plate.quaternion.setFromAxisAngle(axis, share * leanAt(t))
    rails.position.set(0, 0.05 * hard * sin(31 * t), 0.07 * hard * sin(19 * t))
  }
}
