import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { model } from './flashlight'
import { glimpse } from './glimpse'
import { glass, lantern, litByLamp } from './lantern'
import { picture } from './paper'
import { rides } from './progress'
import { sheetSize } from './sheet'
import { weather } from './signwork'

// Seen only in the mirror: the light and the notice, with nobody holding them.
export const mirrorOnly = 1
const across = 18, down = 30
const cloth = { width: glass.width + 0.4, top: glass.y + glass.height / 2 + 0.13 }
const slideTime = 2.2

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

// An old bed sheet: folded away for years, then hung up in the damp.
function stained() {
  const face = document.createElement('canvas')
  face.width = 512
  face.height = 768
  const ctx = face.getContext('2d')!
  ctx.fillStyle = '#8d8674'
  ctx.fillRect(0, 0, 512, 768)
  // Threads, then the creases it was folded along.
  for (let i = 0; i < 512; i += 2) {
    ctx.fillStyle = i % 4 ? '#00000008' : '#ffffff07'
    ctx.fillRect(i, 0, 1, 768)
    ctx.fillRect(0, i * 1.5, 512, 1)
  }
  for (const [x, y, w, h] of [[128, 0, 2, 768], [256, 0, 2, 768], [384, 0, 2, 768], [0, 192, 512, 2], [0, 384, 512, 2], [0, 576, 512, 2]]) {
    ctx.fillStyle = '#5a53441c'
    ctx.fillRect(x, y, w, h)
    ctx.fillStyle = '#fff6dd10'
    ctx.fillRect(x + (w < h ? 2 : 0), y + (w < h ? 0 : 2), w, h)
  }
  weather(ctx, 512, 768, 83, 0)
  // Tide marks where water rose and dried.
  ctx.strokeStyle = '#4d3f2433'
  for (const [x, y, r] of [[90, 690, 120], [430, 740, 150], [330, 90, 70]]) {
    ctx.fillStyle = '#4d3f241c'
    ctx.beginPath()
    for (let i = 0; i <= 40; i++) {
      const a = i / 40 * 2 * Math.PI, far = r * (1 + 0.12 * Math.sin(a * 3 + x) + 0.06 * Math.sin(a * 7 + y))
      ctx.lineTo(x + far * Math.cos(a), y + far * Math.sin(a) * 0.8)
    }
    ctx.closePath()
    ctx.lineWidth = 4
    ctx.fill()
    ctx.stroke()
  }
  const map = new T.CanvasTexture(face)
  map.colorSpace = T.SRGBColorSpace
  return map
}

// Beside the side door of the office, under a sheet until the notice is whole.
export class Mirror {
  private mirror: Reflector
  // Stands in for the reflection from too far away to matter.
  private dull: T.Mesh
  private sheet: T.Mesh<T.PlaneGeometry>
  readonly torch = model()
  private glow: T.Sprite
  private notice: T.Mesh
  private bare = false
  private time = slideTime
  // Seconds it has been looked into since the sheet came down.
  looked = 0

  constructor(group: T.Group) {
    const pane = new T.PlaneGeometry(glass.width, glass.height)
    this.mirror = new Reflector(pane, { color: 0x737a78, multisample: 4 })
    this.dull = new T.Mesh(pane, litByLamp(new T.MeshLambertMaterial({ color: 0x59646a })))
    for (const face of [this.mirror, this.dull]) {
      face.position.set(glass.x, glass.y, glass.z)
      face.rotation.y = Math.PI
      group.add(face)
    }
    this.sheet = new T.Mesh(new T.PlaneGeometry(1, 1, across, down),
      litByLamp(new T.MeshLambertMaterial({ map: stained(), side: T.DoubleSide })))
    this.sheet.frustumCulled = false
    group.add(this.sheet)

    this.torch.scale.setScalar(0.85)
    this.torch.traverse(part => {
      if (part instanceof T.Mesh) litByLamp(part.material)
    })
    this.glow = new T.Sprite(new T.SpriteMaterial({ map: disc(), depthWrite: false, blending: T.AdditiveBlending }))
    this.glow.scale.setScalar(0.22)
    const map = new T.CanvasTexture(picture(['first', ...rides, 'office']))
    map.colorSpace = T.SRGBColorSpace
    this.notice = new T.Mesh(new T.PlaneGeometry(sheetSize.width * 0.6, sheetSize.height * 0.6),
      litByLamp(new T.MeshBasicMaterial({ map, color: 0xd6d6d6, alphaTest: 0.5, side: T.DoubleSide })))
    for (const thing of [this.torch, this.glow, this.notice]) {
      thing.traverse(part => part.layers.set(mirrorOnly))
      group.add(thing)
    }
    this.set(false)
  }

