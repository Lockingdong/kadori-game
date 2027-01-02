import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { chance, puddle, stroke } from './aged'
import { clad } from './cladding'
import { litByLamp } from './lantern'
import type { Point } from './sheet'

// The straight hall behind the door, dressed as the road to the underworld: dark
// red paint up to the chest under boards gone black, red tiles trodden pale and
// paper lanterns that do not burn. Only one stretch was ever painted with people,
// who walk the same way as the player. Nothing here stops anyone, and there is
// nothing to read. court.ts goes on from here. Ceilings and beams are in route.ts.
// The painted stretch, between two posts of the east wall, in metres from the door.
export const wall = { from: 26.9, low: 1.02, high: 3.02 }
export const stretch = { from: 3.04, long: 2.52 }
const floor = { north: 19.9, south: 26.99 }
type Ctx = CanvasRenderingContext2D
const ink = '#2e241d'

// Everything below is in metres. x is how far someone has walked in from the
// door, y is height, and everyone goes to the right. The east wall is turned over.
type Walker = {
  x: number; tall: number; robe: string; sash: string
  head?: 'hat' | 'bun' | 'cap' | 'knot'
  carries?: 'staff' | 'bundle' | 'umbrella'
  // Holds the hand of whoever goes in front, this far ahead and this high.
  hand?: [number, number]
}
const ground = 1.1, blue = '#2f454f', ochre = '#80633a', brown = '#4b3324', grey = '#56564f', moss = '#434f37', rust = '#733527'
// Someone is missing here, between the two paper children. The hand is still out.
export const eastRow: Walker[] = [
  { x: 3.35, tall: 0.92, robe: blue, sash: ochre, head: 'bun', hand: [0.34, 0.33] },
  { x: 4.38, tall: 0.97, robe: grey, sash: moss, head: 'hat', carries: 'umbrella' },
  { x: 4.92, tall: 0.9, robe: rust, sash: ochre, head: 'bun', hand: [0.34, 0.33] },
  { x: 5.33, tall: 0.6, robe: blue, sash: ochre, head: 'knot' },
]

export function blot(ctx: Ctx, points: Point[], fill: string, line = 0.007) {
  ctx.beginPath()
  // Through the middle of every side, so no corner is sharp.
  points.forEach(([x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length], mx = (x + nx) / 2, my = (y + ny) / 2
    if (i) ctx.quadraticCurveTo(x, y, mx, my)
    else ctx.moveTo(mx, my)
  })
  const [[x, y], [nx, ny]] = points
  ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2)
  ctx.fillStyle = fill
  ctx.fill()
  if (!line) return
  ctx.strokeStyle = ink
  ctx.lineWidth = line
  ctx.stroke()
}

