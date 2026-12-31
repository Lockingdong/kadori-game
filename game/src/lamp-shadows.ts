import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { crowd, rooms } from './crowd'
import { lantern } from './lantern'

// A single depth image from the bulb. Only the figures cast into it, never
// the park, the mirror, or the flashlight itself.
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
      // One draw for the whole corridor, with a head, shoulders and legs.
      const proxy = mergeGeometries([
        new T.SphereGeometry(0.16, 8, 6).scale(0.9, 1.25, 1).translate(0, 1.83, 0),
        new T.CylinderGeometry(0.31, 0.21, 0.87, 8).scale(1, 1, 0.59).translate(0, 1.2, 0),
        ...[-1, 1].map(side => new T.CylinderGeometry(0.102, 0.07, 0.83, 6).translate(0.13 * side, 0.415, 0)),
      ])
      const stands = crowd.flat()
      const figures = new T.InstancedMesh(proxy, this.depth, stands.length)
      stands.forEach(({ x, z, turn }, i) => figures.setMatrixAt(i, new T.Matrix4().makeRotationY(turn).setPosition(x, 0, z)))
      this.proxies.add(figures)
    } else if (!simple && !this.detailed.children.length) {
      // The instance matrices are static. Share the actual body and clothing geometry.
      for (const room of rooms) {
        const copy = room.clone()
        copy.visible = true
        this.detailed.add(copy)
      }
    }
    this.scene.add(simple ? this.proxies : this.detailed)
    this.simple = simple
  }

  render(renderer: T.WebGLRenderer, low: boolean) {
    const { lampAt: { value: at }, lampTo: { value: dir }, shadowStep } = lantern
    if (!lantern.lampLevel.value || at.x < 32 || at.x > 69 || at.z < 11 || at.z > 27.5) {
      shadowStep.value = 0
      return
    }
    const simple = low || !rooms[0].children.length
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
