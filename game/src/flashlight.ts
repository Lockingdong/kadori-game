import { LampShadows } from './lamp-shadows'
import * as T from 'three'
import { gold, iron } from './greybox'
import { lantern } from './lantern'

// After picking it up at the haunted house. It never dims,
// flickers or runs out, however dark the park becomes.
export const dropped = new T.Vector3(52.32, 0.094, 26.46)
const rest = new T.Quaternion().setFromEuler(new T.Euler(0.085, -0.52, 0.42, 'YXZ'))
const crouch = dropped.clone().add(new T.Vector3(-0.15, 0.58, 0.59))
const smooth = T.MathUtils.smoothstep
const duration = 1.5

// A plain torch pointing along -z. All but the glass gives way to hand.glb.
export function model() {
  const torch = new T.Group()
  const add = (shape: T.BufferGeometry, material: T.Material, z: number, turn = Math.PI / 2) => {
    const part = new T.Mesh(shape, material)
    part.position.z = z
    part.rotation.x = turn
    part.name = 'hand'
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

// A right hand closed around the barrel: palm on the right, fingers coming up
// from below on the left, thumb along the top, forearm back towards the body.
function grip() {
  const hand = new T.Group()
  const skin = new T.MeshLambertMaterial({ color: 0xd9a27e })
  const add = (shape: T.BufferGeometry, x: number, y: number, z: number) => {
    const part = new T.Mesh(shape, skin)
    part.position.set(x, y, z)
    part.name = 'hand'
    hand.add(part)
    return part
  }
  // Round at both ends, thick at a and b.
  const limb = (a: T.Vector3, b: T.Vector3, from: number, to: number) => {
    const { x, y, z } = a.clone().add(b).divideScalar(2)
    add(new T.CylinderGeometry(to, from, a.distanceTo(b), 20), x, y, z)
      .quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize())
    add(new T.SphereGeometry(from, 20, 14), a.x, a.y, a.z)
    add(new T.SphereGeometry(to, 20, 14), b.x, b.y, b.z)
  }
  const at = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
  const wrap = 0.064
  for (let i = 0; i < 4; i++) {
    const thick = [0.02, 0.021, 0.02, 0.017][i], z = -0.03 + 0.04 * i
    // Angles run from the right over the top: tip high on the left, down under
    // the barrel, and up to the knuckle on the right.
    const tip = Math.PI * [0.86, 0.84, 0.86, 0.9][i], knuckle = Math.PI * 2.08
    add(new T.TorusGeometry(wrap, thick, 12, 28, knuckle - tip), 0, 0, z).rotation.z = tip
    for (const end of [tip, knuckle])
      add(new T.SphereGeometry(thick, 14, 10), wrap * Math.cos(end), wrap * Math.sin(end), z)
  }
  const back = add(new T.SphereGeometry(1, 24, 16), 0.072, 0.002, 0.055)
  back.scale.set(0.036, 0.062, 0.1)
  limb(at(0.062, 0.03, 0.11), at(0.034, 0.066, 0.045), 0.031, 0.024)
  limb(at(0.034, 0.066, 0.045), at(0.004, 0.07, -0.025), 0.024, 0.019)
  limb(at(0.075, -0.005, 0.1), at(0.1, -0.035, 0.2), 0.05, 0.045)
  limb(at(0.1, -0.035, 0.2), at(0.3, -0.3, 0.8), 0.045, 0.075)
  return hand
}

export class Flashlight {
  private scene = new T.Scene()
  private start = new T.PerspectiveCamera()
  readonly pickView = new T.PerspectiveCamera()
  readonly hand = new T.Group()
  readonly fingers = grip()
  readonly torch = model()
  private shadow = new LampShadows()
  private elapsed = duration
  private clock = 0
  private stride = 0
  private walking = 0
  private last = new T.Vector3()
  private aim = new T.Quaternion()
  private lean = new T.Quaternion()
  private offset = new T.Vector3()
  private rotation = new T.Euler()
  private idle = 0

  constructor(private park: T.Group) {
    const moon = new T.DirectionalLight(0xc3d2ee, 0.9)
    moon.position.set(1, 3, 3)
    this.scene.add(this.hand, moon, new T.HemisphereLight(0xb4c2dc, 0x525c74, 0.8))
    this.hand.add(this.fingers, this.torch)
    this.hand.visible = false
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

  // Keep the grip in the lower right across fields of view.
  private heldAt(view: T.PerspectiveCamera) {
    const depth = 0.8 * Math.tan(T.MathUtils.degToRad(35)) / Math.tan(T.MathUtils.degToRad(view.fov * 0.5))
    return this.offset.set(0.27 * Math.min(1, view.aspect / 1.6), -0.31, -depth)
  }

  // The camera leans down only for the reach. Movement after that belongs to the hand.
  private reach(view: T.PerspectiveCamera, t: number) {
    const down = smooth(t, 0, 0.51), up = smooth(t, 0.69, duration)
    const pose = this.pickView
    pose.copy(view)
    pose.position.copy(this.start.position)
      .lerp(crouch, down)
      .lerp(view.position, up)
    this.lean.setFromEuler(this.rotation.set(-0.71, -0.19, 0, 'YXZ'))
    pose.quaternion.copy(this.start.quaternion).slerp(this.lean, down).slerp(view.quaternion, up)
    const grasp = smooth(t, 0.34, 0.69)
    this.fingers.visible = t > 0.34
    this.fingers.position.set(0.42, -0.02, 0.62).multiplyScalar(1 - grasp)
    this.fingers.rotation.z = (1 - grasp) * -0.6
    this.hand.position.lerpVectors(dropped, this.heldAt(view)
      .applyQuaternion(view.quaternion).add(view.position), up)
    // Aim down at the feet before the beam climbs the wall.
    this.lean.setFromEuler(this.rotation.set(-0.38, -0.48, 0.12, 'YXZ'))
    this.lean.slerp(rest, 1 - smooth(t, 0.69, 0.98))
    this.hand.quaternion.slerp(this.lean, 1 - smooth(t, 0.98, duration))
  }

  step(view: T.PerspectiveCamera, carried: boolean, waiting: boolean, dt = 0, calm = false, low = false) {
    const { hand, fingers } = this
    if (!carried) {
      this.finish()
      if (hand.parent !== this.park) this.park.add(hand)
      hand.visible = waiting
      fingers.visible = false
      hand.position.copy(dropped)
      hand.quaternion.copy(rest)
      lantern.lampLevel.value = waiting ? 1 : 0
    } else {
      if (hand.parent !== this.scene) this.scene.add(hand)
      hand.visible = true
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
      hand.quaternion.copy(this.aim).multiply(this.lean)
      if (this.lifting) this.reach(view, this.elapsed)
      else {
        fingers.visible = true
        fingers.position.set(0, 0, 0)
        fingers.rotation.z = 0
        hand.position.copy(this.heldAt(view))
        hand.position.x += 0.012 * sway
        hand.position.y += rise
        hand.position.applyQuaternion(view.quaternion).add(view.position)
      }
      lantern.lampLevel.value = 1
    }
    this.last.copy(view.position)
    lantern.lowBeam.value = !carried || this.elapsed < 0.72
    lantern.lampTo.value.set(0, 0, -1).applyQuaternion(hand.quaternion)
    lantern.lampAt.value.copy(hand.position).addScaledVector(lantern.lampTo.value, 0.23)
    // A first-person prop can overlap a wall. Keep the light inside the
    // player collision radius so even the nearest note stays illuminated.
    if (carried) {
      this.offset.set(0.12, -0.16, -0.09).applyQuaternion(view.quaternion).add(view.position)
      lantern.lampAt.value.lerp(this.offset, smooth(this.elapsed, 0.72, duration))
    }
    this.idle += dt
    if (this.lifting || carried && !calm && (this.walking > 0.01 || this.aim.angleTo(view.quaternion) > 0.001 || this.idle >= 1 / (low ? 12 : 24))) {
      this.idle = 0
      return true
    }
    return false
  }

  shadows(renderer: T.WebGLRenderer, low: boolean) {
    this.shadow.render(renderer, low)
  }

  draw(renderer: T.WebGLRenderer, view: T.PerspectiveCamera) {
    const { autoClear } = renderer
    renderer.autoClear = false
    renderer.clearDepth()
    renderer.render(this.scene, this.lifting ? this.pickView : view)
    renderer.autoClear = autoClear
  }
}
