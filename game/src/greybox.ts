import * as T from 'three'
import { disc, slab, strip, type Area, type Paving } from './ground'
import { clad, type Surface } from './cladding'
import { litByLamp } from './lantern'
import { paintTicket } from './paper'
import { plate } from './signwork'

export type Wall = { x: number; z: number } & (
  { width: number; depth: number } | { radius: number }
)
type Point = [number, number]
// A named part of a batch that is moved later, or gives way to its model in
// models.ts and is then hidden. `matrix` is where it was built.
export type Mark = { name: string; matrix: T.Matrix4; mesh: T.InstancedMesh; index: number; hidden?: boolean }

export const iron = 0x293944, red = 0xa34436, ivory = 0xf3daac, gold = 0xe3aa59
export const teal = 0x497778, stone = 0x82756e, paving = 0xa58e78
export const green = 0x4c8a55, blue = 0x2f5da8

// Printed faces ignore the lights, so daylight.ts tints them all at once.
export const paint = new T.Color()

export function createTicket() {
  const map = new T.CanvasTexture(paintTicket(false))
  map.colorSpace = T.SRGBColorSpace
  const material = litByLamp(new T.MeshBasicMaterial({ map }))
  material.color = paint
  // Creased across the middle, with the short ends curling up from the damp.
  const shape = new T.PlaneGeometry(0.34, 0.17, 12, 2).rotateX(-Math.PI / 2)
  const at = shape.getAttribute('position')
  for (let i = 0; i < at.count; i++) {
    const x = Math.abs(at.getX(i)) / 0.17
    at.setY(i, 0.016 * x ** 3 + 0.007 * Math.max(0, 1 - 5 * x) + 0.004 * x * at.getZ(i) / 0.085)
  }
  return new T.Mesh(shape, material)
}

// All dimensions are metres. Keep static pieces batched by shape, including
// the plantings and railings. Tickets and readable signs stay separate.
export function createGreybox() {
  const group = new T.Group()
  const walls: Wall[] = []
  const cube = new T.BoxGeometry()
  const drum = new T.CylinderGeometry(1, 1, 1, 32)
  const crown = lumpy()
  const sphere = new T.SphereGeometry(1, 20, 12)
  // Upper half of a barrel running along z, for the entrance awnings.
  const barrel = new T.CylinderGeometry(1, 1, 1, 16, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2)
  type Batch = { shape: T.BufferGeometry; cover: Surface | ''; parts: { part: T.Object3D; color: number; name: string }[] }
  const batches: Batch[] = []
  const marks: Mark[] = []
  const areas: Area[] = []
  const signs: { x: number; z: number; angle: number }[] = []
  let marking = ''
  function mark(name: string, build: () => void) {
    marking = name
    build()
    marking = ''
  }
  // Painted iron unless something else is said.
  let covering: Surface | '' = ''
  function surface(kind: Surface, build: () => void) {
    const before = covering
    covering = kind
    build()
    covering = before
  }
  function piece(shape: T.BufferGeometry, x: number, y: number, z: number,
    w: number, h: number, d: number, color: number) {
    const part = new T.Object3D()
    part.position.set(x, y, z)
    part.scale.set(w, h, d)
    let batch = batches.find(batch => batch.shape === shape && batch.cover === covering)
    if (!batch) batches.push(batch = { shape, cover: covering, parts: [] })
    batch.parts.push({ part, color, name: marking })
    return part
  }
  function finish() {
    const painted = litByLamp(new T.MeshLambertMaterial(), true), growing = clad('leaves')
    const covers = new Map<string, T.Material>([['', painted]])
    for (const { shape, cover, parts } of batches) {
      if (cover && !covers.has(cover)) covers.set(cover, clad(cover))
      const material = shape === crown ? growing : covers.get(cover)!
      const mesh = new T.InstancedMesh(shape, material, parts.length)
      parts.forEach(({ part, color, name }, i) => {
        part.updateMatrix()
        mesh.setMatrixAt(i, part.matrix)
        mesh.setColorAt(i, new T.Color(color))
        if (name) marks.push({ name, matrix: part.matrix, mesh, index: i })
      })
      group.add(mesh)
    }
    batches.length = 0
    return { group, walls, marks, areas, signs }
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
  // Paving that ground.ts draws, and a plain box or disc until it does.
  function paved(kind: Paving, x: number, z: number, ...size: [number] | [number, number]) {
    areas.push({ shape: size.length === 1 ? disc(x, z, ...size) : slab(x, z, ...size), kind })
  }
  // A planar ribbon keeps path junctions level and bends the same width.
  const pathMaterial = litByLamp(new T.MeshLambertMaterial({ color: paving }))
  function path(width: number, ...points: Point[]) {
    const curve = new T.CatmullRomCurve3(points.map(([x, z]) => new T.Vector3(x, 0, z)))
    const vertices = [], indices = []
    const count = points.length * 8
    const steps = Array.from({ length: count + 1 }, (_, i) => i / count)
    areas.push({ shape: strip(steps.map(t => curve.getPoint(t)), steps.map(t => curve.getTangent(t)), width), kind: 'path' })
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
    const ribbon = new T.Mesh(road, pathMaterial)
    ribbon.name = 'ground'
    group.add(ribbon)
  }
  // One printed face. `pixels` is the texture height.
  function panel(x: number, y: number, z: number, width: number, height: number, angle: number,
    pixels: number, draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void) {
    const face = document.createElement('canvas')
    face.height = pixels
    face.width = Math.round(pixels * width / height)
    draw(face.getContext('2d')!, face.width, face.height)
    const map = new T.CanvasTexture(face)
    map.colorSpace = T.SRGBColorSpace
    const material = litByLamp(new T.MeshBasicMaterial({ map }))
    material.color = paint
    map.anisotropy = 4
    const board = new T.Mesh(new T.PlaneGeometry(width, height), material)
    board.position.set(x, y, z)
    board.rotation.y = angle
    group.add(board)
    return board
  }
  function label(text: string, x: number, y: number, z: number, angle = 0, width = 2.6) {
    const board = panel(x + 0.055 * Math.sin(angle), y, z + 0.055 * Math.cos(angle), width, width / 4, angle, 160, plate(text))
    box(x, y, z, width, width / 4, 0.1, iron).rotation.y = angle
    return board
  }
  function sign(text: string, x: number, z: number, angle = 0) {
    mark('garden', () => solid(x, z, 0.14, 0.14, 1.7, iron))
    signs.push({ x, z, angle })
    label(text, x, 2, z, angle)
  }
  return { group, walls, mark, surface, paved, box, solid, cylinder, ball, awning, foliage, path, panel, label, sign, finish }
}

// The outline of trees seen from far off: a ball pushed in and out.
function lumpy() {
  const shape = new T.IcosahedronGeometry(1, 1)
  const at = shape.getAttribute('position'), normal = shape.getAttribute('normal')
  const p = new T.Vector3()
  for (let i = 0; i < at.count; i++) {
    p.fromBufferAttribute(at, i)
    normal.setXYZ(i, p.x, p.y, p.z)
    p.multiplyScalar(0.96 + 0.11 * Math.sin(p.x * 7 + p.z * 5) * Math.cos(p.y * 6 - p.z * 4))
    at.setXYZ(i, p.x, p.y, p.z)
  }
  return shape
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
