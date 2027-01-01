import { MathUtils } from 'three'

// The setting is the height of the view on a wide screen. On an upright phone
// that alone would leave a slit, so it sees higher, and the sides come in less.
export function fovFor(setting: number, aspect: number) {
  if (aspect >= 1) return setting
  const { degToRad, radToDeg } = MathUtils
  return Math.min(105, 2 * radToDeg(Math.atan(Math.tan(degToRad(setting) / 2) / Math.sqrt(aspect))))
}
