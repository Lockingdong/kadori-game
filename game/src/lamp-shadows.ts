import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { atTurn, crowd, rooms, wardens } from './crowd'
import { lantern } from './lantern'

// A single depth image from the bulb. Only the figures cast into it, never
// the park or the flashlight itself.
export class LampShadows {
  private eye = new T.PerspectiveCamera(74, 1, 0.16, 12)
  private scene = new T.Scene()
  private depth = new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide })
  private target?: T.WebGLRenderTarget
  private last = new T.Vector3(Infinity, 0, 0)
  private aim = new T.Vector3()
  private simple?: boolean
  private proxies = new T.Group()
  private detailed = new T.Group()

  private prepare(simple: boolean) {
    this.scene.clear()
    this.scene.overrideMaterial = this.depth
    if (simple && !this.proxies.children.length) {
      // One draw for all of a kind: ears and sloping shoulders over a torn
      // robe, or a child in one with a knot of hair, as tall as the models.
      const grown = mergeGeometries([
        new T.SphereGeometry(0.13, 10, 7).scale(0.9, 1.2, 1).translate(0, 1.76, 0.02),
        new T.CylinderGeometry(0.07, 0.3, 0.2, 10).scale(1, 1, 0.5).translate(0, 1.5, 0),
        new T.CylinderGeometry(0.3, 0.27, 1, 10).scale(1, 1, 0.5).translate(0, 0.9, 0),
        ...[-1, 1].map(side => new T.CylinderGeometry(0.06, 0.11, 0.5, 6).rotateZ(side * 0.32).translate(0.33 * side, 1.2, 0)),
        ...[-1, 1].map(side => new T.CylinderGeometry(0.06, 0.05, 0.42, 6).translate(0.11 * side, 0.21, 0)),
        ...[-1, 1].map(side => new T.ConeGeometry(0.03, 0.12, 5).rotateZ(side * -0.5).translate(0.1 * side, 1.9, 0)),
      ])
      const child = mergeGeometries([
        new T.SphereGeometry(0.14, 10, 7).scale(1, 1.12, 0.9).translate(0, 1.06, 0),
        new T.SphereGeometry(0.035, 6, 4).translate(0, 1.225, 0),
        new T.CylinderGeometry(0.15, 0.2, 0.41, 10).scale(1, 1, 0.74).translate(0, 0.68, 0),
        new T.CylinderGeometry(0.17, 0.205, 0.38, 10).scale(1, 1, 0.72).translate(0, 0.31, 0),
        ...[-1, 1].map(side => new T.CylinderGeometry(0.04, 0.065, 0.36, 6).rotateZ(side * 0.3).translate(0.185 * side, 0.68, 0.03)),
        new T.BoxGeometry(0.42, 0.12, 0.32).translate(0, 0.06, 0),
      ])
      // Bare cane hardly casts any.
      for (const [shape, stands] of [[grown, wardens], [child, crowd.flat().filter(({ kind }) => kind !== 'bones')]] as const) {
        const figures = new T.InstancedMesh(shape, this.depth, stands.length)
        stands.forEach(({ x, z, turn }, i) => figures.setMatrixAt(i, new T.Matrix4().makeRotationY(turn).setPosition(x, 0, z)))
        this.proxies.add(figures)
      }
    } else if (!simple && !this.detailed.children.length) {
      // The instance matrices are static. Share the actual body and clothing geometry.
      for (const room of [...rooms, atTurn]) {
        const copy = room.clone()
        copy.visible = true
        this.detailed.add(copy)
      }
    }
    this.scene.add(simple ? this.proxies : this.detailed)
    this.simple = simple
  }

  // Draws it again next time, wherever the light is.
  forget() { this.last.x = Infinity }

  render(renderer: T.WebGLRenderer, low: boolean) {
    const { lampAt: { value: at }, lampTo: { value: dir }, shadowStep } = lantern
    if (!lantern.lampLevel.value || at.x < 32 || at.x > 69 || at.z < 11 || at.z > 27.5) {
      shadowStep.value = 0
      return
    }
    const simple = low || !rooms[0].children.length || !atTurn.children.length
    const size = low ? 256 : 768
    if (shadowStep.value && this.simple === simple && this.target?.width === size &&
      this.last.distanceToSquared(at) < (low ? 0.000225 : 0.000004) &&
      this.aim.distanceToSquared(dir) < (low ? 0.0004 : 0.000004)) return
    if (this.simple !== simple) this.prepare(simple)
    this.last.copy(at)
    this.aim.copy(dir)
    if (!this.target) {
      this.target = new T.WebGLRenderTarget(size, size, { depthTexture: new T.DepthTexture(size, size) })
    }
    this.target.setSize(size, size)
    this.eye.position.copy(at)
    this.eye.lookAt(at.x + dir.x, at.y + dir.y, at.z + dir.z)
    this.eye.updateMatrixWorld()
    const previous = renderer.getRenderTarget()
    renderer.setRenderTarget(this.target)
    renderer.render(this.scene, this.eye)
    renderer.setRenderTarget(previous)
    lantern.shadowMapLamp.value = this.target.depthTexture!
    lantern.shadowView.value.multiplyMatrices(this.eye.projectionMatrix, this.eye.matrixWorldInverse)
    shadowStep.value = 1 / size
  }
}
