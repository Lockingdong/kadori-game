import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { glass, lantern, litByLamp } from './lantern'

// Seen only in the mirror: the light itself, with nobody holding it.
const mirrorOnly = 1

function disc() {
  const face = document.createElement('canvas')
  face.width = face.height = 64
  const ctx = face.getContext('2d')!
  const fade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  fade.addColorStop(0, '#fff')
  fade.addColorStop(0.25, '#ffe9bdcc')
  fade.addColorStop(1, '#ffd48a00')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, 64, 64)
  return new T.CanvasTexture(face)
}

// The way behind the curtain stands open. The mirror is under a sheet, as it
// must not show too early that nobody is in it. K08 moves it to the office and
// uncovers it there.
export class House {
  private mirror: Reflector
  private sheet: T.Mesh
  private glow: T.Sprite
  private bare = false

  constructor(group: T.Group) {
    const cloth = litByLamp(new T.MeshLambertMaterial({ color: 0x9c3330 }))
    for (let i = 0; i < 9; i++) {
      const fold = new T.Mesh(new T.BoxGeometry(0.108, 2.62, 0.05), cloth)
      fold.position.set(65 + i * 0.02, 1.33, 16 + (i % 2 ? 0.045 : -0.045))
      group.add(fold)
    }

    const pane = new T.PlaneGeometry(glass.width, glass.height)
    this.mirror = new Reflector(pane, { color: 0x737a78, multisample: 4 })
    this.sheet = new T.Mesh(pane, litByLamp(new T.MeshLambertMaterial({ color: 0x8d8674 })))
    for (const face of [this.mirror, this.sheet]) {
      face.position.set(glass.x, glass.y, glass.z)
      face.rotation.y = -Math.PI / 2
      group.add(face)
    }

    this.glow = new T.Sprite(new T.SpriteMaterial({ map: disc(), depthWrite: false, blending: T.AdditiveBlending }))
    this.glow.layers.set(mirrorOnly)
    this.glow.scale.setScalar(0.42)
    group.add(this.glow)
    this.uncover(false)
  }

  uncover(bare: boolean) {
    this.bare = bare
    lantern.mirrored.value = Number(bare)
    this.mirror.visible = false
    this.sheet.visible = true
  }

  // `light` once it is dawn outside. Returns whether the view changed.
  step(seconds: number, light: boolean, view: T.PerspectiveCamera) {
    const { x, z } = view.position
    // Only drawn where it can be seen.
    this.mirror.visible = this.bare && x > 54.5 && z > 16 && z < 20
    this.sheet.visible = !this.mirror.visible
    this.glow.position.copy(lantern.lampAt.value)
    const before = lantern.gloom.value
    lantern.gloom.value += T.MathUtils.clamp((light ? 0.8 : 0.3) - before, -0.5 * seconds, 0.5 * seconds)
    return before !== lantern.gloom.value
  }

  // Half the screen is enough behind old glass.
  size(width: number, height: number) {
    const scale = Math.min(0.6, 720 / width)
    this.mirror.getRenderTarget().setSize(Math.round(width * scale), Math.round(height * scale))
  }

  // Lets the mirror alone see the light that hangs in it.
  watch(view: T.PerspectiveCamera) {
    (this.mirror as unknown as { getReflectionCamera(camera: T.Camera): T.Camera })
      .getReflectionCamera(view).layers.enable(mirrorOnly)
  }
}