function walker(ctx: Ctx, { x, tall, robe, sash, head, carries, hand }: Walker) {
  ctx.save()
  ctx.translate(x, ground)
  // Drawn one metre tall. A child has the larger head.
  ctx.scale(tall, tall)
  const small = tall < 0.7, r = small ? 0.088 : 0.064, top = 0.995 - r * 1.15
  if (carries === 'umbrella') blot(ctx, [[-0.17, 0.42], [-0.13, 0.4], [0.1, 0.93], [0.08, 0.96]], brown)
  for (const [at, lift] of [[-0.1, 0.02], [0.115, 0]]) blot(ctx, [[at - 0.05, lift], [at - 0.05, 0.05 + lift], [at + 0.02, 0.055 + lift], [at + 0.085, 0.02 + lift], [at + 0.07, lift - 0.005]], ink, 0)
  // The robe leans into the step.
  blot(ctx, [[-0.05, 0.82], [-0.12, 0.72], [-0.135, 0.5], [-0.17, 0.25], [-0.215, 0.05], [-0.1, 0.035], [0.02, 0.06], [0.15, 0.03], [0.17, 0.08], [0.125, 0.3], [0.115, 0.55], [0.11, 0.75], [0.05, 0.83]], robe, 0.009)
  ctx.strokeStyle = 'rgba(46,36,29,.55)'
  for (const [a, b] of [[-0.06, -0.13], [0, -0.03], [0.05, 0.08]]) stroke(ctx, [[a, 0.48], [(a + b) / 2, 0.27], [b, 0.07]], 0.006)
  blot(ctx, [[-0.14, 0.53], [-0.135, 0.49], [0.118, 0.5], [0.116, 0.545]], sash, 0.005)
  stroke(ctx, [[0.02, 0.83], [0.055, 0.7], [0.05, 0.54]], 0.008)
  if (carries === 'bundle') {
    blot(ctx, [[-0.12, 0.83], [-0.25, 0.79], [-0.28, 0.65], [-0.2, 0.55], [-0.1, 0.6], [-0.09, 0.75]], ochre)
    stroke(ctx, [[-0.12, 0.8], [0.02, 0.8], [0.1, 0.66]], 0.014)
  }
  if (carries === 'staff') {
    ctx.strokeStyle = brown
    stroke(ctx, [[0.235, 0.02], [0.225, 0.4], [0.235, 0.88]], 0.016)
  }
  // One wide sleeve, hanging or reaching out.
  const [hx, hy] = hand ? [hand[0] / tall, hand[1] / tall] : carries === 'staff' ? [0.225, 0.56] : [0.12, 0.42]
  blot(ctx, [[hx - 0.012, hy - 0.025], [hx + 0.03, hy - 0.01], [hx + 0.025, hy + 0.025], [hx - 0.02, hy + 0.03]], '#b39a76', 0.005)
  blot(ctx, [[-0.055, 0.79], [-0.06, 0.66], [hx - 0.1, hy - 0.06], [hx - 0.015, hy - 0.055], [hx + 0.005, hy + 0.04], [0.06, 0.72], [0.03, 0.81]], robe, 0.008)
  // The head is bowed. What was painted on the face has gone.
  ctx.translate(0.035, top)
  ctx.rotate(-0.24)
  blot(ctx, [[-r, 0.03], [-r * 0.8, -r], [0, -r * 1.25], [r * 0.85, -r * 0.95], [r * 1.05, 0], [r * 0.8, r], [0, r * 1.2], [-r * 0.85, r]], '#b8a07c')
  blot(ctx, [[-r * 1.08, -r * 0.55], [-r * 0.5, -r * 0.5], [-r * 0.15, r * 0.25], [r * 0.85, r * 0.55], [r * 0.6, r * 1.1], [0, r * 1.3], [-r * 0.9, r * 1.05]], ink, 0)
  stroke(ctx, [[r * 0.38, -r * 0.02], [r * 0.82, -r * 0.1]], 0.007)
  if (head === 'hat') blot(ctx, [[-0.17, 0.0], [-0.02, 0.125], [0.03, 0.125], [0.17, 0.005], [0.1, 0.02], [-0.1, 0.02]], ochre)
  if (head === 'bun') blot(ctx, [[-0.1, 0.06], [-0.11, 0.0], [-0.06, -0.01], [-0.03, 0.05], [-0.06, 0.09]], ink, 0)
  if (head === 'cap') blot(ctx, [[-0.07, 0.03], [-0.065, 0.1], [0.045, 0.1], [0.06, 0.03]], brown)
  if (head === 'knot') blot(ctx, [[-0.035, 0.09], [-0.045, 0.14], [0.03, 0.145], [0.03, 0.09]], ink, 0)
  ctx.restore()
}

// Curled clouds, as on any old painted wall.
function cloud(ctx: Ctx, x: number, y: number, size: number, tone: string) {
  const puffs: Point[] = [[-0.62, 0], [-0.3, 0.12], [0.08, 0.2], [0.42, 0.1], [0.72, 0]]
  ctx.lineWidth = 0.009
  for (const [dx, dy] of puffs) {
    const r = size * (0.34 - 0.16 * Math.abs(dx))
    ctx.beginPath()
    ctx.ellipse(x + size * dx, y + size * dy, r * 1.15, r * 0.8, 0, 0, 7)
    ctx.fillStyle = tone
    ctx.fill()
    ctx.strokeStyle = 'rgba(46,36,29,.5)'
    ctx.beginPath()
    for (let t = 0.3; t < 7.5; t += 0.2) ctx.lineTo(x + size * dx + r * (1.15 - 0.13 * t) * Math.cos(t), y + size * dy + r * (0.8 - 0.09 * t) * Math.sin(t))
    ctx.stroke()
  }
}

