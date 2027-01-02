import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { chance, fibres, puddle } from './aged'
import type { Wall } from './greybox'
import { litByLamp } from './lantern'

// At the far end of the staff passage, where it turns to the office. A torn red
// cloth hangs from the hook on a low railing, and well behind it an old painted
// backdrop has a hole in it: the terrace from which the dead look home once more. All the way down the passage the hole sits on the
// cloth: a child in red with its back turned. Whoever goes round the railing sees
// the head slide off.
// Nothing moves but the player. doorcloth.ts makes sure everyone starts out on the
// line through both.

// Down the middle of the passage, where everyone walks. The hook reaches up almost
// to the eye of a child, so the hole stays on it from far off and from close by.
export const cloth = { x: 28.2, z: 14, top: 1.03 }
export const hole = { x: 23.78, z: 14, y: 1.04, wide: 0.29, high: 0.5 }
// Everything below is built as seen from the passage: x to the right, z towards
// whoever comes, the cloth in the middle. The way on is to the left.
const back = hole.x - cloth.x
const railing = { from: 1.84, to: -0.17, z: -0.16, high: 0.84 }
const scene = { x: 0, wide: 3.6, low: 0.12, high: 2.95 }

function rag() {
  const face = document.createElement('canvas'), W = face.width = 1024, H = face.height = 1024
  const ctx = face.getContext('2d')!, random = chance(613)
  ctx.fillStyle = '#9c1c1d'
  ctx.fillRect(0, 0, W, H)
  // A coarse weave, paler where it is worn.
  for (let i = 0; i < W; i += 5) for (let k = 0; k < W; k += 5) {
    const over = (i + k) / 5 % 2 === 0
    ctx.fillStyle = over ? `rgba(196,70,58,${0.3 * random()})` : `rgba(34,4,6,${0.25 + 0.3 * random()})`
    ctx.fillRect(i, k, over ? 5 : 3, over ? 3 : 5)
  }
  for (let i = 0; i < 150; i++) {
    const x = W * random(), y = H * random(), r = 25 + 120 * random()
    const spot = ctx.createRadialGradient(x, y, 0, x, y, r), tone = random() < 0.7 ? '44,22,17' : '142,66,52'
    spot.addColorStop(0, `rgba(${tone},.42)`)
    spot.addColorStop(1, `rgba(${tone},0)`)
    ctx.fillStyle = spot
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  // Dust and damp from the floor up, a dull brown.
  const damp = ctx.createLinearGradient(0, H * 0.6, 0, H)
  damp.addColorStop(0, 'rgba(46,34,27,0)')
  damp.addColorStop(1, 'rgba(40,31,25,.7)')
  ctx.fillStyle = damp
  ctx.fillRect(0, H * 0.6, W, H * 0.4)
  fibres(ctx, 0, 0, W, H, 700, random)
  // Moth holes, more of them further down.
  ctx.globalCompositeOperation = 'destination-out'
  ctx.fillStyle = '#000'
  for (let i = 0; i < 44; i++) {
    const x = W * random(), y = H * (0.2 + 0.75 * Math.sqrt(random())), r = 6 + 26 * random() ** 2
    ctx.beginPath()
    for (let k = 0; k < 11; k++) {
      const far = r * (0.6 + 0.7 * random()), turn = k / 11 * 2 * Math.PI
      ctx.lineTo(x + far * Math.cos(turn), y + 1.5 * far * Math.sin(turn))
    }
    ctx.fill()
  }
  return face
}

// Gathered on the hook, then falling in folds to a hem in rags. The seam is at the back.
function hanging() {
  const around = 144, down = 36, shape = new T.PlaneGeometry(1, 1, around, down), random = chance(97)
  const at = shape.getAttribute('position'), long: number[] = []
  // One rag to every few threads, each torn to its own length.
  for (let i = 0; i <= around;) {
    const wide = 6 + Math.floor(12 * random()), deep = 0.04 + 0.17 * random()
    for (let k = 0; k < wide && i <= around; k++, i++) long.push(0.97 - deep * Math.abs(2 * k / wide - 1))
  }
  long[around] = long[0]
  for (let i = 0; i < at.count; i++) {
    const u = i % (around + 1), v = Math.floor(i / (around + 1)) / down, a = u / around * 2 * Math.PI
    const shoulder = T.MathUtils.smoothstep(v, 0, 0.2)
    const fold = 1 + shoulder * (0.15 * Math.sin(7 * a + 2.5 * v + Math.sin(3 * a)) + 0.09 * Math.sin(13 * a + 1.3 - 3 * v) + 0.05 * Math.sin(5 * a + 9 * v))
    const wide = (0.028 + 0.112 * shoulder + 0.11 * v) * fold, deep = (0.024 + 0.05 * shoulder + 0.05 * v) * fold
    at.setXYZ(i, -wide * Math.sin(a) + 0.015 * Math.sin(3 * v), -v * long[u], -deep * Math.cos(a))
  }
  shape.computeVertexNormals()
  return shape
}

function pipe(points: [number, number, number][], thick: number, steps = 1) {
  return new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)), false, 'catmullrom', 0.3), steps, thick, 8)
}

