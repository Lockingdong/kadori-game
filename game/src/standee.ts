import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { chance, fibres } from './aged'
import { deck } from './coaster'
import { print } from './fonts'
import type { Wall } from './greybox'
import { litByLamp } from './lantern'
import { satchel } from './leftovers'

// The board to be measured against before the coaster, cut out as a child. It
// stands by the way onto the climb with its back to both ways up, a satchel hung
// on it. From there it is a child who does not turn round. Its painted side is
// only seen on the way back.
export const standeeAt = { x: 33, z: -66.3, turn: 1.95 }
const tall = 1.2, foot = 0.03, thick = 0.018
// Drawn 1.2 high, and set up this much larger.
const size = 1.25
// What the picture covers: metres to either side, and up to the top.
const reach = 0.24
type Point = [number, number]

// One side of the outline, from between the legs round to the crown.
const outline: Point[] = [
  [0.012, 0.47], [0.022, 0.25], [0.03, 0.02], [0.118, 0.02], [0.115, 0.05], [0.082, 0.08], [0.094, 0.19], [0.085, 0.29], [0.092, 0.325],
  [0.13, 0.33], [0.134, 0.48], [0.124, 0.62], [0.131, 0.79], [0.143, 0.78], [0.151, 0.6], [0.148, 0.47], [0.165, 0.45], [0.186, 0.47],
  [0.193, 0.6], [0.184, 0.8], [0.158, 0.905], [0.1, 0.945], [0.05, 0.958], [0.044, 0.985], [0.072, 1.01], [0.095, 1.05], [0.108, 1.07],
  [0.111, 1.1], [0.101, 1.115], [0.094, 1.15], [0.066, 1.187], [0.03, 1.2],
]
// The head hangs a little to one side.
const nod = ([x, y]: Point): Point => {
  const up = Math.max(0, y - 0.97)
  return [x + up * 0.09, y - (y > 0.97 ? x * 0.09 : 0)]
}
const around: Point[] = [...outline, ...outline.map(([x, y]): Point => [-x, y]).reverse()].map(nod)

function cut() {
  return new T.Shape(around.map(([x, y]) => new T.Vector2(x, y)))
}

// What fifteen summers left of a cheerful boy. His smile is the faintest of it,
// a blank from the climb and only there from close by.
function painted() {
  const canvas = document.createElement('canvas'), W = canvas.width = 512, H = canvas.height = 1280
  const ctx = canvas.getContext('2d')!, random = chance(1990)
  const px = (x: number) => (x + reach) / (2 * reach) * W, py = (y: number) => H - y / tall * H
  const area = (points: Point[], tone: string) => {
    ctx.fillStyle = tone
    ctx.beginPath()
    for (const point of points) {
      const [x, y] = nod(point)
      ctx.lineTo(px(x), py(y))
    }
    ctx.fill()
  }
  const both = (points: Point[], tone: string) => {
    area(points, tone)
    area(points.map(([x, y]) => [-x, y]), tone)
  }
  const wood = '#7d715c', skin = '#b79c79', white = '#b9b39d', navy = '#3c4a58', dark = '#2c2a27'
  ctx.fillStyle = skin
  ctx.fillRect(0, 0, W, H)
  both([[0, 0], [0.24, 0], [0.24, 0.062], [0, 0.062]], dark)
  both([[0, 0.062], [0.24, 0.062], [0.24, 0.15], [0, 0.15]], white)
  both([[0, 0.31], [0.142, 0.31], [0.142, 0.6], [0, 0.6]], navy)
  // The shirt, short in the sleeve.
  both([[0, 0.56], [0.137, 0.56], [0.137, 0.7], [0.24, 0.7], [0.24, 0.96], [0, 0.96]], white)
  both([[0, 0.955], [0.03, 0.965], [0.075, 0.92], [0.03, 0.885]], '#8f9a9c')
  area([[-0.13, 1.21], [0.13, 1.21], [0.13, 1.09], [0.085, 1.1], [0.07, 1.135], [-0.02, 1.15], [-0.075, 1.13], [-0.085, 1.1], [-0.13, 1.09]], dark)
  // The sun has had all of it alike.
  ctx.fillStyle = 'rgba(178,164,136,.34)'
  ctx.fillRect(0, 0, W, H)

  // A rule up the middle of him, in centimetres from the ground. No words.
  const left = px(-0.082), right = px(0.082), low = 0.5, high = 0.925
  ctx.fillStyle = '#c3b88f'
  ctx.fillRect(left, py(high), right - left, py(low) - py(high))
  ctx.strokeStyle = ctx.fillStyle = '#4a545a'
  ctx.lineWidth = 5
  ctx.strokeRect(left, py(high), right - left, py(low) - py(high))
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  ctx.font = `bold 50px ${print}`
  for (let mark = 0; mark < 200; mark += 2) {
    const up = mark / 100 / size - foot
    if (up < low + 0.008 || up > high - 0.008) continue
    const ten = mark % 10 === 0
    ctx.fillRect(left, py(up) - (ten ? 3.5 : 2), ten ? 62 : 34, ten ? 7 : 4)
    // Whole numbers only where they fit inside the frame.
    if (ten && up > low + 0.025 && up < high - 0.025) {
      ctx.lineWidth = 2
      ctx.fillText(`${mark}`, right - 12, py(up))
      ctx.strokeText(`${mark}`, right - 12, py(up))
    }
  }

  // Rubbed, stained and running with rain. All of it grey or brown.
  for (let i = 0; i < 1500; i++) {
    ctx.fillStyle = wood
    ctx.globalAlpha = 0.25 + 0.6 * random()
    const fleck = 1 + 7 * random() ** 4
    ctx.beginPath()
    ctx.ellipse(W * random(), H * random(), fleck * 0.6, fleck * (0.5 + 0.5 * random()), 3 * random(), 0, 2 * Math.PI)
    ctx.fill()
  }
  // Two dots, two brows and a line that turns up, as in an old school reader.
  ctx.globalAlpha = 1
  ctx.strokeStyle = ctx.fillStyle = 'rgba(88,72,52,.42)'
  ctx.lineCap = 'round'
  const line = (points: Point[], width: number) => {
    const [from, by, to] = points.map(nod)
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(px(from[0]), py(from[1]))
    ctx.quadraticCurveTo(px(by[0]), py(by[1]), px(to[0]), py(to[1]))
    ctx.stroke()
  }
  for (const side of [-1, 1]) {
    const [x, y] = nod([side * 0.036, 1.072])
    ctx.beginPath()
    ctx.ellipse(px(x), py(y), 7.5, 9.5, 0, 0, 2 * Math.PI)
    ctx.fill()
    line([[side * 0.024, 1.098], [side * 0.037, 1.106], [side * 0.05, 1.098]], 5)
  }
  line([[-0.034, 1.036], [0, 1.012], [0.034, 1.036]], 5)
  for (let i = 0; i < 70; i++) {
    const x = W * random(), y = H * random(), long = 60 + 240 * random(), wide = 2 + 9 * random()
    // None down his face, where it would be a tear.
    if (x + wide > px(-0.07) && x < px(0.08) && y < py(1) && y + long > py(1.12)) continue
    const run = ctx.createLinearGradient(0, y, 0, y + long)
    run.addColorStop(0, 'rgba(52,48,38,.3)')
    run.addColorStop(1, 'rgba(52,48,38,0)')
    ctx.globalAlpha = 1
    ctx.fillStyle = run
    ctx.fillRect(x, y, wide, long)
  }
  fibres(ctx, 0, 0, W, H, 500, random)
  return canvas
}

