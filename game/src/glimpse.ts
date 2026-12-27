import * as T from 'three'
import { glass } from './lantern'

const inView = (point: T.Vector3, view: T.Camera, wide: number) => {
  const { x, y, z } = point.clone().project(view)
  return z < 1 && Math.abs(x) < wide && Math.abs(y) < 0.9
}
// Any further off and what floats in the glass is too small to make out.
const near = 3

// How well the mirror is being looked into, from 0 to 1. Fully when the notice
// can be seen floating in it, and a little when only the glass is looked at, so
// that standing off to one side cannot hold anyone up for good. At the edge of
// the view it counts for nothing: that is how it is at the drawer.
export function glimpse(view: T.Camera, notice: T.Vector3) {
  const from = view.position
  if (from.z >= glass.z) return 0
  view.updateMatrixWorld()
  if (!inView(new T.Vector3(glass.x, glass.y + 0.2, glass.z), view, 0.35)) return 0
  const image = new T.Vector3(notice.x, notice.y, 2 * glass.z - notice.z)
  const through = from.clone().lerp(image, (glass.z - from.z) / (image.z - from.z))
  const framed = Math.abs(through.x - glass.x) < glass.width / 2 && Math.abs(through.y - glass.y) < glass.height / 2
  return framed && glass.z - from.z < near && inView(image, view, 0.9) ? 1 : 1 / 8
}