function rails() {
  const { from, to, z, high } = railing, parts = [
    // Along the top, round the bend and down to the floor.
    pipe([[from, high, z], [to + 0.12, high, z], [to + 0.03, high - 0.03, z], [to, high - 0.12, z], [to, 0, z]], 0.026, 40),
    pipe([[from, 0.12, z], [to, 0.12, z]], 0.017),
    pipe([[from - 0.03, 0, z], [from - 0.03, high, z]], 0.026),
    // The hook, bent up out of the top rail towards whoever comes.
    pipe([[0, high, z], [0, high + 0.1, z + 0.02], [0, cloth.top - 0.015, z + 0.09], [0, cloth.top - 0.02, 0], [0, cloth.top + 0.012, 0.035]], 0.009, 24),
  ]
  for (let x = from - 0.14; x > to + 0.05; x -= 0.12) parts.push(pipe([[x, 0.12, z], [x, high, z]], 0.0045))
  for (let y = 0.24; y < high - 0.05; y += 0.12) parts.push(pipe([[from, y, z], [to, y, z]], 0.0045))
  return mergeGeometries(parts)
}

// Round the hole, from its top. A tear, but close enough to a head from afar.
const torn = Array.from({ length: 28 }, (_, i) => {
  const a = i / 28 * 2 * Math.PI, rough = 1 + 0.05 * Math.sin(3 * a + 1) + 0.035 * Math.sin(8 * a) + 0.03 * Math.sin(i * 5)
  // Split a little further at the top and well down below.
  const up = Math.cos(a), split = i === 0 ? 1.13 : i === 14 ? 1.12 : 1
  return [Math.sin(a) * hole.wide / 2 * rough * (1 - 0.42 * Math.max(0, -up) ** 2), up * hole.high / 2 * rough * split] as const
})

