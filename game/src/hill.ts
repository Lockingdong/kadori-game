import { MathUtils } from 'three'
import { climbEnd, climbZ } from './coaster'

// The lie of the land behind the fence, and what stands where on it. Nobody
// can walk here. From the broken end, facing north, the wheel fills the left
// half of the view and the raceway the right.
export const wheelAt = { x: 22, z: -128, turn: 0.35 }
export const track = { x: 82, z: -124, w: 26, d: 18 }
const { smoothstep, lerp } = MathUtils

// The wheel stands on the western shoulder. The raceway lies on a low, even
// slope, so the top of the climb looks down on it, and the saddle behind it
// keeps the horizon in view.
function land(x: number, z: number) {
  const back = -78 - z
  if (back <= 0) return 0
  const west = 17 * smoothstep(back, 0, 36) + 0.1 * Math.max(0, back - 36) + 1.6 * Math.sin(x * 0.09) * smoothstep(back, 30, 70)
  const east = Math.min(14, 2 * smoothstep(back, 0, 12) + 0.2 * Math.max(0, back - 12))
  return lerp(west, east, smoothstep(x, 34, 62))
}
// Levelled once, for the feet of the wheel.
export const terrace = land(wheelAt.x, wheelAt.z) - 0.5
export function hill(x: number, z: number) {
  return lerp(terrace, land(x, z), smoothstep(Math.hypot(x - wheelAt.x, z - wheelAt.z), 13, 24))
}

export function onTrack(x: number, z: number, more = 0) {
  return ((x - track.x) / (track.w + more)) ** 2 + ((z - track.z) / (track.d + more)) ** 2 < 1
}
// The two wedges between the top of the climb and what is seen from there stay
// clear of trees.
export function blocksTrack(x: number, z: number) {
  const ahead = climbZ - z, across = x - climbEnd
  return z > track.z - track.d && across > 0.02 * ahead && across < 1.15 * ahead
}
export function blocksWheel(x: number, z: number) {
  const ahead = climbZ - z, across = climbEnd - x
  return z > wheelAt.z - 4 && ahead > 0 && across > 0.36 * ahead && across < 0.8 * ahead
}