// The sky, the hills and the road of every picture in here, from `from` on.
export function country(ctx: Ctx, from: number, long: number, random: () => number) {
  const air = ctx.createLinearGradient(0, 1, 0, 3.1)
  air.addColorStop(0, '#85775a')
  air.addColorStop(0.5, '#6f6d5c')
  air.addColorStop(1, '#3a4648')
  ctx.fillStyle = air
  ctx.fillRect(from, 0, long, 3.3)
  // Hills a long way off, one behind the other.
  for (const [base, high, tone] of [[2.02, 0.42, '#5c6660'], [1.78, 0.36, '#686b5d'], [1.52, 0.26, '#766f57']] as const) {
    const [a, b] = [7 * random(), 7 * random()], ridge: Point[] = []
    for (let x = from - 0.1; x < from + long + 0.1; x += 0.05) ridge.push([x, base + high * (0.5 * Math.sin(1.7 * x + a) + 0.32 * Math.sin(3.9 * x + b) + 0.1 * Math.sin(11 * x))])
    ctx.fillStyle = tone
    ctx.beginPath()
    for (const [x, y] of [...ridge, [from + long + 0.1, 1], [from - 0.1, 1]]) ctx.lineTo(x, y)
    ctx.fill()
    ctx.strokeStyle = 'rgba(46,36,29,.32)'
    stroke(ctx, ridge, 0.008)
  }
  const clouds = Math.round(long * 1.3)
  for (let i = 0; i < clouds; i++) cloud(ctx, from + (i + 0.2 + 0.6 * random()) * long / clouds, 2.62 + 0.26 * random(), 0.34 + 0.2 * random(), i % 2 ? '#6d7873' : '#82806c')
}

// A picture on the boards, `long` metres wide and turned over if it is on the
// east wall: draw it in metres, and then the roof comes down on it.
export function onBoards(from: number, long: number, turned: boolean, seed: number, draw: (ctx: Ctx, random: () => number) => void) {
  const face = document.createElement('canvas'), scale = 256, high = wall.high - wall.low
  const W = face.width = Math.round(long * scale), H = face.height = Math.round(high * scale)
  const ctx = face.getContext('2d')!, random = chance(seed)
  ctx.save()
  if (turned) ctx.transform(-1, 0, 0, 1, W, 0)
  ctx.scale(scale, -scale)
  ctx.translate(-from, -wall.high)
  ctx.lineCap = ctx.lineJoin = 'round'
  draw(ctx, random)
  // Bleached all over.
  ctx.fillStyle = 'rgba(136,124,100,.17)'
  ctx.fillRect(from, 1, long, high + 0.1)
  // A frame of black and old gilt.
  for (const [inset, wide, tone] of [[0.02, 0.05, '#241b17'], [0.065, 0.018, '#8c713f']] as const) {
    ctx.strokeStyle = tone
    ctx.lineWidth = wide
    ctx.strokeRect(from + inset, wall.low + inset, long - 2 * inset, high - 2 * inset)
  }
  ctx.restore()
  for (let i = 0; i < long; i++) puddle(ctx, W * random(), H * (0.05 + 0.6 * random()), 110 + 130 * random(), random, 0.9)
  drips(ctx, W, H, Math.round(7 * long), random)
  return printed(face)
}

// Roof water, from the top edge down.
function drips(ctx: Ctx, W: number, H: number, count: number, random: () => number) {
  for (let i = 0; i < count; i++) {
    const x = W * random(), far = H * (0.15 + 0.7 * random() ** 2), wide = 3 + 16 * random()
    const run = ctx.createLinearGradient(0, 0, 0, far)
    run.addColorStop(0, `rgba(30,24,18,${0.15 + 0.3 * random()})`)
    run.addColorStop(1, 'rgba(30,24,18,0)')
    ctx.fillStyle = run
    ctx.fillRect(x, 0, wide, far)
  }
}

