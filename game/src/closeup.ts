import * as T from 'three'
import { boardAt } from './entrance'
import { sheet, sheetSize, nameAt, photo } from './sheet'

// The notice is whole and up again. The view goes up to the face on it and
// stays. Then the lock gives, and he looks round at the gate, which opens by
// itself. On the clock of play, so a pause holds it. Already saved.
export const beats = { near: 1.8, found: 4.4, gone: 7.4, lock: 8.2, back: 8.9, over: 10.2 }

// Where something printed on the notice is once it hangs on the board.
export const onBoardAt = (x: number, y: number) => new T.Vector3(boardAt.x + 0.012,
  boardAt.y + (0.5 - y / sheet.height) * sheetSize.height, boardAt.z + (0.5 - x / sheet.width) * sheetSize.width)
const face = onBoardAt(photo.x + photo.width / 2, photo.y + photo.height / 2), name = onBoardAt(nameAt.x, nameAt.y)
const gate = { x: -4, z: 19.6 }, west = Math.PI / 2
// Straight in front, between the face and the name under it.
const close = { x: boardAt.x + 0.86, y: 0.55 * face.y + 0.45 * name.y, z: face.z - 0.02, yaw: west, pitch: 0, fov: 40 }

export type Pose = typeof close
const ease = (time: number, from: number, to: number) => T.MathUtils.smoothstep(time, from, to)
const turned = (a: number, b: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a))
const between = (a: Pose, b: Pose, t: number): Pose => ({
  x: T.MathUtils.lerp(a.x, b.x, t), y: T.MathUtils.lerp(a.y, b.y, t), z: T.MathUtils.lerp(a.z, b.z, t),
  yaw: T.MathUtils.lerp(a.yaw, turned(a.yaw, b.yaw), t), pitch: T.MathUtils.lerp(a.pitch, b.pitch, t), fov: T.MathUtils.lerp(a.fov, b.fov, t),
})
// Back on the same spot, but facing the gate.
export const facingGate = (from: Pose): Pose => ({ ...from, yaw: Math.atan2(from.x - gate.x, from.z - gate.z), pitch: 0 })

// Without the movement for whoever asked for less of it: a cut in the dark.
export function poseAt(time: number, from: Pose, calm = false) {
  const going = time < beats.near, start = going ? 0 : beats.back, end = going ? beats.near : beats.over
  const raw = ease(time, start, end), share = calm ? Number(time >= (start + end) / 2) : raw
  return {
    ...going ? between(from, close, share) : between(close, facingGate(from), share),
    near: going ? share : 1 - share,
    dark: calm ? Math.max(0, 1 - Math.abs(time - (start + end) / 2) / 0.45) : 0,
  }
}

export class Closeup {
  private cover = document.querySelector<HTMLElement>('#ending')!
  private time = beats.over
  private from: Pose = close
  // Called once he stands facing the gate.
  done: (pose: Pose) => void = () => {}

  get active() { return this.time < beats.over }
  // How close the view is, from 0 to 1.
  near = 0

  start(camera: T.PerspectiveCamera) {
    const { x, y, z } = camera.position, { y: yaw, x: pitch } = camera.rotation
    this.from = { x, y, z, yaw, pitch, fov: camera.fov }
    this.time = this.near = 0
  }

  stop() {
    this.time = beats.over
    this.near = 0
    this.cover.hidden = true
  }

  step(seconds: number, camera: T.PerspectiveCamera, calm: boolean, usual = this.from.fov) {
    if (!this.active) return
    // The phone may have been turned meanwhile.
    this.from.fov = usual
    this.time = Math.min(beats.over, this.time + seconds)
    const { x, y, z, yaw, pitch, fov, near, dark } = poseAt(this.time, this.from, calm)
    camera.position.set(x, y, z)
    camera.rotation.set(pitch, yaw, 0, 'YXZ')
    camera.fov = fov
    camera.updateProjectionMatrix()
    this.near = near
    this.cover.hidden = !dark
    Object.assign(this.cover.style, { background: '#05080c', opacity: String(dark) })
    if (this.active) return
    this.stop()
    this.done(facingGate(this.from))
  }
}