// Steps up to a high terrace on one side, hills going down on the other, and far
// below them one small house with a light on. Gone grey, and palest in the middle,
// where the fog is. That is what the dark head stands out against.
function terrace() {
  const face = document.createElement('canvas'), W = face.width = 1536, H = face.height = Math.round(1536 * (scene.high - scene.low) / scene.wide)
  const ctx = face.getContext('2d')!, random = chance(451)
  const metre = W / scene.wide, px = (x: number) => (x - scene.x + scene.wide / 2) * metre, py = (y: number) => (scene.high - y) * metre
  const sky = ctx.createLinearGradient(0, 0, 0, H)
  sky.addColorStop(0, '#3b4543')
  sky.addColorStop(0.45, '#68706a')
  sky.addColorStop(1, '#5d6054')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, W, H)
  const dab = (x: number, y: number, long: number, tone: string, alpha: number) => {
    ctx.fillStyle = tone
    ctx.globalAlpha = alpha
    ctx.beginPath()
    ctx.ellipse(x, y, long, long * (0.22 + 0.2 * random()), 0.5 * random() - 0.25, 0, 7)
    ctx.fill()
    ctx.globalAlpha = 1
  }
  const shape = (points: [number, number][], tone: string) => {
    ctx.beginPath()
    for (const [x, y] of points) ctx.lineTo(px(x), py(y))
    ctx.fillStyle = tone
    ctx.fill()
  }
  const ink = (points: [number, number][], thick: number, tone = 'rgba(30,30,26,.6)') => {
    ctx.strokeStyle = tone
    ctx.lineWidth = thick * metre
    ctx.beginPath()
    for (const [x, y] of points) ctx.lineTo(px(x), py(y))
    ctx.stroke()
  }
  ctx.lineJoin = ctx.lineCap = 'round'
  // Hills, one behind the other, the nearest lowest and darkest.
  for (const [base, high, tone, a] of [[1.72, 0.42, '#6f7770', 1.1], [1.36, 0.34, '#666d64', 2.6], [0.98, 0.26, '#535a50', 4.2]] as const) {
    const ridge: [number, number][] = []
    for (let x = -1.85; x <= 1.85; x += 0.03) ridge.push([x, base + high * (0.55 * Math.sin(1.9 * x + a) + 0.3 * Math.sin(4.3 * x + 2 * a) + 0.08 * Math.sin(13 * x))])
    shape([...ridge, [1.85, 0], [-1.85, 0]], tone)
    ink(ridge, 0.008, 'rgba(38,42,37,.4)')
  }
  // The fog in the middle, over all of that.
  const haze = ctx.createRadialGradient(px(0), py(1.1), 0, px(0), py(1.1), W * 0.36)
  haze.addColorStop(0, '#c4c4b1')
  haze.addColorStop(0.38, 'rgba(176,179,163,.92)')
  haze.addColorStop(1, 'rgba(120,127,116,0)')
  ctx.fillStyle = haze
  ctx.fillRect(0, 0, W, H)
  // The valley, and the house down there with somebody still up.
  for (let i = 0; i < 260; i++) dab(px(-1.8 + 1.5 * random()), py(0.2 + 0.5 * random() ** 1.5), 14 + 40 * random(), random() < 0.5 ? '#3f463d' : '#565b4e', 0.16 + 0.2 * random())
  const home = { x: -1.12, y: 0.66 }
  shape([[home.x - 0.1, home.y], [home.x - 0.1, home.y + 0.075], [home.x + 0.1, home.y + 0.075], [home.x + 0.1, home.y]], '#33342d')
  shape([[home.x - 0.145, home.y + 0.07], [home.x - 0.07, home.y + 0.135], [home.x + 0.07, home.y + 0.135], [home.x + 0.145, home.y + 0.07]], '#22241f')
  const glow = ctx.createRadialGradient(px(home.x), py(home.y + 0.035), 0, px(home.x), py(home.y + 0.035), 0.16 * metre)
  glow.addColorStop(0, 'rgba(214,170,92,.75)')
  glow.addColorStop(1, 'rgba(214,170,92,0)')
  ctx.fillStyle = glow
  ctx.fillRect(px(home.x - 0.2), py(home.y + 0.25), 0.4 * metre, 0.4 * metre)
  shape([[home.x - 0.022, home.y + 0.014], [home.x - 0.022, home.y + 0.052], [home.x + 0.022, home.y + 0.052], [home.x + 0.022, home.y + 0.014]], '#e8c276')
  // The terrace: a wall of cut stone, steps up its near side and a pavilion on top.
  const stone = '#3b3f39', edge = 0.86, top = 1.72
  shape([[edge - 0.06, 0.1], [edge, top], [1.9, top], [1.9, 0.1]], stone)
  for (let y = 0.2; y < top; y += 0.115) {
    ink([[edge - 0.06 * (1 - y / top), y], [1.85, y]], 0.006, 'rgba(26,28,25,.55)')
    for (let x = edge + 0.1 * random(); x < 1.85; x += 0.2 + 0.1 * random()) ink([[x, y], [x, y + 0.115]], 0.005, 'rgba(26,28,25,.45)')
  }
  shape([[edge - 0.05, top - 0.02], [edge - 0.05, top + 0.05], [1.9, top + 0.05], [1.9, top - 0.02]], '#6c6f63')
  for (let k = 0; k < 15; k++) {
    const x = 0.27 + 0.042 * k, y = 0.3 + 0.1 * k
    shape([[x, 0.08], [x, y], [edge + 0.02, y], [edge + 0.02, 0.08]], k % 2 ? '#5d6157' : '#70746a')
    ink([[x, y - 0.1], [x, y], [edge, y]], 0.008)
  }
  const roofs = (x: number, y: number, wide: number, tall: number) => {
    shape([[x - wide * 1.12, y + tall * 0.24], [x - wide * 0.72, y + tall * 0.2], [x - wide * 0.2, y + tall], [x + wide * 0.2, y + tall], [x + wide * 0.72, y + tall * 0.2], [x + wide * 1.12, y + tall * 0.24], [x + wide * 0.9, y], [x - wide * 0.9, y]], '#272b28')
    ink([[x - wide * 1.12, y + tall * 0.24], [x - wide * 0.9, y + 0.01], [x + wide * 0.9, y + 0.01], [x + wide * 1.12, y + tall * 0.24]], 0.014, '#7a6a48')
  }
  for (const x of [1.14, 1.34, 1.54, 1.74]) shape([[x - 0.02, top], [x - 0.02, 2.34], [x + 0.02, 2.34], [x + 0.02, top]], '#5a3a31')
  roofs(1.44, 2.3, 0.44, 0.24)
  for (const x of [1.3, 1.58]) shape([[x - 0.02, 2.5], [x - 0.02, 2.62], [x + 0.02, 2.62], [x + 0.02, 2.5]], '#5a3a31')
  roofs(1.44, 2.6, 0.27, 0.2)
  ink([[edge, top + 0.17], [1.85, top + 0.17]], 0.014, '#5a3a31')
  for (let x = edge + 0.02; x < 1.85; x += 0.11) ink([[x, top + 0.04], [x, top + 0.19]], 0.011, '#5a3a31')
  // Bare trees over the edge of the picture, and low mist over the foot of it all.
  const branch = (x: number, y: number, turn: number, long: number, thick: number) => {
    if (long < 0.05) return
    const nx = x + long * Math.sin(turn), ny = y + long * Math.cos(turn)
    ink([[x, y], [nx, ny]], thick, '#2c302b')
    for (const way of [-0.5, 0.42]) branch(nx, ny, turn + way * (0.6 + 0.7 * random()), long * (0.62 + 0.14 * random()), thick * 0.62)
  }
  branch(-1.72, 0.2, 0.06, 0.72, 0.05)
  branch(-1.5, 0.16, 0.2, 0.34, 0.024)
  for (let i = 0; i < 240; i++) dab(px(-1.8 + 3.6 * random()), py(0.12 + 0.36 * random() ** 1.4), 30 + 70 * random(), random() < 0.6 ? '#8b8e7f' : '#6c7064', 0.05 + 0.08 * random())

  // The brush went over all of it, across the sky and along the ground.
  for (let i = 0; i < 5200; i++) {
    const y = H * random()
    dab(W * random(), y, 10 + 40 * random(), ['#8f9283', '#4c544a', '#7a7a66', '#5c665b'][Math.floor(4 * random())], 0.04 + 0.08 * random())
  }
  // Creases, damp and flaking paint.
  for (let i = 1; i < 6; i++) {
    ctx.fillStyle = 'rgba(40,42,34,.16)'
    ctx.fillRect(W * i / 6, 0, 5, H)
    ctx.fillStyle = 'rgba(214,210,180,.12)'
    ctx.fillRect(W * i / 6 + 5, 0, 4, H)
  }
  for (let i = 0; i < 130; i++) {
    const x = W * random(), y = H * random() ** 2 * 0.7, long = 80 + 420 * random()
    const run = ctx.createLinearGradient(0, y, 0, y + long)
    run.addColorStop(0, 'rgba(46,40,29,.12)')
    run.addColorStop(1, 'rgba(48,44,32,0)')
    ctx.fillStyle = run
    ctx.fillRect(x, y, 3 + 18 * random(), long)
  }
  for (let i = 0; i < 700; i++) {
    ctx.fillStyle = random() < 0.5 ? 'rgba(198,190,160,.4)' : 'rgba(58,54,42,.35)'
    ctx.beginPath()
    ctx.ellipse(W * random(), H * random(), 1 + 6 * random() ** 3, 1 + 9 * random() ** 3, 3 * random(), 0, 7)
    ctx.fill()
  }
  // Tide marks, and old paint cracked all over.
  for (const [x, y, r] of [[0.14, 0.86, 150], [0.83, 0.2, 170], [0.7, 0.93, 120], [0.3, 0.12, 110], [0.93, 0.7, 130]]) puddle(ctx, x * W, y * H, r, random, 0.6)
  ctx.strokeStyle = 'rgba(38,36,28,.4)'
  ctx.lineWidth = 1.2
  for (let i = 0; i < 420; i++) {
    let x = W * random(), y = H * random()
    ctx.beginPath()
    ctx.moveTo(x, y)
    for (let k = 0; k < 5; k++) ctx.lineTo(x += 34 * (random() - 0.5), y += 34 * (random() - 0.5))
    ctx.stroke()
  }
  fibres(ctx, 0, 0, W, H, 1200, random)
  return face
}

