import { chance, fibres, puddle, stroke as line } from './aged'
import { brush, print as serif } from './fonts'
import type { Point } from './sheet'

// The admission ticket: a cheap two-colour print, red for the picture and black
// for the words, that has lain in the rain. Each ink is a plate of its own, so
// it can rub off and slip out of register. The words are docs/story-outline.md's
// and nothing else is written on it.
type Ctx = CanvasRenderingContext2D
export const ticketSize = { width: 1360, height: 600 }
const { width: W, height: H } = ticketSize
const red = '#b23a2a', ink = '#29231d'
// Where the stub tears off, the frame of the picture, and its ground line.
const tear = 1128, frame = { x: 34, y: 34, width: 1062, height: H - 68 }, floor = 540

function plate() {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  ctx.lineCap = ctx.lineJoin = 'round'
  return { canvas, ctx }
}

// Clears whatever stands behind before outlining, as a cut plate would.
function solid(ctx: Ctx, draw: () => void, thick = 3, full = false) {
  ctx.beginPath()
  draw()
  if (!full) ctx.globalCompositeOperation = 'destination-out'
  ctx.fill()
  ctx.globalCompositeOperation = 'source-over'
  ctx.lineWidth = thick
  ctx.stroke()
}

// Printer's dots, larger towards the bottom. Stands in for a paler red.
function dots(ctx: Ctx, draw: () => void, top: number, bottom: number, small: number, large: number) {
  ctx.save()
  ctx.beginPath()
  draw()
  ctx.clip()
  for (let row = 0, y = top; y < bottom; row++, y += 7) {
    const r = small + (large - small) * (y - top) / (bottom - top)
    for (let x = frame.x + row % 2 * 5; x < frame.x + frame.width; x += 10) {
      ctx.beginPath()
      ctx.arc(x, y, r, 0, 7)
      ctx.fill()
    }
  }
  ctx.restore()
}

const swell = (x: number, from: number, to: number) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, (x - from) / (to - from))))) / 2
// The height of the track above any point of the ground.
function trackAt(x: number) {
  if (x < 215) return 452 - 172 * swell(x, 10, 215)
  if (x < 455) return 280 + 196 * swell(x, 215, 455)
  return 476 - 152 * swell(x, 640, 1000) + 60 * swell(x, 1000, 1150)
}

function hills(ctx: Ctx) {
  const ridge = (points: Point[]) => () => {
    ctx.moveTo(frame.x, floor)
    for (const [x, y] of points) ctx.lineTo(x, y)
    ctx.lineTo(frame.x + frame.width, floor)
  }
  const far = ridge([[34, 372], [120, 330], [190, 352], [300, 292], [372, 330], [440, 306], [540, 352], [700, 300], [770, 326], [860, 282], [960, 330], [1030, 300], [1096, 328]])
  solid(ctx, far, 2.5)
  dots(ctx, far, 285, 470, 2.7, 0.7)
}

function coaster(ctx: Ctx) {
  const step = 27
  for (let x = frame.x - 7; x < frame.x + frame.width; x += step) {
    const a = trackAt(x), b = trackAt(x + step)
    line(ctx, [[x, a], [x, floor]], 3)
    for (let y = floor; y > Math.max(a, b) + 8; y -= 34) {
      const up = Math.max(y - 34, Math.max(a, b))
      line(ctx, [[x, y], [x + step, y]], 1.6)
      line(ctx, [[x, y], [x + step, up]], 1.4)
      line(ctx, [[x + step, y], [x, up]], 1.4)
    }
  }
  const rail = (lift: number) => {
    const points: Point[] = []
    for (let x = frame.x; x <= frame.x + frame.width; x += 6) points.push([x, trackAt(x) - lift])
    return points
  }
  ctx.globalCompositeOperation = 'destination-out'
  line(ctx, rail(6), 20)
  ctx.globalCompositeOperation = 'source-over'
  line(ctx, rail(0), 5)
  line(ctx, rail(12), 3)
  for (let x = frame.x + 6; x < frame.x + frame.width; x += 14) line(ctx, [[x, trackAt(x)], [x, trackAt(x) - 12]], 2)
  // A train going over the top.
  for (let i = 0; i < 4; i++) {
    const x = 226 + i * 37, y = trackAt(x) - 13
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(Math.atan2(trackAt(x + 5) - trackAt(x - 5), 10))
    solid(ctx, () => ctx.roundRect(-16, -21, 32, 19, [3, i === 3 ? 13 : 3, 3, 3]), 3, true)
    for (const at of [-7, 6]) solid(ctx, () => ctx.arc(at, -27, 4.5, 0, 7), 2.5)
    ctx.restore()
  }
}

