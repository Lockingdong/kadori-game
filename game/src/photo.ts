import * as T from 'three'
import { createArm } from './hand'
import type { Spot } from './compare'

// The family photo is taken from the live park, from the same spot and angle
// the player has to find by the office window, so the two always match. The
// people are painted in, and the raised arm is the player's own model.
export const photoSpot: Spot = { x: 21, y: 1.18, z: 19.9, yaw: Math.PI / 2 + 0.27, pitch: 0.06 }
export const photoFov = 40
export const picture = { width: 900, height: 600, side: 42, top: 42, bottom: 120 }
export const printSize = {
  width: picture.width + 2 * picture.side, height: picture.height + picture.top + picture.bottom,
}

// Where the arm is held up, as seen by a camera of `armFov` at the origin.
export const armFov = 35
export const armPose = { x: 0.21, y: 0.02, z: -2, scale: 0.6, turn: 1.68 }
export function poseArm(arm: T.Object3D, below = 0) {
  arm.position.set(armPose.x, armPose.y - below, armPose.z)
  arm.rotation.set(0, 0, armPose.turn)
  arm.scale.setScalar(armPose.scale)
}
// The watch on that arm, from the centre of the picture in half heights.
export const watchAt = (() => {
  const reach = -0.22 * armPose.scale
  const half = -armPose.z * Math.tan(T.MathUtils.degToRad(armFov / 2))
  return { x: (armPose.x + reach * Math.cos(armPose.turn)) / half, y: (armPose.y + reach * Math.sin(armPose.turn)) / half }
})()

type Tone = (r: number, g: number, b: number) => [number, number, number]

// Reads a view as a picture. Without a background the rest stays transparent.
function shoot(renderer: T.WebGLRenderer, scene: T.Scene, camera: T.Camera, tone: Tone) {
  const { width, height } = picture
  const target = new T.WebGLRenderTarget(width, height, { type: T.HalfFloatType, samples: 4 })
  const colour = renderer.getClearColor(new T.Color()), alpha = renderer.getClearAlpha()
  renderer.setClearColor(0, 0)
  renderer.setRenderTarget(target)
  renderer.clear()
  renderer.render(scene, camera)
  const data = new Uint16Array(width * height * 4)
  renderer.readRenderTargetPixels(target, 0, 0, width, height, data)
  renderer.setRenderTarget(null)
  renderer.setClearColor(colour, alpha)
  target.dispose()

  const canvas = document.createElement('canvas')
  Object.assign(canvas, { width, height })
  const ctx = canvas.getContext('2d')!
  const image = ctx.createImageData(width, height)
  const at = T.DataUtils.fromHalfFloat
  const encode = (v: number) => 255 * Math.min(1, Math.max(0, v)) ** (1 / 2.2)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const from = ((height - 1 - y) * width + x) * 4, to = (y * width + x) * 4
    const a = at(data[from + 3])
    if (a <= 0) continue
    // Smoothed edges are stored already faded.
    tone(at(data[from]) / a, at(data[from + 1]) / a, at(data[from + 2]) / a)
      .forEach((v, i) => { image.data[to + i] = encode(v) })
    image.data[to + 3] = 255 * Math.min(1, a)
  }
  ctx.putImageData(image, 0, 0)
  return canvas
}

type Ctx = CanvasRenderingContext2D
function shape(ctx: Ctx, fill: string, draw: () => void) {
  ctx.fillStyle = fill
  ctx.beginPath()
  draw()
  ctx.fill()
}

