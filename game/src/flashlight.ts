import { LampShadows } from './lamp-shadows'
import * as T from 'three'
import { crowd } from './crowd'
import { gold, iron } from './greybox'
import { lantern } from './lantern'

// After picking it up at the haunted house. It never dims,
// flickers or runs out, however dark the park becomes.
export const dropped = new T.Vector3(52.32, 0.094, 26.46)
const rest = new T.Quaternion().setFromEuler(new T.Euler(0.085, -0.52, 0.42, 'YXZ'))
const crouch = dropped.clone().add(new T.Vector3(-0.15, 0.58, 0.59))
const smooth = T.MathUtils.smoothstep
// Gone from the picture, standing up again, and the light where it stays.
const taken = 0.95, upright = 1.5, duration = 2.05
// The paper child whose feet it lights from the floor. Its face is shown first.
const first = crowd[0].find(({ x }) => x > dropped.x)!
export const firstFace = new T.Vector3(first.x, 1.08, first.z + 0.12)
const skyward = new T.Vector3(0, 1, 0)

// A plain torch pointing along -z. All but the glass gives way to torch.glb.
export function model() {
  const torch = new T.Group()
  const add = (shape: T.BufferGeometry, material: T.Material, z: number, turn = Math.PI / 2) => {
    const part = new T.Mesh(shape, material)
    part.position.z = z
    part.rotation.x = turn
    part.name = 'torch'
    torch.add(part)
    return part
  }
  const metal = new T.MeshLambertMaterial({ color: iron })
  add(new T.CylinderGeometry(0.05, 0.05, 0.36, 20), new T.MeshLambertMaterial({ color: gold }), 0.04)
  add(new T.CylinderGeometry(0.053, 0.053, 0.05, 20), metal, 0.205)
  add(new T.CylinderGeometry(0.088, 0.055, 0.1, 24), metal, -0.18, -Math.PI / 2)
  const lens = add(new T.CircleGeometry(0.078, 24), new T.MeshBasicMaterial({ color: 0xfff0c8 }), -0.232, 0)
  lens.rotation.y = Math.PI
  lens.name = ''
  const button = add(new T.BoxGeometry(0.026, 0.05, 0.012), metal, -0.05)
  button.position.y = 0.052
  return torch
}

// Lies at the door until it is picked up. From then on there is only its light,
// and never a hand or anything held in one.
export class Flashlight {
  private scene = new T.Scene()
  private start = new T.PerspectiveCamera()
  readonly pickView = new T.PerspectiveCamera()
  readonly torch = model()
  private shadow = new LampShadows()
  private elapsed = duration
  private clock = 0
  private stride = 0
  private walking = 0
  private last = new T.Vector3()
  private aim = new T.Quaternion()
  private lean = new T.Quaternion()
  private toFace = new T.Quaternion()
  private facing = new T.Matrix4()
  private offset = new T.Vector3()
  private rotation = new T.Euler()
  private idle = 0

  constructor(private park: T.Group) {
    const moon = new T.DirectionalLight(0xc3d2ee, 0.9)
    moon.position.set(1, 3, 3)
    this.scene.add(moon, new T.HemisphereLight(0xb4c2dc, 0x525c74, 0.8))
    this.torch.visible = false
  }

  get lifting() { return this.elapsed < duration }

  finish() {
    this.elapsed = duration
    this.walking = 0
  }

  pick(view: T.PerspectiveCamera, calm: boolean) {
    this.start.copy(view)
    this.pickView.copy(view)
    this.elapsed = calm ? duration : 0
    this.step(view, true, false, 0, calm)
  }