function wheel(ctx: Ctx, x: number, y: number, r: number) {
  for (const side of [-1, 1]) line(ctx, [[x, y], [x + side * 74, floor]], 8)
  line(ctx, [[x - 40, y + (floor - y) * 0.55], [x + 40, y + (floor - y) * 0.55]], 4)
  for (const at of [r, r - 13]) {
    ctx.lineWidth = at === r ? 4.5 : 2.5
    ctx.beginPath()
    ctx.arc(x, y, at, 0, 7)
    ctx.stroke()
  }
  const count = 14
  const on = (i: number, far: number): Point => [x + far * Math.sin(i / count * 2 * Math.PI), y - far * Math.cos(i / count * 2 * Math.PI)]
  for (let i = 0; i < count; i++) {
    line(ctx, [[x, y], on(i, r)], 2)
    line(ctx, [on(i, r - 13), on(i + 0.5, r), on(i + 1, r - 13)], 1.8)
  }
  for (let i = 0; i < count; i++) {
    const [cx, cy] = on(i, r)
    solid(ctx, () => ctx.roundRect(cx - 12, cy + 2, 24, 22, [9, 9, 4, 4]), 3, i % 2 === 0)
    if (i % 2) line(ctx, [[cx - 11, cy + 14], [cx + 11, cy + 14]], 3)
  }
  solid(ctx, () => ctx.arc(x, y, 13, 0, 7), 4)
  solid(ctx, () => ctx.arc(x, y, 4, 0, 7), 2, true)
}

// A horse in mid-gallop, facing left, about 50 wide.
function horse(ctx: Ctx, x: number, y: number) {
  line(ctx, [[x, y - 50], [x, y + 40]], 2.5)
  ctx.save()
  ctx.translate(x, y)
  ctx.beginPath()
  ctx.moveTo(-13, -6)
  ctx.quadraticCurveTo(0, 1, 13, -7)
  ctx.quadraticCurveTo(22, -7, 22, 4)
  ctx.quadraticCurveTo(19, 12, 9, 10)
  ctx.quadraticCurveTo(-2, 13, -11, 11)
  ctx.quadraticCurveTo(-19, 7, -20, -6)
  ctx.lineTo(-31, -9)
  ctx.lineTo(-32, -15)
  ctx.lineTo(-22, -25)
  ctx.lineTo(-19, -30)
  ctx.lineTo(-16, -24)
  ctx.quadraticCurveTo(-10, -18, -13, -6)
  ctx.fill()
  for (const leg of [[[-13, 8], [-25, 12], [-23, 22]], [[-9, 9], [-15, 19], [-8, 26]], [[14, 6], [23, 15], [18, 25]], [[17, 5], [29, 11], [31, 21]]] as Point[][]) line(ctx, leg, 4)
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.moveTo(21, -2)
  ctx.quadraticCurveTo(32, -5, 32, 8)
  ctx.stroke()
  ctx.restore()
}

