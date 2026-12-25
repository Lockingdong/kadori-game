import type * as T from 'three'
import type { Piece } from './progress'

// A ride that has to be moved before its piece can be taken.
export interface Ride {
  piece: Piece
  // What the button offers from here, or nothing.
  action: '按住推轉台' | '按住轉開杯子' | '按住拉低座艙' | '按住抽出碎片' | '按住拉開抽屜' | '拿碎片' | ''
  message: string
  // How much of the work is done.
  share: number
  // Rebuilt from progress. Work half done is not saved.
  load(taken: boolean): void
  // Returns whether the piece was taken.
  press(): boolean
  release(): void
}

// Close to a spot and looking at the ride from it.
export function standing(camera: T.Camera, x: number, z: number, yaw: number, reach: number) {
  const p = camera.position
  return Math.hypot(p.x - x, p.z - z) < reach && Math.cos(camera.rotation.y - yaw) > 0.4
}

// Where a sound is from the listener: right, ahead and how far.
export type Heard = { right: number; ahead: number; away: number }
export function heardFrom(camera: T.Camera, x: number, z: number): Heard {
  const yaw = camera.rotation.y, dx = x - camera.position.x, dz = z - camera.position.z
  return {
    right: dx * Math.cos(yaw) - dz * Math.sin(yaw), ahead: -dx * Math.sin(yaw) - dz * Math.cos(yaw),
    away: Math.hypot(dx, dz),
  }
}
