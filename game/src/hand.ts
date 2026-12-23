import * as T from 'three'
import { gold, iron } from './greybox'

// The watch stopped here for good. The family photo is made with this same arm,
// so the time, the chip in the rim and the size of the hand always agree.
const stopped = { hour: 4, minute: 52, second: 17 }
// Upper right of the rim, as a share of a full turn.
const chip = 0.13
const rise = 0.5
export const handTime = 4

function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const face = document.createElement('canvas')
  Object.assign(face, { width, height })
  draw(face.getContext('2d')!)
  const map = new T.CanvasTexture(face)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return new T.MeshBasicMaterial({ map, transparent: true })
}

const dial = () => canvasTexture(256, 256, ctx => {
  const disc = (r: number, color: string) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(128, 128, r, 0, 7)
    ctx.fill()
  }
  disc(126, '#b98f4e')
  disc(108, '#efe4c8')
  ctx.lineCap = 'round'
  function spoke(turn: number, from: number, to: number, width: number, color: string) {
    const angle = turn * Math.PI * 2
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(128 + from * Math.sin(angle), 128 - from * Math.cos(angle))
    ctx.lineTo(128 + to * Math.sin(angle), 128 - to * Math.cos(angle))
    ctx.stroke()
  }
  for (let i = 0; i < 12; i++) spoke(i / 12, i % 3 ? 92 : 84, 99, i % 3 ? 4 : 8, '#3a3026')
  const { hour, minute, second } = stopped
  spoke((hour + minute / 60) / 12, -10, 52, 13, '#211b16')
  spoke(minute / 60, -14, 82, 8, '#211b16')
  spoke(second / 60, -20, 88, 3, '#a8352c')
  disc(8, '#211b16')
  // The chip, with a crack running in from it.
  spoke(chip, 70, 106, 2, '#6d6453')
  const x = 128 + 127 * Math.sin(chip * Math.PI * 2), y = 128 - 127 * Math.cos(chip * Math.PI * 2)
  // A dark broken edge, so it can be told from the skin behind it.
  for (const [mode, r] of [['source-atop', 34], ['destination-out', 25]] as const) {
    ctx.globalCompositeOperation = mode
    ctx.fillStyle = '#2a1d14'
    ctx.beginPath()
    ctx.arc(x, y, r, 0, 7)
    ctx.fill()
  }
})

const ticketFace = () => canvasTexture(384, 192, ctx => {
  ctx.fillStyle = '#ecd08c'
  ctx.fillRect(0, 0, 384, 192)
  ctx.fillStyle = '#a8352c'
  ctx.fillRect(0, 0, 384, 20)
  ctx.fillRect(0, 172, 384, 20)
  ctx.fillRect(318, 0, 5, 192)
  ctx.textAlign = 'center'
  ctx.font = 'bold 42px serif'
  ctx.fillText('卡哆里樂園', 190, 88)
  ctx.fillStyle = '#302d27'
  ctx.font = '28px serif'
  ctx.fillText('兒童入園券', 190, 138)
})

// A small left forearm, bare below a short sleeve, with the hand towards +x.
// Either holding the ticket or raised empty, back of the hand to the viewer.
export function createArm(holding: boolean) {
  const arm = new T.Group()
  const skin = new T.MeshLambertMaterial({ color: 0xd9a27e })
  const add = (shape: T.BufferGeometry, material: T.Material, x: number, y: number, z: number, turn = 0) => {
    const part = new T.Mesh(shape, material)
    part.position.set(x, y, z)
    part.rotation.z = turn
    arm.add(part)
    return part
  }
  const across = -Math.PI / 2
  add(new T.CylinderGeometry(0.076, 0.13, 0.9, 20), skin, -0.82, 0, 0, across)
  add(new T.CylinderGeometry(0.066, 0.076, 0.5, 20), skin, -0.25, 0, 0, across)
  add(new T.SphereGeometry(0.115, 20, 14), skin, 0.06, 0, 0).scale.set(1.15, 0.92, 0.55)
  // Fingers lie over one edge of the ticket, the thumb on top of it.
  for (let i = 0; i < 4; i++)
    add(new T.CapsuleGeometry(0.025, 0.1 - 0.012 * i, 6, 10), skin, 0.2 - 0.01 * i, 0.06 - 0.05 * i, 0.025, across - 0.06 * i)
  const thumb = holding ? 1 : -1
  add(new T.CapsuleGeometry(0.028, 0.1, 6, 10), skin, 0.1, 0.13 * thumb, 0.035, -0.75 * thumb)
  if (holding) add(new T.PlaneGeometry(0.52, 0.26), ticketFace(), 0.38, 0.1, 0.012, 0.12)

  add(new T.CylinderGeometry(0.082, 0.082, 0.085, 24), new T.MeshLambertMaterial({ color: 0x4b3022 }), -0.22, 0, 0, across)
  add(new T.CylinderGeometry(0.09, 0.09, 0.02, 32), new T.MeshLambertMaterial({ color: iron }), -0.22, 0, 0.082).rotation.x = Math.PI / 2
  add(new T.PlaneGeometry(0.22, 0.22), dial(), -0.22, 0, 0.095, -0.2)
  add(new T.BoxGeometry(0.02, 0.025, 0.02), new T.MeshLambertMaterial({ color: gold }), -0.105, 0.02, 0.08)
  return arm
}

// Drawn over the view with the ticket and the watch.
export class Hand {
  private time = Infinity
  private scene = new T.Scene()
  private camera = new T.PerspectiveCamera(35, 1, 0.1, 10)
  private arm = createArm(true)

  get active() { return this.time < handTime }

  constructor() {
    const moon = new T.DirectionalLight(0xc3d2ee, 1.5)
    moon.position.set(1, 3, 3)
    this.scene.add(this.arm, moon, new T.HemisphereLight(0xb4c2dc, 0x525c74, 1.5))
    this.arm.rotation.set(-0.12, 0, 0.2)
  }

  raise() { this.time = 0 }
  lower() { if (this.time < handTime - rise) this.time = handTime - Math.min(rise, this.time) }
  stop() { this.time = Infinity }
  step(seconds: number) { if (this.active) this.time += seconds }

  // Call last, after everything else in the view.
  draw(renderer: T.WebGLRenderer, aspect: number) {
    if (!this.active) return
    const up = T.MathUtils.smoothstep(Math.min(this.time, handTime - this.time), 0, rise)
    this.arm.scale.setScalar(0.85 * Math.min(1, aspect / 1.3))
    this.arm.position.set(-0.14, -1.05 + 0.75 * up, -2)
    this.camera.aspect = aspect
    this.camera.updateProjectionMatrix()
    const { autoClear } = renderer
    renderer.autoClear = false
    renderer.clearDepth()
    renderer.render(this.scene, this.camera)
    renderer.autoClear = autoClear
  }
}