function carousel(ctx: Ctx, x: number) {
  const half = 142, eaves = 408, peak = 322
  solid(ctx, () => ctx.rect(x - half + 12, eaves, 2 * half - 24, floor - eaves - 14), 3)
  for (const at of [-88, 0, 88]) horse(ctx, x + at, 474)
  for (const at of [-half + 14, -45, 45, half - 14]) line(ctx, [[x + at, eaves], [x + at, floor - 14]], 6)
  solid(ctx, () => ctx.rect(x - half, floor - 20, 2 * half, 20), 3, true)
  const edge = (t: number): Point => [x + t * (half + 8), eaves - 4]
  const roof = () => {
    ctx.moveTo(x, peak)
    ctx.quadraticCurveTo(x + 46, peak + 48, ...edge(1))
    ctx.lineTo(...edge(-1))
    ctx.quadraticCurveTo(x - 46, peak + 48, x, peak)
  }
  solid(ctx, roof, 4)
  ctx.save()
  ctx.beginPath()
  roof()
  ctx.clip()
  for (let i = -4; i < 5; i += 2) {
    ctx.beginPath()
    ctx.moveTo(x, peak)
    ctx.quadraticCurveTo(x + (i - 0.5) * 10, peak + 48, ...edge((i - 0.5) / 4.5))
    ctx.lineTo(...edge((i + 0.5) / 4.5))
    ctx.quadraticCurveTo(x + (i + 0.5) * 10, peak + 48, x, peak)
    ctx.fill()
  }
  ctx.restore()
  const flap = (2 * half + 16) / 14
  for (let i = 0; i < 14; i++) solid(ctx, () => {
    const from = x - half - 8 + i * flap
    ctx.moveTo(from, eaves - 4)
    ctx.lineTo(from, eaves + 8)
    ctx.arc(from + flap / 2, eaves + 8, flap / 2, Math.PI, 0, true)
    ctx.lineTo(from + flap, eaves - 4)
    ctx.closePath()
  }, 3, i % 2 === 0)
  line(ctx, [[x, peak], [x, peak - 32]], 4)
  solid(ctx, () => {
    ctx.moveTo(x, peak - 32)
    ctx.lineTo(x + 30, peak - 24)
    ctx.lineTo(x, peak - 14)
  }, 2, true)
}

function octopus(ctx: Ctx, x: number) {
  const top = 418
  for (const [reach, lift] of [[62, 34], [118, 6]]) for (const side of [-1, 1]) {
    const ex = x + side * reach, ey = top + lift
    const arm = () => {
      ctx.beginPath()
      ctx.moveTo(x + side * 14, top + 10)
      ctx.bezierCurveTo(x + side * reach * 0.45, top - 66 + lift, ex, top - 62 + lift, ex, ey)
      ctx.stroke()
    }
    ctx.globalCompositeOperation = 'destination-out'
    ctx.lineWidth = 19
    arm()
    ctx.globalCompositeOperation = 'source-over'
    ctx.lineWidth = 11
    arm()
    line(ctx, [[ex, ey], [ex, ey + 14]], 3)
    solid(ctx, () => {
      ctx.moveTo(ex - 23, ey + 26)
      ctx.quadraticCurveTo(ex, ey + 4, ex + 23, ey + 26)
      ctx.quadraticCurveTo(ex + 21, ey + 54, ex, ey + 54)
      ctx.quadraticCurveTo(ex - 21, ey + 54, ex - 23, ey + 26)
    }, 3.5)
    solid(ctx, () => {
      ctx.moveTo(ex - 23, ey + 32)
      ctx.lineTo(ex + 23, ey + 32)
      ctx.quadraticCurveTo(ex + 21, ey + 54, ex, ey + 54)
      ctx.quadraticCurveTo(ex - 21, ey + 54, ex - 23, ey + 32)
    }, 2, true)
  }
  solid(ctx, () => {
    ctx.moveTo(x - 12, top + 20)
    ctx.lineTo(x + 12, top + 20)
    ctx.lineTo(x + 24, floor - 12)
    ctx.lineTo(x - 24, floor - 12)
    ctx.closePath()
  }, 3.5)
  for (let y = top + 44; y < floor - 14; y += 18) line(ctx, [[x - 17, y], [x + 17, y]], 3)
  solid(ctx, () => {
    ctx.moveTo(x - 34, top + 22)
    ctx.bezierCurveTo(x - 56, top - 62, x + 56, top - 62, x + 34, top + 22)
    ctx.closePath()
  }, 4, true)
  ctx.globalCompositeOperation = 'destination-out'
  for (const [dx, dy, r] of [[-15, -20, 6], [4, -28, 5], [18, -12, 5], [-4, -4, 5]]) {
    ctx.beginPath()
    ctx.arc(x + dx, top + dy, r, 0, 7)
    ctx.fill()
  }
  ctx.globalCompositeOperation = 'source-over'
  solid(ctx, () => ctx.rect(x - 74, floor - 13, 148, 13), 3, true)
}