// Small tongues of canvas, curling out from the edge of the hole.
function flaps() {
  const at: number[] = []
  for (const i of [3, 6, 10, 17, 21, 25]) {
    const [ax, ay] = torn[i], [bx, by] = torn[(i + 2) % torn.length]
    at.push(ax, ay, 0.006, bx, by, 0.006, (ax + bx) * 0.62, (ay + by) * 0.6, 0.05)
  }
  const shape = new T.BufferGeometry()
  shape.setAttribute('position', new T.Float32BufferAttribute(at, 3))
  shape.computeVertexNormals()
  return shape
}

// Bare canvas along the tear, and nothing at all behind it.
function tear(canvas: T.Material) {
  const cut = (grow: number, out: number) => new T.ShapeGeometry(new T.Shape(torn.map(([x, y]) => new T.Vector2(x * grow, y * grow)))).translate(0, 0, out)
  const all = new T.Group()
  all.position.set(0, hole.y, back)
  all.add(new T.Mesh(cut(1.05, 0.004), canvas), new T.Mesh(cut(1, 0.008), new T.MeshBasicMaterial({ color: 0, fog: false })), new T.Mesh(flaps(), canvas))
  return all
}

export function buildRedCloth(group: T.Group, walls: Wall[]) {
  const all = new T.Group(), { DoubleSide: side } = T
  all.name = 'red cloth'
  const printed = (face: HTMLCanvasElement) => {
    const map = new T.CanvasTexture(face)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 8
    return map
  }
  const red = new T.Mesh(hanging(), litByLamp(new T.MeshLambertMaterial({ map: printed(rag()), color: 0xe4d8d8, alphaTest: 0.5, side })))
  red.position.set(0, cloth.top, 0)
  const rust = new T.Mesh(rails(), litByLamp(new T.MeshLambertMaterial({ color: 0x5a3a2a }), true))

  const { x, wide, low, high } = scene
  const drop = new T.PlaneGeometry(wide, high - low, 48, 1), at = drop.getAttribute('position')
  // Hangs in shallow waves, flat round the hole.
  for (let i = 0; i < at.count; i++) {
    const off = Math.abs(at.getX(i))
    at.setZ(i, 0.022 * Math.sin(at.getX(i) * 9) * T.MathUtils.smoothstep(off, 0.25, 0.7))
  }
  drop.computeVertexNormals()
  const painting = new T.Mesh(drop, litByLamp(new T.MeshLambertMaterial({ map: printed(terrace()), color: 0xf4f4f0 })))
  painting.position.set(x, (low + high) / 2, back)
  const pole = new T.Mesh(pipe([[x - wide / 2, high, back], [x + wide / 2, high, back]], 0.03), rust.material)
  const edges = tear(litByLamp(new T.MeshLambertMaterial({ color: 0x6f6853, side })))
  all.add(red, rust, painting, pole, edges)
  all.position.set(cloth.x, 0, cloth.z)
  all.rotation.y = Math.PI / 2
  group.add(all)
  walls.push({ x: cloth.x + railing.z + 0.07, z: cloth.z - (railing.from + railing.to) / 2, width: 0.3, depth: railing.from - railing.to })
}
