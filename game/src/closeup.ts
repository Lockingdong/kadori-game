import * as T from 'three'
import { scrapAt } from './entrance'

// Moments when the view moves by itself, both of them at the exit. On the clock
// of play, so a pause holds them. Already saved.

// The gate will not open. Then the wind blows something in from the street.
export const finding = { wind: 0.5, down: 1, over: 2, landed: 1.8 }
// The corner has been read. The lock gives, and he looks up at the gate.
export const giving = { lock: 0.3, back: 0.6, over: 1.4, end: 2.6 }

const gate = { x: -4, z: 19.6 }
export type Pose = { x: number; y: number; z: number; yaw: number; pitch: number; fov: number }
const ease = (time: number, from: number, to: number) => T.MathUtils.smoothstep(time, from, to)
const turned = (a: number, b: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a))
const between = (a: Pose, b: Pose, t: number): Pose => ({
  x: T.MathUtils.lerp(a.x, b.x, t), y: T.MathUtils.lerp(a.y, b.y, t), z: T.MathUtils.lerp(a.z, b.z, t),
  yaw: T.MathUtils.lerp(a.yaw, turned(a.yaw, b.yaw), t), pitch: T.MathUtils.lerp(a.pitch, b.pitch, t), fov: T.MathUtils.lerp(a.fov, b.fov, t),
})
// Back on the same spot, but facing the gate.
export const facingGate = (from: Pose): Pose => ({ ...from, yaw: Math.atan2(from.x - gate.x, from.z - gate.z), pitch: 0 })
// On the same spot, looking at the paper on the ground. Not quite down to it, so the gate stays in view.
const facingScrap = (from: Pose): Pose => {
  const x = from.x - scrapAt.x, z = from.z - scrapAt.z
  return { ...from, yaw: Math.atan2(x, z), pitch: Math.max(-1.2, 0.12 - Math.atan2(from.y, Math.hypot(x, z))) }
}

// Where the view goes and when, and when he may move again.
type Shot = { start: number; end: number; to: (from: Pose) => Pose; over: number }
export const shots = {
  scrap: { start: finding.down, end: finding.over, to: facingScrap, over: finding.over },
  // Stays on the gate until it has given way.
  gate: { start: giving.back, end: giving.over, to: facingGate, over: giving.end },
} satisfies Record<string, Shot>

// Without the movement for whoever asked for less of it: a cut in the dark.
export function poseAt(time: number, from: Pose, { start, end, to }: Shot, calm = false) {
  const middle = (start + end) / 2
  return {
    ...between(from, to(from), calm ? Number(time >= middle) : ease(time, start, end)),
    dark: calm ? Math.max(0, 1 - Math.abs(time - middle) / (middle - start)) : 0,
  }
}

export class Closeup {
  private cover = document.querySelector<HTMLElement>('#ending')!
  private shot: Shot = shots.scrap
  private from: Pose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, fov: 70 }
  time: number = finding.over
  // Called once he may move again, with where he then stands and looks.
  done: (pose: Pose) => void = () => {}

  get active() { return this.time < this.shot.over }
  shows(shot: Shot) { return this.active && this.shot === shot }

  start(camera: T.PerspectiveCamera, shot: Shot) {
    this.shot = shot
    const { x, y, z } = camera.position, { y: yaw, x: pitch } = camera.rotation
    this.from = { x, y, z, yaw, pitch, fov: camera.fov }
    this.time = 0
  }

  stop() {
    this.time = this.shot.over
    this.cover.hidden = true
  }

  step(seconds: number, camera: T.PerspectiveCamera, calm: boolean, usual = this.from.fov) {
    if (!this.active) return
    // The phone may have been turned meanwhile.
    this.from.fov = usual
    this.time = Math.min(this.shot.over, this.time + seconds)
    const { x, y, z, yaw, pitch, fov, dark } = poseAt(this.time, this.from, this.shot, calm)
    camera.position.set(x, y, z)
    camera.rotation.set(pitch, yaw, 0, 'YXZ')
    camera.fov = fov
    camera.updateProjectionMatrix()
    this.cover.hidden = !dark
    Object.assign(this.cover.style, { background: '#05080c', opacity: String(dark) })
    if (this.active) return
    this.stop()
    this.done({ x, y, z, yaw, pitch, fov })
  }
}
