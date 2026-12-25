import * as T from 'three'
import { gold, iron } from './greybox'
import { lantern } from './lantern'

// In the right hand from the first moment to the last. It never dims,
// flickers or runs out, however dark the park becomes.
const level = 1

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
  private camera = new T.PerspectiveCamera(35, 1, 0.1, 10)
  readonly hand = new T.Group()

  constructor() {
    const moon = new T.DirectionalLight(0xc3d2ee, 0.9)
    moon.position.set(1, 3, 3)
    this.scene.add(this.hand, moon, new T.HemisphereLight(0xb4c2dc, 0x525c74, 0.8))
    this.hand.add(model(), grip())
  }

  // Follows whoever carries it.
  step(view: T.PerspectiveCamera) {
    const ahead = view.getWorldDirection(new T.Vector3())
    const right = new T.Vector3(-ahead.z, 0, ahead.x).normalize()
    lantern.lampLevel.value = level
    lantern.lampAt.value.copy(view.position).addScaledVector(right, 0.2)
    lantern.lampAt.value.y -= 0.25
    lantern.lampTo.value.copy(ahead)
  }

  // Over the view, aimed at the middle of it.
  draw(renderer: T.WebGLRenderer, aspect: number) {
    this.hand.position.set(0.36 * Math.min(1, aspect / 1.6), -0.38, -1.7)
    this.hand.rotation.set(0.05, 0.1, 0)
    this.camera.aspect = aspect
    this.camera.updateProjectionMatrix()
    const { autoClear } = renderer
    renderer.autoClear = false
    renderer.clearDepth()
    renderer.render(this.scene, this.camera)
    renderer.autoClear = autoClear
  }
}
