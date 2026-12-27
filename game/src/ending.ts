import * as T from 'three'
import { terrace, wheelAt } from './hill'

// Out through the gate the light turns white. Then three views of the morning,
// with nobody in any of them: the whole park, both of its names at the gate,
// and the big wheel, which was also the first thing seen, at night, behind the
// title. All of it has to be understood without sound.
// On the clock of play, so a pause holds it.
const whiteBy = 2.4, cutAt = 2.8, clearBy = 4.6
const darkFrom = 14.8, darkBy = 17.2, end = 17.8
// Half of the fade from one view to the next.
const dip = 0.45
const ramp = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)))

// Each moves slowly forward in a straight line, looking one way.
type View = { from: number; at: [number, number, number]; to: [number, number, number]; yaw: number; pitch: number }
const west = Math.PI / 2
// From the side of the broken track, where hill.ts keeps the trees away.
const apart = (metres: number): [number, number, number] => [wheelAt.x + 0.5 * metres, terrace + 11, wheelAt.z + 0.866 * metres]
const views: View[] = [
  { from: cutAt, at: [55, 15, -62], to: [54.4, 14.6, -58], yaw: Math.PI - 0.1, pitch: -0.13 },
  { from: 7.2, at: [10.8, 5.1, 27.5], to: [8.8, 4.9, 27.5], yaw: west, pitch: -0.04 },
  { from: 11.2, at: apart(44), to: apart(40), yaw: Math.PI / 6, pitch: 0.17 },
]

export class Ending {
  private cover = document.querySelector<HTMLElement>('#ending')!
  private time = -1
  // Called when the view leaves whoever walked out, as it goes dark, and at
  // the very end.
  cut: () => void = () => {}
  fade: (seconds: number) => void = () => {}
  done: () => void = () => {}

  get active() { return this.time >= 0 }
  // Nobody is holding the flashlight any more.
  get outside() { return this.time >= cutAt }
  // From here on there is nothing to control.
  get holding() { return this.time >= whiteBy }

  start() { this.time = 0 }
  stop() {
    this.time = -1
    this.cover.hidden = true
  }

  step(seconds: number, camera: T.PerspectiveCamera) {
    if (!this.active || this.time >= end) return
    const before = this.time
    this.time += seconds
    const t = this.time
    if (before < cutAt && t >= cutAt) this.cut()
    if (before < darkFrom && t >= darkFrom) this.fade(darkBy - darkFrom)
    if (t >= cutAt) this.look(t, camera)
    this.cover.hidden = false
    this.shade(t)
    if (t >= end) this.done()
  }

  private look(t: number, camera: T.PerspectiveCamera) {
    const i = views.filter(({ from }) => t >= from).length - 1, { from, at, to, yaw, pitch } = views[i]
    const share = ramp(t, from, views[i + 1]?.from ?? end)
    camera.position.fromArray(at.map((from, k) => from + (to[k] - from) * share))
    camera.rotation.set(pitch, yaw, 0, 'YXZ')
    // Narrow screens see higher instead of losing what is at the sides.
    camera.fov = Math.max(46, 2 * T.MathUtils.radToDeg(Math.atan(0.82 / camera.aspect)))
    camera.updateProjectionMatrix()
  }

  private shade(t: number) {
    const { style } = this.cover
    if (t < views[1].from - dip) {
      style.background = '#fffaf0'
      style.opacity = String(ramp(t, 0, whiteBy) * (1 - ramp(t, cutAt + 0.2, clearBy)))
    } else {
      const near = Math.min(...views.slice(1).map(({ from }) => Math.abs(t - from)))
      style.background = '#05080c'
      style.opacity = String(Math.max(1 - ramp(near, 0.06, dip), ramp(t, darkFrom, darkBy)))
    }
  }
}
