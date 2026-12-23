import * as T from 'three'
import { createArm } from './hand'
import { mirrorSpot } from './house'
import { armFov, picture, poseArm, printSize, watchAt } from './photo'
import type { Truth } from './truth'

const zoom = { far: 0.8, near: 2.7 }

// Draws the family photo over the view, and what truth.ts remembers.
export class Vision {
  private still = matchMedia('(prefers-reduced-motion: reduce)')
  private flat = new T.OrthographicCamera(-1, 1, 1, -1, -1, 1)
  private cover = new T.Mesh(new T.PlaneGeometry(2, 2),
    new T.MeshBasicMaterial({ color: 0x060a10, transparent: true, depthTest: false, depthWrite: false }))
  private paper = new T.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false })
  private print = new T.Mesh(new T.PlaneGeometry(2, 2), this.paper)
  private covers = new T.Scene().add(this.cover)
  private prints = new T.Scene().add(this.print)
  private scene = new T.Scene()
  private camera = new T.PerspectiveCamera(armFov, 1, 0.1, 10)
  private arm = createArm(false)
  // Shown in the left hand for a moment after it is taken from the sill.
  private carried = new T.Group()
  private carriedPaper = new T.MeshBasicMaterial({ color: 0xc4c4c4 })
  private carriedScene = new T.Scene()
  private carriedCamera = new T.PerspectiveCamera(35, 1, 0.1, 10)
  // Before the mirror of the third chapter, and the light that moves there.
  readonly eye = new T.PerspectiveCamera(48, 1, 0.1, 320)
  readonly carrier = new T.PerspectiveCamera()

  constructor(private take: () => HTMLCanvasElement) {
    // Close to the light in the photo, so the two hands can be told to be one.
    const light = new T.DirectionalLight(0xf3ead9, 2)
    light.position.set(1, 2, 3)
    this.scene.add(this.arm, light, new T.HemisphereLight(0xe3e4ea, 0x8f8a8c, 1.5))
    const moon = new T.DirectionalLight(0xc3d2ee, 1.5)
    moon.position.set(1, 3, 3)
    this.carriedScene.add(this.carried, moon, new T.HemisphereLight(0xb4c2dc, 0x525c74, 1.5))
    const height = 0.36
    this.carried.add(new T.Mesh(new T.PlaneGeometry(height * printSize.width / printSize.height, height), this.carriedPaper))
    // The palm is behind the photo and the thumb over its lower edge.
    const skin = new T.MeshLambertMaterial({ color: 0xd9a27e })
    const add = (shape: T.BufferGeometry, x: number, y: number, z: number, turn: number) => {
      const part = new T.Mesh(shape, skin)
      part.position.set(x, y, z)
      part.rotation.z = turn
      this.carried.add(part)
      return part
    }
    add(new T.CapsuleGeometry(0.026, 0.1, 6, 10), -0.17, -0.14, 0.02, -0.5)
    add(new T.SphereGeometry(0.1, 20, 14), -0.2, -0.22, -0.05, 0).scale.set(1, 1.1, 0.55)
    add(new T.CylinderGeometry(0.062, 0.09, 0.6, 20), -0.27, -0.56, -0.06, -0.2)
    this.eye.position.set(64.7, mirrorSpot.y, mirrorSpot.z - 0.15)
    this.eye.rotation.set(0, mirrorSpot.yaw, 0, 'YXZ')
  }

  private canvas?: HTMLCanvasElement
  get photo() { return this.canvas ??= this.take() }

  private shared?: T.CanvasTexture
  private get texture() {
    if (!this.shared) {
      this.shared = new T.CanvasTexture(this.photo)
      this.shared.colorSpace = T.SRGBColorSpace
      this.shared.anisotropy = 4
    }
    return this.shared
  }

  // The lamp sways from side to side, as if somebody were walking with it.
  sway(seconds: number) {
    const calm = this.still.matches ? 0.35 : 1
    const { x, y, z } = mirrorSpot
    this.carrier.position.set(x - 0.9 + 0.16 * seconds, y + 0.03 * calm * Math.sin(seconds * 5), z + 0.42 * calm * Math.sin(seconds * 1.3))
    this.carrier.rotation.set(0.05 * calm * Math.sin(seconds * 2.6), mirrorSpot.yaw + 0.22 * calm * Math.sin(seconds * 1.3 + 0.8), 0, 'YXZ')
    this.carrier.updateMatrixWorld()
  }

  // `by` times the size at which the picture fills the height, `at` in the middle.
  private drawPrint(renderer: T.WebGLRenderer, aspect: number, opacity: number, by = 1, x = 0, y = 0) {
    if (!this.paper.map) {
      this.paper.map = this.texture
      this.paper.needsUpdate = true
    }
    const { height, top, bottom } = picture
    this.paper.opacity = opacity
    this.print.scale.set(printSize.width / height / aspect * by, printSize.height / height * by, 1)
    // The white edge is deeper below the picture.
    this.print.position.set(-x * by / aspect, (-y - (bottom - top) / height) * by, 0)
    renderer.render(this.prints, this.flat)
  }

  // Beside the lamp, clear of the joystick. It sinks out of view as `up` goes to 0.
  carry(renderer: T.WebGLRenderer, aspect: number, up: number) {
    if (!this.carriedPaper.map) {
      this.carriedPaper.map = this.texture
      this.carriedPaper.needsUpdate = true
    }
    const fit = Math.min(1, aspect / 1.6)
    this.carried.scale.setScalar(fit)
    this.carried.position.set(-0.2 * fit, -0.31 - 0.5 * (1 - T.MathUtils.smoothstep(up, 0, 1)), -1.7)
    this.carried.rotation.set(-0.15, 0.12, 0.1)
    this.carriedCamera.aspect = aspect
    this.carriedCamera.updateProjectionMatrix()
    const { autoClear } = renderer
    renderer.autoClear = false
    renderer.clearDepth()
    renderer.render(this.carriedScene, this.carriedCamera)
    renderer.autoClear = autoClear
  }

  // Held over the window, where it was taken from.
  overlay(renderer: T.WebGLRenderer, aspect: number, opacity: number) {
    const { autoClear } = renderer
    renderer.autoClear = false
    this.drawPrint(renderer, aspect, opacity)
    renderer.autoClear = autoClear
  }

  draw(renderer: T.WebGLRenderer, aspect: number, truth: Truth) {
    if (!truth.active) return
    const { autoClear } = renderer
    renderer.autoClear = false
    this.cover.material.opacity = truth.dark
    renderer.render(this.covers, this.flat)

    // Photo and arm share one frame, so the closer look keeps them together.
    const t = this.still.matches ? 1 : truth.closer
    const by = T.MathUtils.lerp(zoom.far, zoom.near, t)
    const x = watchAt.x * t, y = watchAt.y * t
    if (truth.photo) this.drawPrint(renderer, aspect, truth.photo, by, x, y)
    if (truth.arm) {
      poseArm(this.arm, 0.5 * (1 - truth.arm))
      this.camera.aspect = aspect
      this.camera.setViewOffset(aspect, 1, (aspect + x) / 2 - aspect / by / 2, (1 - y) / 2 - 1 / by / 2, aspect / by, 1 / by)
      renderer.clearDepth()
      renderer.render(this.scene, this.camera)
    }
    renderer.autoClear = autoClear
  }
}