  // As it is, without the sheet sliding.
  set(bare: boolean) {
    this.bare = bare
    this.time = bare ? slideTime : 0
    this.looked = 0
    lantern.mirrored.value = Number(bare)
    this.drape()
  }

  reveal() {
    this.set(false)
    this.bare = true
    lantern.mirrored.value = 1
  }

  // `carried` while the notice is still in hand. Returns whether the view changed.
  step(seconds: number, carried: boolean, view: T.PerspectiveCamera) {
    const { x, z } = view.position
    // Only drawn where it can be seen, which includes the window.
    this.mirror.visible = this.bare && x > 12 && x < 29 && z > 11 && z < glass.z
    this.dull.visible = !this.mirror.visible
    const { lampAt: { value: at }, lampTo: { value: to } } = lantern
    this.torch.position.copy(at)
    this.torch.lookAt(at.clone().sub(to))
    this.glow.position.copy(at).addScaledVector(to, 0.15)
    this.glow.material.opacity = 0.15 + 0.6 * Math.max(0, to.z)
    // Held out on the other side, the printed face away from whoever holds it.
    const flat = Math.hypot(to.x, to.z) || 1, ax = to.x / flat, az = to.z / flat
    this.notice.visible = carried
    this.notice.position.set(x + ax * 0.34 + az * 0.26, view.position.y - 0.2, z + az * 0.34 - ax * 0.26)
    this.notice.rotation.set(-0.12, Math.atan2(ax, az), 0, 'YXZ')
    if (!this.bare) return false
    if (this.time >= slideTime) {
      this.looked += seconds * glimpse(view, this.notice.position)
      return false
    }
    this.time = Math.min(slideTime, this.time + seconds)
    this.drape()
    return true
  }

  // Half the screen is enough behind old glass.
  size(width: number, height: number, low: boolean) {
    const scale = Math.min(0.6, (low ? 480 : 720) / width)
    this.mirror.getRenderTarget().setSize(Math.round(width * scale), Math.round(height * scale))
  }

  // Lets the mirror alone see what hangs in it.
  watch(view: T.PerspectiveCamera) {
    (this.mirror as unknown as { getReflectionCamera(camera: T.Camera): T.Camera })
      .getReflectionCamera(view).layers.enable(mirrorOnly)
  }

  // One corner slips first, then all of it runs down into a heap.
  private drape() {
    const at = this.sheet.geometry.attributes.position
    for (let i = 0; i < at.count; i++) {
      const u = i % (across + 1) / across, v = Math.floor(i / (across + 1)) / down
      const t = Math.max(0, this.time - 0.5 * u)
      const fold = Math.sin(u * 23 + Math.sin(u * 9)) , hang = cloth.top * (1 - v) + 0.02
      const heap = 0.03 + 0.1 * (1 - v) * (0.6 + 0.4 * Math.sin(u * 7 + v * 19))
      const y = Math.max(heap, hang - 1.7 * t * t)
      // Whatever has reached the floor spreads out over it.
      const down01 = hang > heap ? Math.min(1, (hang - y) / (hang - heap)) : 1
      const piled = T.MathUtils.smoothstep(down01, 0.75, 1) * Math.min(1, this.time)
      const out = 0.1 + 0.02 * fold * (0.4 + v) + piled * (0.05 + 0.13 * Math.abs(Math.sin(v * 14 + u * 5)))
      at.setXYZ(i, glass.x + (0.5 - u) * cloth.width * (1 + 0.03 * piled * fold), y, glass.z - out)
    }
    at.needsUpdate = true
    this.sheet.geometry.computeVertexNormals()
  }
}