function cup(ctx: Ctx, x: number, y: number, size: number, full: boolean) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size, size)
  solid(ctx, () => ctx.ellipse(0, 0, 50, 9, 0, 0, 7), 3.5)
  solid(ctx, () => ctx.ellipse(40, -30, 15, 14, 0, 0, 7), 6)
  solid(ctx, () => {
    ctx.moveTo(-40, -52)
    ctx.quadraticCurveTo(-36, -4, -16, -2)
    ctx.lineTo(16, -2)
    ctx.quadraticCurveTo(36, -4, 40, -52)
  }, 3.5, full)
  solid(ctx, () => ctx.ellipse(0, -52, 40, 9, 0, 0, 7), 3.5)
  ctx.globalCompositeOperation = full ? 'destination-out' : 'source-over'
  for (const at of [-20, 0, 20]) {
    ctx.beginPath()
    for (let i = 0; i < 5; i++) ctx.ellipse(at + 4.4 * Math.sin(i * 1.257), -27 - 4.4 * Math.cos(i * 1.257), 3, 3, 0, 0, 7)
    ctx.fill()
  }
  ctx.restore()
}

function bush(ctx: Ctx, x: number, size: number) {
  for (const [dx, dy, r] of [[-30, -6, 15], [30, -7, 15], [-13, -20, 17], [14, -22, 18], [0, -6, 17]]) {
    const cx = x + dx * size, cy = floor + dy * size
    // Scalloped, with a few leaves left bare.
    solid(ctx, () => {
      for (let i = 0; i < 9; i++) {
        const turn = i / 9 * 2 * Math.PI
        ctx.arc(cx + r * 0.72 * size * Math.cos(turn), cy + r * 0.72 * size * Math.sin(turn), r * 0.34 * size, turn - 1.3, turn + 1.3)
      }
      ctx.closePath()
    }, 1.5, true)
    ctx.globalCompositeOperation = 'destination-out'
    for (let i = 0; i < 4; i++) {
      ctx.beginPath()
      ctx.ellipse(cx + r * 0.55 * size * Math.sin(i * 2.4 + dx), cy - r * 0.5 * size * Math.cos(i * 1.7 + dx), 3.6 * size, 1.7 * size, i * 1.3, 0, 7)
      ctx.fill()
    }
    ctx.globalCompositeOperation = 'source-over'
  }
}

function cloud(ctx: Ctx, x: number, y: number, size: number) {
  ctx.lineWidth = 3
  for (const [dx, dy, long] of [[0, 0, 74], [22, -9, 40], [-16, 9, 46]]) line(ctx, [[x + dx * size, y + dy * size], [x + (dx + long) * size, y + dy * size]], 5 * size)
}

