import * as T from 'three'
import { litByLamp } from './lantern'

export type Wall = { x: number; z: number } & (
  { width: number; depth: number } | { radius: number }
)
type Point = [number, number]
// Named shapes are drawn as lines in a comparison. Batched ones can also be
// recoloured later.
export type Outline = { name: string; shape: T.BufferGeometry; matrix: T.Matrix4 }
export type Mark = Outline & { color: number; mesh: T.InstancedMesh; index: number }

export const iron = 0x293944, red = 0xa34436, ivory = 0xf3daac, gold = 0xe3aa59
export const teal = 0x497778, stone = 0x82756e, paving = 0xa58e78
export const green = 0x4c8a55, blue = 0x2f5da8

// Printed faces ignore the lights, so daylight.ts tints them all at once.
export const paint = new T.Color()

const paperMaterial = new T.MeshBasicMaterial({ color: 0xffdf92 })
const stripeMaterial = new T.MeshLambertMaterial({ color: red })
export function createTicket() {
  const geometry = new T.BoxGeometry()
  const paper = new T.Mesh(geometry, paperMaterial)
  paper.scale.set(0.34, 0.015, 0.17)
  for (const offset of [-0.39, 0.24]) {
    const stripe = new T.Mesh(geometry, stripeMaterial)
    stripe.position.set(offset, 0.52, 0)
    stripe.scale.set(0.07, 0.1, 1)
    paper.add(stripe)
  }
  return paper
}