// Every wall without a picture: lacquer below, and above it boards that were
// painted black, or went that way. Goes back and forth along a wall, so no edge shows.
const repeat = 4
let bare: T.Material | undefined
export function linings(runs: { x: number; z: number; long: number; turn: number }[]) {
  const shapes = runs.map(({ x, z, long, turn }) => {
    const shape = new T.PlaneGeometry(long, 3.3), uv = shape.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * long / repeat + x * 0.13 + z * 0.07)
    return shape.rotateY(turn).translate(x, 1.6, z)
  })
  return new T.Mesh(mergeGeometries(shapes), bare ??= clad('boards', lacquered()))
}
function lacquered() {
  const face = document.createElement('canvas'), scale = 192, high = 3.3
  const W = face.width = repeat * scale, H = face.height = Math.round(high * scale)
  const ctx = face.getContext('2d')!, random = chance(523)
  ctx.save()
  ctx.scale(scale, -scale)
  ctx.translate(0, 0.05 - high)
  ctx.fillStyle = '#332b27'
  ctx.fillRect(0, 0.9, repeat, 2.5)
  // Smoke and damp, and the paler wood where they wore off.
  for (let i = 0; i < 60; i++) {
    const x = repeat * random(), y = 1 + 2.2 * random(), r = 0.1 + 0.4 * random(), tone = random() < 0.55 ? '18,14,12' : '92,78,64'
    const soft = ctx.createRadialGradient(x, y, 0, x, y, r)
    soft.addColorStop(0, `rgba(${tone},.3)`)
    soft.addColorStop(1, `rgba(${tone},0)`)
    ctx.fillStyle = soft
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  ctx.fillStyle = '#54302a'
  ctx.fillRect(0, -0.05, repeat, 1.05)
  ctx.fillRect(0, 3.02, repeat, 0.3)
  ctx.fillStyle = '#1d1613'
  ctx.fillRect(0, 0.985, repeat, 0.05)
  ctx.fillRect(0, 3.0, repeat, 0.03)
  ctx.fillStyle = '#8c713f'
  ctx.fillRect(0, 0.925, repeat, 0.022)
  // Rubbed along the edge where hands went, and dark with damp at the foot.
  for (const [from, to, tone, deep] of [[0.92, 0.55, '150,104,84', 0.28], [-0.05, 0.42, '24,17,13', 0.72]] as const) {
    const fade = ctx.createLinearGradient(0, from, 0, to)
    fade.addColorStop(0, `rgba(${tone},${deep})`)
    fade.addColorStop(1, `rgba(${tone},0)`)
    ctx.fillStyle = fade
    ctx.fillRect(0, Math.min(from, to), repeat, Math.abs(to - from))
  }
  ctx.restore()
  for (let i = 0; i < 4; i++) puddle(ctx, W * random(), H * (0.05 + 0.5 * random()), 90 + 110 * random(), random, 0.9)
  drips(ctx, W, H, 30, random)
  const map = printed(face)
  map.wrapS = T.MirroredRepeatWrapping
  return map
}

// Red tiles, worn pale wherever everyone who ever came through walked: `way` is
// where, in metres from the north-west corner.
export function trodden(wide: number, deep: number, way: Point[], seed: number) {
  const face = document.createElement('canvas'), scale = 96
  const W = face.width = Math.round(wide * scale), H = face.height = Math.round(deep * scale)
  const ctx = face.getContext('2d')!, random = chance(seed)
  ctx.fillStyle = '#70443a'
  ctx.fillRect(0, 0, W, H)
  const spot = (x: number, y: number, r: number, tone: string, much: number) => {
    const soft = ctx.createRadialGradient(x, y, 0, x, y, r)
    soft.addColorStop(0, `rgba(${tone},${much})`)
    soft.addColorStop(1, `rgba(${tone},0)`)
    ctx.fillStyle = soft
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  const legs = way.slice(1).map(([x, y], i) => ({ from: way[i], to: [x, y], long: Math.hypot(x - way[i][0], y - way[i][1]) }))
  for (const { from, to, long } of legs) for (let i = 0; i < 13 * long; i++) {
    const t = random()
    spot(scale * (from[0] + (to[0] - from[0]) * t + 0.14 * Math.sin(9 * t) + 0.5 * (random() - 0.5)), scale * (from[1] + (to[1] - from[1]) * t + 0.5 * (random() - 0.5)), scale * (0.35 + 0.45 * random()), '186,168,150', 0.19)
  }
  for (let i = 0; i < 2.5 * wide * deep; i++) spot(W * random(), H * random(), scale * (0.15 + 0.45 * random()), random() < 0.6 ? '52,30,24' : '150,92,70', 0.16)
  // Dust and damp against the walls on either side.
  for (const [from, to] of [[0, 0.8 * scale], [W, W - 0.8 * scale]]) {
    const edge = ctx.createLinearGradient(from, 0, to, 0)
    edge.addColorStop(0, 'rgba(30,22,17,.75)')
    edge.addColorStop(1, 'rgba(30,22,17,0)')
    ctx.fillStyle = edge
    ctx.fillRect(0, 0, W, H)
  }
  for (let i = 0; i < 0.18 * wide * deep; i++) puddle(ctx, W * random(), H * random(), 20 + 40 * random(), random, 2)
  return printed(face)
}

export function printed(face: HTMLCanvasElement) {
  const map = new T.CanvasTexture(face)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

// Paper over hoops of wire, with pieces missing. Hung between the beams, far
// above anyone's head.
export function lanterns(places: [x: number, z: number, r: number, seed: number][]) {
  const made = places.flatMap(([x, z, r, seed]) => {
    const random = chance(seed), around = 20, down = 10, at: number[] = [], tone: number[] = []
    const point = (i: number, k: number): number[] => {
      const a = i / around * 2 * Math.PI, t = k / down, out = r * (0.42 + 0.58 * Math.sin(Math.PI * (0.12 + 0.76 * t)) ** 0.8) * (k % 2 ? 1 : 0.955)
      return [out * Math.cos(a), r * 1.5 * (t - 0.5), out * Math.sin(a)]
    }
    const face = (points: number[][], color: T.Color) => {
      for (const i of [0, 1, 2, 0, 2, 3]) {
        at.push(...points[i])
        tone.push(color.r, color.g, color.b)
      }
    }
    const gone = 2 + Math.floor(random() * around)
    for (let i = 0; i < around; i++) for (let k = 0; k < down; k++) {
      const torn = Math.min((i - gone + around) % around, (gone - i + around) % around) + 0.6 * Math.abs(k - 4) < 2.6 || random() < 0.045
      if (torn) continue
      const color = new T.Color(0x5e2f29).lerp(new T.Color(0x857056), 0.25 + 0.06 * (i % 3) + 0.12 * random()).multiplyScalar(0.6 + 0.4 * k / down)
      face([point(i, k), point(i, k + 1), point(i + 1, k + 1), point(i + 1, k)], color)
    }
    const paper = new T.BufferGeometry()
    paper.setAttribute('position', new T.Float32BufferAttribute(at, 3))
    paper.setAttribute('color', new T.Float32BufferAttribute(tone, 3))
    paper.computeVertexNormals()
    const wood = (shape: T.BufferGeometry, y: number) => {
      const plain = shape.toNonIndexed().translate(0, y, 0)
      plain.deleteAttribute('uv')
      const count = plain.getAttribute('position').count
      plain.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: count * 3 }, (_, i) => [0.035, 0.026, 0.02][i % 3]), 3))
      return plain
    }
    const hang = 3.16 - 2.86
    return mergeGeometries([paper,
      ...[-1, 1].map(side => wood(new T.CylinderGeometry(r * 0.52, r * 0.52, 0.03, 12), side * r * 0.76)),
      ...[2, 4, 6, 8].map(k => wood(new T.TorusGeometry(Math.hypot(point(0, k)[0], point(0, k)[2]) * 0.985, 0.003, 3, 20).rotateX(Math.PI / 2), point(0, k)[1])),
      wood(new T.CylinderGeometry(0.004, 0.004, hang, 4), hang / 2),
    ]).rotateZ(0.05 * (random() - 0.5)).translate(x, 2.86, z)
  })
  return new T.Mesh(mergeGeometries(made), litByLamp(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })))
}

