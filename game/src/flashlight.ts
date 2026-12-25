import * as T from 'three'
import { gold, iron } from './greybox'
import { lantern } from './lantern'

// In the right hand from the first moment to the last. It never dims,
// flickers or runs out, however dark the park becomes.
const level = 1

// A plain torch pointing along -z.
function model() {
  const torch = new T.Group()
  const add = (shape: T.BufferGeometry, material: T.Material, z: number, turn = Math.PI / 2) => {
    const part = new T.Mesh(shape, material)
    part.position.z = z
    part.rotation.x = turn
    torch.add(part)
    return part
  }
  const metal = new T.MeshLambertMaterial({ color: iron })
  add(new T.CylinderGeometry(0.05, 0.05, 0.36, 20), new T.MeshLambertMaterial({ color: gold }), 0.04)
  add(new T.CylinderGeometry(0.052, 0.052, 0.04, 20), metal, 0.2)
  add(new T.CylinderGeometry(0.088, 0.055, 0.1, 24), metal, -0.18, -Math.PI / 2)
  const lens = add(new T.CircleGeometry(0.078, 24), new T.MeshBasicMaterial({ color: 0xfff0c8 }), -0.232, 0)
  lens.rotation.y = Math.PI
  const button = add(new T.BoxGeometry(0.026, 0.05, 0.012), metal, -0.05)
  button.position.y = 0.052
  return torch
}

export class Flashlight {
  private scene = new T.Scene()
  private camera = new T.PerspectiveCamera(35, 1, 0.1, 10)
  private hand = new T.Group()

  constructor() {
    const skin = new T.MeshLambertMaterial({ color: 0xd9a27e })
    const moon = new T.DirectionalLight(0xc3d2ee, 0.9)
    moon.position.set(1, 3, 3)
    this.scene.add(this.hand, moon, new T.HemisphereLight(0xb4c2dc, 0x525c74, 0.8))
    const forearm = new T.Mesh(new T.CylinderGeometry(0.075, 0.12, 0.6, 20), skin)
    forearm.position.set(0.06, -0.3, 0.42)
    forearm.rotation.x = 0.9
    const palm = new T.Mesh(new T.SphereGeometry(0.095, 20, 14), skin)
    palm.position.set(0.01, -0.075, 0.07)
    palm.scale.set(1, 0.7, 1.15)
    this.hand.add(model(), forearm, palm)
    for (let i = 0; i < 4; i++) {
      const finger = new T.Mesh(new T.CapsuleGeometry(0.02, 0.07, 6, 10), skin)
      finger.position.set(-0.058, -0.015, 0.042 * i)
      finger.rotation.z = -0.25
      this.hand.add(finger)
    }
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

  // Over the view, like the ticket.
  draw(renderer: T.WebGLRenderer, aspect: number) {
    this.hand.position.set(0.34 * Math.min(1, aspect / 1.6), -0.44, -1.7)
    this.hand.rotation.set(0.12, 0.16, 0)
    this.camera.aspect = aspect
    this.camera.updateProjectionMatrix()
    const { autoClear } = renderer
    renderer.autoClear = false
    renderer.clearDepth()
    renderer.render(this.scene, this.camera)
    renderer.autoClear = autoClear
  }
}