// All dimensions are metres. Keep static pieces batched by shape, including
// the plantings and railings. Tickets and readable signs stay separate.
export function createGreybox() {
  const group = new T.Group()
  const walls: Wall[] = []
  const cube = new T.BoxGeometry()
  const drum = new T.CylinderGeometry(1, 1, 1, 32)
  const crown = new T.DodecahedronGeometry(1)
  const sphere = new T.SphereGeometry(1, 20, 12)
  // Upper half of a barrel running along z, for the entrance awnings.
  const barrel = new T.CylinderGeometry(1, 1, 1, 16, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2)
  const batches = new Map<T.BufferGeometry, { part: T.Object3D; color: number; name: string }[]>()
  const marks: Mark[] = []
  const outlines: Outline[] = []
  let marking = ''
  function mark(name: string, build: () => void) {
    marking = name
    build()
    marking = ''
  }
  // For a mesh of its own, already in world coordinates.
  function outline(name: string, shape: T.BufferGeometry) {
    outlines.push({ name, shape, matrix: new T.Matrix4() })
  }
  function piece(shape: T.BufferGeometry, x: number, y: number, z: number,
    w: number, h: number, d: number, color: number) {
    const part = new T.Object3D()
    part.position.set(x, y, z)
    part.scale.set(w, h, d)
    if (!batches.has(shape)) batches.set(shape, [])
    batches.get(shape)!.push({ part, color, name: marking })
    return part
  }
  function finish() {
    const material = litByLamp(new T.MeshLambertMaterial())
    for (const [shape, parts] of batches) {
      const mesh = new T.InstancedMesh(shape, material, parts.length)
      parts.forEach(({ part, color, name }, i) => {
        part.updateMatrix()
        mesh.setMatrixAt(i, part.matrix)
        mesh.setColorAt(i, new T.Color(color))
        if (name) marks.push({ name, shape, matrix: part.matrix, color, mesh, index: i })
      })
      group.add(mesh)
    }
    batches.clear()
    return { group, walls, marks, outlines: [...marks, ...outlines] }
  }
  function box(x: number, y: number, z: number, w: number, h: number, d: number, color: number) {
    return piece(cube, x, y, z, w, h, d, color)
  }
  function cylinder(x: number, y: number, z: number, r: number, h: number, color: number) {
    return piece(drum, x, y, z, r, h, r, color)
  }
  function ball(x: number, y: number, z: number, r: number, h: number, color: number) {
    return piece(sphere, x, y, z, r, h, r, color)
  }
  function awning(x: number, y: number, z: number, r: number, h: number, depth: number, color: number) {
    piece(barrel, x, y, z, r, h, depth, color)
  }
  function solid(x: number, z: number, width: number, depth: number, h: number, color: number) {
    walls.push({ x, z, width, depth })
    box(x, h / 2 - 0.04, z, width, h + 0.08, depth, color)
  }
  function foliage(x: number, y: number, z: number, r: number, h: number, color: number) {
    piece(crown, x, y, z, r, h, r, color)
  }
  // A planar ribbon keeps path junctions level and bends the same width.
  const pathMaterial = litByLamp(new T.MeshLambertMaterial({ color: paving }))
  function path(width: number, ...points: Point[]) {
    const curve = new T.CatmullRomCurve3(points.map(([x, z]) => new T.Vector3(x, 0, z)))
    const vertices = [], indices = []
    const count = points.length * 8
    for (let i = 0; i <= count; i++) {
      const { x, z } = curve.getPoint(i / count)
      const tangent = curve.getTangent(i / count)
      for (const side of [-width / 2, width / 2]) {
        vertices.push(x + side * tangent.z, 0, z - side * tangent.x)
      }
      const a = i * 2
      if (i) indices.push(a - 2, a, a - 1, a, a + 1, a - 1)
    }
    const road = new T.BufferGeometry()
    road.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    road.setIndex(indices)
    road.computeVertexNormals()
    group.add(new T.Mesh(road, pathMaterial))
  }
  // One printed face. `pixels` is the texture height.
  function panel(x: number, y: number, z: number, width: number, height: number, angle: number,
    pixels: number, draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void, lit = false) {
    const face = document.createElement('canvas')
    face.height = pixels
    face.width = Math.round(pixels * width / height)
    draw(face.getContext('2d')!, face.width, face.height)
    const map = new T.CanvasTexture(face)
    map.colorSpace = T.SRGBColorSpace
    const material = litByLamp(new T.MeshBasicMaterial({ map }))
    if (!lit) material.color = paint
    const board = new T.Mesh(new T.PlaneGeometry(width, height), material)
    board.position.set(x, y, z)
    board.rotation.y = angle
    group.add(board)
    return board
  }
  function label(text: string, x: number, y: number, z: number, angle = 0, width = 2.6, lit = false) {
    const board = panel(x + 0.055 * Math.sin(angle), y, z + 0.055 * Math.cos(angle), width, width / 4, angle, 128, ctx => {
      ctx.fillStyle = lit ? '#ffd98a' : '#252b31'
      ctx.fillRect(0, 0, 512, 128)
      ctx.strokeStyle = ctx.fillStyle = lit ? '#5a2112' : '#ffdf9c'
      ctx.lineWidth = 4
      ctx.strokeRect(7, 7, 498, 114)
      ctx.font = 'bold 78px serif'
      ctx.textAlign = 'center'
      ctx.fillText(text, 256, 93, 466)
    }, lit)
    box(x, y, z, width, width / 4, 0.1, iron).rotation.y = angle
    return board
  }
  function sign(text: string, x: number, z: number, angle = 0) {
    solid(x, z, 0.14, 0.14, 1.7, iron)
    label(text, x, 2, z, angle)
  }
  return { group, walls, mark, outline, box, solid, cylinder, ball, awning, foliage, path, panel, label, sign, finish }
}

// The same red spray marks what comes down first, at the entrance and inside.
export function condemned(ctx: CanvasRenderingContext2D, w: number, h: number, ground: string) {
  ctx.fillStyle = ground
  ctx.fillRect(0, 0, w, h)
  ctx.strokeStyle = ctx.fillStyle = '#c2281d'
  ctx.lineWidth = w * 0.045
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.ellipse(w / 2, h * 0.44, w * 0.38, w * 0.36, -0.2, 0.3, 6.35)
  ctx.stroke()
  ctx.font = `bold ${w * 0.46}px serif`
  ctx.textAlign = 'center'
  ctx.fillText('拆', w / 2, h * 0.44 + w * 0.17)
  // Runs where the can was held too long.
  for (const [x, length] of [[0.27, 0.2], [0.44, 0.13], [0.7, 0.24]]) {
    ctx.lineWidth = w * 0.014
    ctx.beginPath()
    ctx.moveTo(w * x, h * 0.44 + w * 0.3)
    ctx.lineTo(w * x, h * (0.44 + length) + w * 0.3)
    ctx.stroke()
  }
}

export type Greybox = ReturnType<typeof createGreybox>