// Rubbed and unevenly inked. The fold has lost the most.
function rub(ctx: Ctx, seed: number, amount: number) {
  const random = chance(seed)
  ctx.globalCompositeOperation = 'destination-out'
  ctx.fillStyle = '#000'
  for (let i = 0; i < 9000 * amount; i++) {
    ctx.globalAlpha = 0.25 + 0.6 * random()
    const size = 0.8 + 2.4 * random() ** 3
    ctx.fillRect(W * random(), H * random(), size * (1 + random()), size)
  }
  for (let i = 0; i < 420 * amount; i++) {
    ctx.globalAlpha = 0.3 + 0.6 * random()
    ctx.fillRect(W / 2 + (random() - 0.5) * 16 * random(), H * random(), 1 + 3 * random(), 1 + 6 * random())
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

function picture() {
  const { canvas, ctx } = plate()
  ctx.fillStyle = ctx.strokeStyle = red
  ctx.save()
  ctx.beginPath()
  ctx.rect(frame.x, frame.y, frame.width, frame.height)
  ctx.clip()
  hills(ctx)
  cloud(ctx, 700, 92, 1)
  cloud(ctx, 440, 240, 0.8)
  cloud(ctx, 1010, 262, 0.7)
  coaster(ctx)
  wheel(ctx, 610, 352, 128)
  octopus(ctx, 420)
  carousel(ctx, 880)
  cup(ctx, 110, floor - 8, 1, false)
  cup(ctx, 222, floor - 8, 1.12, true)
  bush(ctx, 48, 0.9)
  bush(ctx, 560, 0.95)
  bush(ctx, 664, 1.15)
  bush(ctx, 1066, 1.1)
  ctx.fillRect(frame.x, floor, frame.width, H)
  ctx.restore()
  ctx.lineWidth = 5
  ctx.strokeRect(frame.x, frame.y, frame.width, frame.height)
  ctx.lineWidth = 1.8
  ctx.strokeRect(frame.x - 9, frame.y - 9, frame.width + 18, frame.height + 18)
  // The stub is printed solid, with the words left bare.
  ctx.beginPath()
  ctx.roundRect(tear + 34, 34, W - tear - 68, H - 68, 10)
  ctx.fill()
  ctx.globalCompositeOperation = 'destination-out'
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.roundRect(tear + 43, 43, W - tear - 86, H - 86, 5)
  ctx.stroke()
  ctx.textAlign = 'center'
  ctx.font = `bold 122px ${serif}`
  ctx.lineWidth = 3
  ;[...'入園券'].forEach((letter, i) => {
    ctx.fillText(letter, (tear + W) / 2, 190 + i * 154)
    ctx.strokeText(letter, (tear + W) / 2, 190 + i * 154)
  })
  ctx.globalCompositeOperation = 'source-over'
  rub(ctx, 40961, 1)
  return canvas
}

function words(dated = true) {
  const { canvas, ctx } = plate()
  ctx.fillStyle = ctx.strokeStyle = ink
  // Fattened, as a sign painter's letters are when they are cut for printing.
  ctx.font = `bold 122px ${brush}`
  ctx.lineWidth = 4
  ;[...'卡哆里樂園'].forEach((letter, i) => {
    ctx.fillText(letter, 62 + i * 122, 172)
    ctx.strokeText(letter, 62 + i * 122, 172)
  })
  ctx.textAlign = 'center'
  ctx.font = `bold 44px ${serif}`
  ctx.fillText('給孩子一個難忘的童年。', 312, 226)
  ctx.font = `bold 74px ${serif}`
  ctx.lineWidth = 2
  ctx.fillText('兒童票', 950, 128)
  ctx.strokeText('兒童票', 950, 128)
  ctx.lineWidth = 4
  ctx.strokeRect(824, 56, 252, 94)
  if (!dated) {
    rub(ctx, 7129, 0.6)
    return canvas
  }
  // Put on by hand with a rubber stamp.
  ctx.save()
  ctx.translate(dateOnFront.x, dateOnFront.y)
  ctx.rotate(-0.035)
  ctx.font = `bold 66px ${serif}`
  ctx.lineWidth = 2
  ctx.fillText('79.8.12', 0, 18)
  ctx.strokeText('79.8.12', 0, 18)
  ctx.restore()
  rub(ctx, 7129, 0.6)
  return canvas
}

function paper(ctx: Ctx, tone: string, seed: number) {
  const random = chance(seed)
  ctx.fillStyle = tone
  ctx.fillRect(0, 0, W, H)
  fibres(ctx, 0, 0, W, H, 2600, random)
}

// Fifteen years in the rain. Kept faint over the words.
function age(ctx: Ctx, seed: number) {
  const random = chance(seed)
  const blot = (x: number, y: number, r: number, stops: [number, string][]) => {
    const shade = ctx.createRadialGradient(x, y, 0, x, y, r)
    for (const [at, color] of stops) shade.addColorStop(at, color)
    ctx.fillStyle = shade
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  ctx.globalCompositeOperation = 'multiply'
  for (const [x, y, r] of [[70, 650, 235], [1300, -40, 215], [800, 668, 150]]) puddle(ctx, x, y, r, random)
  for (let i = 0; i < 46; i++) {
    const r = 3 + 15 * random() ** 3
    blot(W * random(), H * random(), r, [[0, 'rgba(122,68,22,.55)'], [0.35, 'rgba(150,92,36,.3)'], [1, 'rgba(160,104,46,0)']])
  }
  // Damp from every edge.
  for (const [x, y] of [[90, 0], [0, 90]] as Point[]) for (const far of [false, true]) {
    const shade = far ? ctx.createLinearGradient(x && W, y && H, x && W - x, y && H - y) : ctx.createLinearGradient(0, 0, x, y)
    shade.addColorStop(0, 'rgba(126,84,36,.42)')
    shade.addColorStop(0.3, 'rgba(126,84,36,.14)')
    shade.addColorStop(1, 'rgba(126,84,36,0)')
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, W, H)
  }
  ctx.globalCompositeOperation = 'source-over'
  // Folded in half, and one corner once bent over.
  const fold = (points: Point[]) => {
    ctx.strokeStyle = 'rgba(84,54,22,.4)'
    line(ctx, points.map(([x, y]): Point => [x + 2.5, y + 1]), 3)
    ctx.strokeStyle = 'rgba(255,248,222,.65)'
    line(ctx, points, 2.2)
  }
  const down: Point[] = []
  for (let y = 0; y <= H; y += 20) down.push([W / 2 + 3 * (random() - 0.5), y])
  fold(down)
  fold([[0, 92], [44, 48], [104, 0]])
}

// Soft corners, nicked edges and the row of holes along the stub.
function trim(ctx: Ctx, seed: number) {
  const random = chance(seed)
  ctx.globalCompositeOperation = 'destination-out'
  ctx.fillStyle = '#000'
  for (let y = 9; y < H; y += 18) {
    ctx.beginPath()
    ctx.arc(tear, y, 4.6, 0, 7)
    ctx.fill()
  }
  ctx.globalCompositeOperation = 'destination-in'
  const r = 26, points: Point[] = []
  const nick = () => 1 + (random() < 0.12 ? 4 : 1.2) * random()
  const corner = (x: number, y: number, from: number) => {
    for (let i = 0; i <= 6; i++) points.push([x + (r - nick()) * Math.cos(from + i * Math.PI / 12), y + (r - nick()) * Math.sin(from + i * Math.PI / 12)])
  }
  corner(r, r, Math.PI)
  for (let x = r; x < W - r; x += 16) points.push([x, nick()])
  corner(W - r, r, -Math.PI / 2)
  for (let y = r; y < H - r; y += 16) points.push([W - nick(), y])
  corner(W - r, H - r, 0)
  for (let x = W - r; x > r; x -= 16) points.push([x, H - nick()])
  corner(r, H - r, Math.PI / 2)
  for (let y = H - r; y > r; y -= 16) points.push([nick(), y])
  ctx.beginPath()
  for (const [x, y] of points) ctx.lineTo(x, y)
  ctx.closePath()
  ctx.fill()
  ctx.globalCompositeOperation = 'source-over'
}

// A child's hand. Drawn stroke by stroke, so it looks the same on every device.
const handwriting: Point[][] = [
  [[50, 6], [53, 50], [51, 90], [36, 79]], [[27, 38], [20, 54], [9, 68]], [[71, 35], [83, 49], [93, 67]],
  [[166, 2], [172, 13]], [[131, 21], [126, 40]], [[131, 23], [168, 20], [205, 22], [196, 38]],
  [[146, 44], [188, 41]], [[132, 63], [168, 60], [206, 61]], [[167, 43], [170, 70], [168, 95], [153, 85]],
]
// Where the middle of it comes out on the back.
export const nameOnBack = { x: 832, y: 285 }
export const dateOnFront = { x: 950, y: 208 }
function name(ctx: Ctx) {
  ctx.save()
  ctx.strokeStyle = '#3b4668'
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.translate(640, 196)
  ctx.rotate(-0.06)
  ctx.scale(1.75, 1.9)
  // Pressed hard at the start of a stroke, and never quite straight.
  for (const stroke of handwriting) {
    const all = stroke.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - stroke[i][0], y - stroke[i][1]), 0)
    let gone = 0
    let last = stroke[0]
    for (const [i, [x, y]] of stroke.slice(1).entries()) {
      const [fx, fy] = stroke[i], long = Math.hypot(x - fx, y - fy)
      for (let step = 1; step <= 12; step++) {
        const t = step / 12, bow = Math.sin(t * Math.PI) * long * 0.035
        const next: Point = [fx + (x - fx) * t - (y - fy) / long * bow, fy + (y - fy) * t + (x - fx) / long * bow]
        const along = (gone + long * t) / all
        line(ctx, [last, next], 6.8 - 2 * along ** 2 + 0.5 * Math.sin(gone + t * 5))
        last = next
      }
      gone += long
    }
  }
  ctx.restore()
}