export function dressHall() {
  const all = new T.Group(), long = floor.south - floor.north
  const picture = onBoards(stretch.from, stretch.long, true, 827, (ctx, random) => {
    country(ctx, stretch.from, stretch.long, random)
    // The road they walk on.
    ctx.fillStyle = '#5b4b34'
    ctx.fillRect(stretch.from, 1, stretch.long, ground - 0.98)
    for (const one of eastRow) walker(ctx, one)
  })
  const mural = new T.Mesh(new T.PlaneGeometry(stretch.long, wall.high - wall.low).rotateY(-Math.PI / 2), clad('boards', picture))
  mural.position.set(53.945, (wall.low + wall.high) / 2, wall.from - stretch.from - stretch.long / 2)
  const tiles = new T.Mesh(new T.PlaneGeometry(4, long).rotateX(-Math.PI / 2), clad('quarry', trodden(4, long, [[2, long], [2, 0]], 905)))
  tiles.position.set(52, 0.026, floor.north + long / 2)
  all.add(mural, tiles, linings([
    { x: 50.035, z: 23.4, long: 7.04, turn: Math.PI / 2 }, { x: 53.965, z: 23.4, long: 7.04, turn: -Math.PI / 2 },
  ]), lanterns([[51.1, 25.45, 0.19, 41], [52.75, 22.7, 0.21, 77], [51.35, 20.45, 0.18, 113]]))
  return all
}