function strap(points: [number, number, number][]) {
  return new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p))), 20, 0.0085, 5)
}

export function buildStandee(group: T.Group, walls: Wall[]) {
  const child = new T.Group(), { x, z, turn } = standeeAt
  child.name = 'standee'
  child.position.set(x, deck, z)
  child.rotation.y = turn
  child.scale.setScalar(size)
  const body = new T.ExtrudeGeometry(cut(), { depth: thick, bevelEnabled: false }).translate(0, foot, -thick / 2)
  child.add(new T.Mesh(body, litByLamp(new T.MeshLambertMaterial({ color: 0x211c17 }), true)))
  // Two feet of plank across it, low enough to pass for shadow.
  const plank = (at: number) => new T.BoxGeometry(0.05, foot + 0.02, 0.3).translate(at, (foot + 0.02) / 2, 0)
  child.add(new T.Mesh(mergeGeometries([plank(-0.09), plank(0.09)]), litByLamp(new T.MeshLambertMaterial({ color: 0x1e1b17 }), true)))

  const face = new T.ShapeGeometry(cut()), at = face.getAttribute('position'), uv = face.getAttribute('uv')
  for (let i = 0; i < at.count; i++) uv.setXY(i, (at.getX(i) + reach) / (2 * reach), at.getY(i) / tall)
  const map = new T.CanvasTexture(painted())
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  child.add(new T.Mesh(face.translate(0, foot, thick / 2 + 0.001), litByLamp(new T.MeshLambertMaterial({ map, color: 0x8f8b80 }))))

  // The one missing from the row along the wall, its flap to the outside.
  const [leather, trim] = satchel(), bag = new T.Group()
  bag.add(new T.Mesh(leather, litByLamp(new T.MeshLambertMaterial({ color: 0x3d1a15, vertexColors: true }), true)))
  bag.add(new T.Mesh(trim, litByLamp(new T.MeshLambertMaterial({ vertexColors: true }), true)))
  bag.position.set(0, 0.6, -0.164)
  bag.rotation.set(0.05, Math.PI + 0.03, 0.05)
  child.add(bag)
  const straps = [-1, 1].map(side => strap([
    [side * 0.07, 0.86, -0.07], [side * 0.088, 0.975, -0.018], [side * 0.092, 0.982, 0.014], [side * 0.1, 0.92, 0.02], [side * 0.128, 0.83, 0.018], [side * 0.137, 0.8, 0], [side * 0.1, 0.72, -0.04],
  ]))
  child.add(new T.Mesh(mergeGeometries(straps), litByLamp(new T.MeshLambertMaterial({ color: 0x2b1d18 }))))
  group.add(child)
  walls.push({ x, z, radius: 0.27 })
}