function paint(back: boolean) {
  const { canvas, ctx } = plate()
  if (back) {
    // Everything but the name is the front seen through the paper.
    ctx.translate(W, 0)
    ctx.scale(-1, 1)
  }
  paper(ctx, back ? '#e6d8b0' : '#ecdcae', back ? 5501 : 79812)
  ctx.globalCompositeOperation = 'multiply'
  ctx.globalAlpha = back ? 0.07 : 0.94
  ctx.drawImage(picture(), 2, -1.5)
  ctx.drawImage(words(), 0, 0)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
  if (back) {
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    name(ctx)
    ctx.restore()
  }
  age(ctx, 79812)
  trim(ctx, 1990)
  return canvas
}

// Each side is painted once and shared by the park, the hand and the book.
const faces: HTMLCanvasElement[] = []
export const paintTicket = (back: boolean) => faces[+back] ??= paint(back)

// What lies about in the park, small, faded and yellow: the front, and under it
// the back. The date is gone and the back is empty, so it is never taken for a
// clue or for his.
export function paintLost() {
  const both = document.createElement('canvas')
  both.width = W / 2
  both.height = H
  const all = both.getContext('2d')!
  for (const back of [false, true]) {
    const { canvas, ctx } = plate()
    paper(ctx, back ? '#dcc68a' : '#dfca8e', back ? 5501 : 79812)
    ctx.globalCompositeOperation = 'multiply'
    ctx.globalAlpha = back ? 0.08 : 0.6
    ctx.drawImage(picture(), 2, -1.5)
    ctx.globalAlpha *= 0.6
    ctx.drawImage(words(false), 0, 0)
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
    age(ctx, 79812)
    trim(ctx, 1990)
    all.drawImage(canvas, 0, back ? H / 2 : 0, W / 2, H / 2)
  }
  return both
}