// Head and shoulders, with the origin between the eyes and a head about two units high.
function paintChild(ctx: Ctx, smiling: boolean) {
  const skin = '#dba987', hair = '#241d1a'
  // Shirt with a dark collar, as in concept-art/family.png.
  shape(ctx, '#dcae4a', () => {
    ctx.moveTo(-0.38, 1.02)
    ctx.quadraticCurveTo(-1.3, 1.15, -1.5, 1.9)
    ctx.lineTo(-1.62, 4.2)
    ctx.lineTo(1.62, 4.2)
    ctx.lineTo(1.5, 1.9)
    ctx.quadraticCurveTo(1.3, 1.15, 0.38, 1.02)
  })
  shape(ctx, '#2f4f4c', () => ctx.ellipse(0, 1.08, 0.52, 0.27, 0, 0, 7))
  shape(ctx, skin, () => ctx.ellipse(0, 0.98, 0.4, 0.24, 0, 0, 7))
  shape(ctx, '#c8946f', () => ctx.rect(-0.29, 0.6, 0.58, 0.42))
  for (const side of [-1, 1]) shape(ctx, skin, () => ctx.ellipse(side * 0.8, 0.12, 0.14, 0.23, 0, 0, 7))
  shape(ctx, skin, () => ctx.ellipse(0, 0.08, 0.78, 0.88, 0, 0, 7))
  // A bowl cut with a straight fringe.
  shape(ctx, hair, () => {
    ctx.moveTo(-0.84, 0.1)
    ctx.bezierCurveTo(-1.02, -1.5, 1.02, -1.5, 0.84, 0.1)
    ctx.lineTo(0.72, 0.12)
    ctx.lineTo(0.66, -0.3)
    ctx.quadraticCurveTo(0, -0.36, -0.66, -0.3)
    ctx.lineTo(-0.72, 0.12)
  })
  ctx.strokeStyle = hair
  ctx.lineCap = 'round'
  for (const side of [-1, 1]) {
    ctx.lineWidth = 0.05
    ctx.beginPath()
    ctx.moveTo(side * 0.46, -0.17)
    ctx.quadraticCurveTo(side * 0.32, -0.23, side * 0.18, -0.17)
    ctx.stroke()
    if (smiling) {
      ctx.lineWidth = 0.07
      ctx.beginPath()
      ctx.arc(side * 0.32, 0.1, 0.13, Math.PI * 1.1, Math.PI * 1.9)
      ctx.stroke()
    } else shape(ctx, hair, () => ctx.ellipse(side * 0.32, 0.03, 0.085, 0.075, 0, 0, 7))
  }
  ctx.strokeStyle = '#b97f60'
  ctx.lineWidth = 0.05
  ctx.beginPath()
  ctx.arc(0, 0.27, 0.09, 0.4, Math.PI - 0.4)
  ctx.stroke()
  if (smiling) shape(ctx, '#fff6ea', () => ctx.arc(0, 0.42, 0.28, 0.12, Math.PI - 0.12))
  ctx.strokeStyle = '#9c4f40'
  ctx.lineWidth = 0.045
  ctx.beginPath()
  if (smiling) ctx.arc(0, 0.42, 0.28, 0.12, Math.PI - 0.12)
  else {
    ctx.moveTo(-0.2, 0.56)
    ctx.lineTo(0.2, 0.56)
  }
  ctx.closePath()
  ctx.stroke()
}

// The adult beside the child. The frame cuts the face off, as it always has.
function paintAdult(ctx: Ctx) {
  shape(ctx, '#56583f', () => {
    ctx.moveTo(-0.5, -0.2)
    ctx.quadraticCurveTo(-1.9, 0.05, -2.2, 1.3)
    ctx.lineTo(-2.4, 9)
    ctx.lineTo(2.5, 9)
    ctx.lineTo(2.3, 1.3)
    ctx.quadraticCurveTo(2, 0.05, 0.6, -0.2)
  })
  shape(ctx, '#c99873', () => ctx.rect(-0.42, -1.6, 0.95, 1.7))
  shape(ctx, '#e2d3c1', () => {
    ctx.moveTo(-0.4, -0.1)
    ctx.lineTo(0.55, -0.1)
    ctx.lineTo(0.5, 8)
    ctx.lineTo(-0.2, 8)
  })
  for (const side of [-1, 1]) shape(ctx, '#bba176', () => {
    ctx.moveTo(0.06 + side * 0.4, -0.5)
    ctx.lineTo(0.06 + side * 1.05, 0.1)
    ctx.lineTo(0.06 + side * 0.4, 0.85)
  })
}

function grain(ctx: Ctx, width: number, height: number, strength: number) {
  const image = ctx.getImageData(0, 0, width, height)
  let seed = 7
  for (let i = 0; i < image.data.length; i += 4) {
    seed = seed * 16807 % 2147483647
    const shift = strength * (seed / 2147483647 - 0.5)
    for (let c = 0; c < 3; c++) image.data[i + c] += shift
  }
  ctx.putImageData(image, 0, 0)
}

