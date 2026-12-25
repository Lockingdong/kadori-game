import type * as T from 'three'
import { boardAt } from './entrance'

// Out through the gate the light turns white. Then the gate from the street:
// the notice beside it, nobody in the park, and something heavy coming closer.
// On the clock of play, so a pause holds it.
const whiteBy = 2.6, cutAt = 3.2, clearFrom = 3.6, clearBy = 6.4, darkFrom = 27, darkBy = 32, end = 33
const ramp = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)))
const from = { x: -2.7, y: 1.55, z: 22 }, back = 0.7
export const streetFov = 46
// How long the machines take to come close.
export const streetTime = darkFrom - cutAt - 1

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
    if (t >= cutAt) {
      // Drifts back slowly, as if leaving.
      const drift = back * ramp(t, cutAt, end)
      camera.position.set(from.x + drift * 0.35, from.y, from.z + drift)
      const ahead = { x: boardAt.x + 1.75 - from.x, z: boardAt.z - 1 - from.z }
      camera.rotation.set(0.02, Math.atan2(-ahead.x, -ahead.z), 0, 'YXZ')
    }
    this.cover.hidden = false
    this.cover.style.background = t < darkFrom ? '#fffaf0' : '#05080c'
    this.cover.style.opacity = String(t < darkFrom ? ramp(t, 0, whiteBy) * (1 - ramp(t, clearFrom, clearBy)) : ramp(t, darkFrom, darkBy))
    if (t >= end) this.done()
  }
}