  // The camera leans down for it. It is drawn in below the picture, and gone.
  private reach(view: T.PerspectiveCamera, t: number) {
    const down = smooth(t, 0, 0.51), up = smooth(t, 0.69, upright)
    const pose = this.pickView
    pose.copy(view)
    pose.position.copy(this.start.position)
      .lerp(crouch, down)
      .lerp(view.position, up)
    this.lean.setFromEuler(this.rotation.set(-0.71, -0.19, 0, 'YXZ'))
    pose.quaternion.copy(this.start.quaternion).slerp(this.lean, down).slerp(view.quaternion, up)
    this.torch.visible = t < taken
    this.torch.position.lerpVectors(dropped, this.offset.set(0.1, -0.62, -0.2)
      .applyQuaternion(pose.quaternion).add(pose.position), smooth(t, 0.47, taken))
    // Aim down at the feet, climb to the face above them and stay a moment.
    this.lean.setFromEuler(this.rotation.set(-0.38, -0.48, 0.12, 'YXZ'))
    this.lean.slerp(rest, 1 - smooth(t, 0.69, 0.98))
    this.toFace.setFromRotationMatrix(this.facing.lookAt(lantern.lampAt.value, firstFace, skyward))
    this.lean.slerp(this.toFace, smooth(t, 0.98, 1.32))
    this.torch.quaternion.slerp(this.lean, 1 - smooth(t, 1.62, duration))
  }

  step(view: T.PerspectiveCamera, carried: boolean, waiting: boolean, dt = 0, calm = false, low = false) {
    const { torch } = this
    if (!carried) {
      this.finish()
      if (torch.parent !== this.park) this.park.add(torch)
      torch.visible = waiting
      torch.position.copy(dropped)
      torch.quaternion.copy(rest)
      lantern.lampLevel.value = waiting ? 1 : 0
    } else {
      if (torch.parent !== this.scene) this.scene.add(torch)
      this.elapsed = calm ? duration : Math.min(duration, this.elapsed + dt)
      const distance = this.last.distanceTo(view.position)
      const still = calm || !dt || distance > 1 || this.lifting
      const pace = still ? 0 : Math.min(1, distance / dt / 1.6)
      this.walking = still ? 0 : T.MathUtils.damp(this.walking, pace, 10, dt)
      if (!still) {
        this.clock += dt
        this.stride += distance * 5.8
      }
      const breath = calm ? 0 : Math.sin(this.clock * 1.75)
      const sway = this.walking * Math.sin(this.stride)
      const rise = 0.004 * breath + 0.009 * this.walking * Math.sin(this.stride * 2)
      if (still) this.aim.copy(view.quaternion)
      else {
        this.aim.slerp(view.quaternion, 1 - Math.exp(-17 * dt))
        // A fast turn must never leave the light behind the player.
        const gap = this.aim.angleTo(view.quaternion)
        if (gap > 0.14) this.aim.rotateTowards(view.quaternion, gap - 0.14)
      }
      this.lean.setFromEuler(this.rotation.set(0.065 + rise * 1.6, 0.065 + sway * 0.016, -0.026 * sway, 'YXZ'))
      torch.quaternion.copy(this.aim).multiply(this.lean)
      if (this.lifting) this.reach(view, this.elapsed)
      else torch.visible = false
      lantern.lampLevel.value = 1
    }
    this.last.copy(view.position)
    lantern.lowBeam.value = !carried || this.elapsed < 0.72
    lantern.lampTo.value.set(0, 0, -1).applyQuaternion(torch.quaternion)
    lantern.lampAt.value.copy(torch.position).addScaledVector(lantern.lampTo.value, 0.23)
    // Inside the player's collision radius, so that even the nearest note
    // stays lit and no wall gets in between.
    if (carried) {
      this.offset.set(0.12, -0.16, -0.09).applyQuaternion(view.quaternion).add(view.position)
      lantern.lampAt.value.lerp(this.offset, smooth(this.elapsed, 0.72, upright))
    }
    this.idle += dt
    if (this.lifting || carried && !calm && (this.walking > 0.01 || this.aim.angleTo(view.quaternion) > 0.001 || this.idle >= 1 / (low ? 12 : 24))) {
      this.idle = 0
      return true
    }
    return false
  }

  restored() { this.shadow.forget() }

  shadows(renderer: T.WebGLRenderer, low: boolean) {
    this.shadow.render(renderer, low)
  }

  // Over the park, while it is being picked up.
  draw(renderer: T.WebGLRenderer) {
    if (!this.lifting || !this.torch.visible) return
    const { autoClear } = renderer
    renderer.autoClear = false
    renderer.clearDepth()
    renderer.render(this.scene, this.pickView)
    renderer.autoClear = autoClear
  }
}