// The booth's own mark, printed on the white edge.
function wheelMark(ctx: Ctx, x: number, y: number, r: number) {
  ctx.strokeStyle = '#a8352c'
  ctx.lineWidth = r * 0.07
  ctx.beginPath()
  ctx.arc(x, y, r, 0, 7)
  ctx.moveTo(x + r * 0.5, y)
  ctx.arc(x, y, r * 0.5, 0, 7)
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6
    ctx.moveTo(x, y)
    ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a))
  }
  for (const side of [-1, 1]) {
    ctx.moveTo(x, y)
    ctx.lineTo(x + side * r * 0.6, y + r * 1.35)
  }
  ctx.moveTo(x - r, y + r * 1.35)
  ctx.lineTo(x + r, y + r * 1.35)
  ctx.stroke()
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6
    shape(ctx, '#a8352c', () => ctx.arc(x + r * 1.05 * Math.cos(a), y + r * 1.05 * Math.sin(a), r * 0.13, 0, 7))
  }
}

// The scene should already look the way it did that afternoon.
export function takePhoto(renderer: T.WebGLRenderer, scene: T.Scene) {
  const { width, height, side, top } = picture
  const camera = new T.PerspectiveCamera(photoFov, width / height, 0.1, 320)
  camera.position.set(photoSpot.x, photoSpot.y, photoSpot.z)
  camera.rotation.set(photoSpot.pitch, photoSpot.yaw, 0, 'YXZ')
  // Old film: warm, and never quite black.
  const day = shoot(renderer, scene, camera, (r, g, b) => [r * 1.12 + 0.035, g * 0.98 + 0.03, b * 0.78 + 0.03])

  const studio = new T.Scene()
  const arm = createArm(false)
  poseArm(arm)
  const sun = new T.DirectionalLight(0xfff0d8, 2.4)
  sun.position.set(1, 2, 3)
  studio.add(arm, sun, new T.HemisphereLight(0xffffff, 0xb09a88, 1.6))
  const raised = shoot(renderer, studio, new T.PerspectiveCamera(armFov, width / height, 0.1, 10),
    (r, g, b) => [r * 1.02 + 0.02, g * 0.97 + 0.02, b * 0.85 + 0.02])

  const canvas = document.createElement('canvas')
  Object.assign(canvas, printSize)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#eee3cc'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.save()
  ctx.translate(side, top)
  ctx.beginPath()
  ctx.rect(0, 0, width, height)
  ctx.clip()
  ctx.drawImage(day, 0, 0)
  function place(x: number, y: number, size: number, draw: () => void) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(size, size)
    draw()
    ctx.restore()
  }
  place(24, 78, 66, () => paintAdult(ctx))
  place(432, 360, 80, () => paintChild(ctx, true))
  ctx.drawImage(raised, 0, 0)
  // The whole print has yellowed together.
  ctx.fillStyle = '#d9a65a2e'
  ctx.fillRect(0, 0, width, height)
  ctx.restore()
  ctx.strokeStyle = '#fff8e680'
  ctx.lineWidth = 2
  for (const [x1, y1, x2, y2] of [[0, 90, 120, 0], [printSize.width, 600, 840, printSize.height]]) {
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.stroke()
  }
  wheelMark(ctx, printSize.width - 92, height + top + 48, 30)
  grain(ctx, canvas.width, canvas.height, 14)
  return canvas
}

// The same child, copied in grey for the notice.
export function paintPortrait() {
  const canvas = document.createElement('canvas')
  Object.assign(canvas, { width: 300, height: 360 })
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#b9b2a4'
  ctx.fillRect(0, 0, 300, 360)
  ctx.translate(150, 165)
  ctx.scale(88, 88)
  paintChild(ctx, false)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  const image = ctx.getImageData(0, 0, 300, 360)
  for (let i = 0; i < image.data.length; i += 4) {
    const [r, g, b] = image.data.subarray(i, i + 3)
    const grey = 24 + 0.82 * (0.3 * r + 0.59 * g + 0.11 * b)
    image.data.set([grey * 1.02, grey, grey * 0.93], i)
  }
  ctx.putImageData(image, 0, 0)
  grain(ctx, 300, 360, 46)
  return canvas
}
