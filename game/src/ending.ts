import * as T from 'three'
import { terrace, wheelAt } from './hill'

// Out through the gate the light turns white. Then three views of the morning,
// with nobody in any of them: the whole park as the mist lifts, the gate that
// stands open with the notice beside it, and the big wheel, which was also the
// first thing seen, at night, behind the title. All of it has to be understood without sound.
// On the clock of play, so a pause holds it.
const whiteBy = 2.4, cutAt = 2.8, clearBy = 4.6
const darkFrom = 19.2, darkBy = 21.6, end = 22.2
// Half of the fade from one view to the next.
const dip = 0.45
const ramp = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)))

// Each moves slowly forward in a straight line, looking one way. `turn` is how
// far it comes round to the left meanwhile. `upright` is for a phone held that way.
type View = { from: number; at: [number, number, number]; to: [number, number, number]; yaw: number; pitch: number; turn?: number; upright?: Partial<View> }
// From the side of the broken track, where hill.ts keeps the trees away.
const apart = (metres: number): [number, number, number] => [wheelAt.x + 0.5 * metres, terrace + 11, wheelAt.z + 0.866 * metres]
export const views: View[] = [
  { from: cutAt, at: [55, 15, -62], to: [54.4, 14.6, -58], yaw: Math.PI - 0.1, pitch: -0.13 },
  // From the street, with both leaves open, up to the board between them.
  { from: 9.2, at: [-3, 1.9, 24.8], to: [-2.9, 1.75, 21.3], yaw: 0.14, pitch: -0.02, turn: 0.52,
    upright: { at: [-3, 1.9, 28], yaw: 0.12, turn: 0.54 } },
  // As behind the title: as large, and as far to the right.
  { from: 14.8, at: apart(44), to: apart(41), yaw: Math.PI / 6 + 0.26, pitch: 0.15, upright: { yaw: Math.PI / 6 + 0.02 } },
]

export function viewAt(t: number, aspect: number, calm = false) {
  const i = Math.max(0, views.filter(({ from }) => t >= from).length - 1)
  const { from, at, to, yaw, pitch, turn = 0 } = { ...views[i], ...aspect < 1 ? views[i].upright : {} }
  // Standing still where it would have ended up, for whoever asked for that.
  const share = calm ? 1 : ramp(t, from, views[i + 1]?.from ?? end)
  return {
    at: at.map((from, k) => from + (to[k] - from) * share) as [number, number, number],
    yaw: yaw + turn * T.MathUtils.smoothstep(share, 0, 1), pitch,
    // Narrow screens see higher instead of losing what is at the sides, until it would bend.
    fov: Math.min(78, Math.max(46, 2 * T.MathUtils.radToDeg(Math.atan(0.82 / aspect)))),
  }
}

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

  step(seconds: number, camera: T.PerspectiveCamera, calm: boolean) {
    if (!this.active || this.time >= end) return
    const before = this.time
    this.time += seconds
    const t = this.time
    if (before < cutAt && t >= cutAt) this.cut()
    if (before < darkFrom && t >= darkFrom) this.fade(darkBy - darkFrom)
    if (t >= cutAt) this.look(t, camera, calm)
    this.cover.hidden = false
    this.shade(t)
    if (t >= end) this.done()
  }

  private look(t: number, camera: T.PerspectiveCamera, calm: boolean) {
    const { at, yaw, pitch, fov } = viewAt(t, camera.aspect, calm)
    camera.position.fromArray(at)
    camera.rotation.set(pitch, yaw, 0, 'YXZ')
    camera.fov = fov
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
