import { chance, fibres, puddle, stroke } from './aged'
import { print as serif } from './fonts'
import { boundsOf, glyphs, outlines, photo, sheet, type Glyph, type Part, type Point } from './sheet'

// Draws the notice. The ticket is in ticket.ts. Every word is set in type, none is in a
// picture, so docs/story-outline.md can be checked against the code.
type Ctx = CanvasRenderingContext2D
const ink = '#2b2620'
// Pixels to a unit of the sheet, so that the words stay sharp when held up close.
const fine = 2

function blank(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return { canvas, ctx: canvas.getContext('2d')! }
}

function shape(ctx: Ctx, fill: string | CanvasGradient, draw: () => void) {
  ctx.fillStyle = fill
  ctx.beginPath()
  draw()
  ctx.fill()
}

// Stands in for the photograph if portrait.jpg never comes. The origin is between the eyes and
// the head is about two units high.
function paintChild(ctx: Ctx) {
  const skin = '#dba987', hair = '#241d1a'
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
  shape(ctx, hair, () => {
    ctx.moveTo(-0.84, 0.1)
    ctx.bezierCurveTo(-1.02, -1.5, 1.02, -1.5, 0.84, 0.1)
    ctx.lineTo(0.72, 0.12)
    ctx.lineTo(0.66, -0.3)
    ctx.quadraticCurveTo(0, -0.36, -0.66, -0.3)
    ctx.lineTo(-0.72, 0.12)
  })
  ctx.lineCap = 'round'
  const line = (color: string, thick: number, draw: () => void) => {
    ctx.strokeStyle = color
    ctx.lineWidth = thick
    ctx.beginPath()
    draw()
    ctx.stroke()
  }
  for (const side of [-1, 1]) {
    line(hair, 0.05, () => {
      ctx.moveTo(side * 0.46, -0.17)
      ctx.quadraticCurveTo(side * 0.32, -0.23, side * 0.18, -0.17)
    })
    line(hair, 0.07, () => ctx.arc(side * 0.32, 0.1, 0.13, Math.PI * 1.1, Math.PI * 1.9))
  }
  line('#b97f60', 0.05, () => ctx.arc(0, 0.27, 0.09, 0.4, Math.PI - 0.4))
  shape(ctx, '#fff6ea', () => ctx.arc(0, 0.42, 0.28, 0.12, Math.PI - 0.12))
  line('#9c4f40', 0.045, () => {
    ctx.arc(0, 0.42, 0.28, 0.12, Math.PI - 0.12)
    ctx.closePath()
  })
}

// Made by portrait.py. The sheet is drawn once, so the game waits for this.
let copy: HTMLImageElement | undefined
export async function loadPortrait(version: string) {
  const image = new Image()
  image.src = `assets/portrait.jpg?v=${version}`
  try {
    await image.decode()
    copy = image
  } catch (error) {
    console.warn('照片未載入，改用簡圖。', error)
  }
}

// A photocopy of a photograph.
function paintPortrait(width: number, height: number) {
  if (copy) return copy
  const { canvas, ctx } = blank(width, height)
  ctx.fillStyle = '#b9b2a4'
  ctx.fillRect(0, 0, width, height)
  ctx.translate(width / 2, height * 0.45)
  ctx.scale(width * 0.29, width * 0.29)
  paintChild(ctx)
  const image = ctx.getImageData(0, 0, width, height)
  for (let i = 0; i < image.data.length; i += 4) {
    const [r, g, b] = image.data.subarray(i, i + 3)
    const grey = 24 + 0.82 * (0.3 * r + 0.59 * g + 0.11 * b) + (Math.random() - 0.5) * 40
    image.data.set([grey * 1.02, grey, grey * 0.93], i)
  }
  ctx.putImageData(image, 0, 0)
  return canvas
}

function set(ctx: Ctx, { text, x, y, size, upright }: Glyph) {
  ctx.save()
  ctx.translate(x, y)
  ctx.font = `bold ${size}px ${serif}`
  // In a column a colon lies on its side, and a comma sits up and right.
  if (!upright && text === '：') ctx.rotate(Math.PI / 2)
  const box = ctx.measureText(text)
  const wide = box.actualBoundingBoxRight + box.actualBoundingBoxLeft
  if (/[，。：]/.test(text)) {
    const [dx, dy] = text === '：' ? [0, 0] : upright ? [-0.22, 0.28] : [0.26, -0.3]
    ctx.fillText(text, dx * size - (box.actualBoundingBoxRight - box.actualBoundingBoxLeft) / 2,
      dy * size + (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2)
  } else {
    // Numbers share one cell.
    ctx.scale(Math.min(1, size * 1.05 / wide), 1)
    ctx.textAlign = 'center'
    ctx.fillText(text, 0, size * 0.36)
  }
  ctx.restore()
}

// Everything on the notice but the photograph. Worn thin in places.
let printed: HTMLCanvasElement | undefined
function print() {
  if (printed) return printed
  const { width, height } = sheet
  const { canvas, ctx } = blank(width * fine, height * fine)
  ctx.scale(fine, fine)
  ctx.fillStyle = ctx.strokeStyle = ink
  // The border runs round the whole sheet, so a torn part shows where it was cut off.
  for (const [inset, thick] of [[19, 6], [28, 1.8]]) {
    ctx.lineWidth = thick
    ctx.strokeRect(inset, inset, width - 2 * inset, height - 2 * inset)
  }
  for (const glyph of glyphs) set(ctx, glyph)
  const random = chance(4177)
  ctx.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 15000; i++) {
    ctx.globalAlpha = 0.15 + 0.5 * random()
    const size = 0.6 + 1.9 * random() ** 4
    ctx.fillRect(width * random(), height * random(), size * (1 + random()), size)
  }
  return printed = canvas
}

// No two parts come from the same copy: each has faded and stained its own way.
const wear: Record<Part, [tint: string, stain: number]> = {
  first: ['#f6efdc', 0.2], carousel: ['#e6dcc2', 0.8], cups: ['#f3e6c4', 0.35], octopus: ['#dfe0cf', 0.6],
  climb: ['#fbf6e6', 0.1], house: ['#dfcfaa', 0.7], office: ['#f4ecd6', 0.3],
}

const { width: W, height: H } = sheet
// The sides that were never torn stay straight.
const uncut = ([ax, ay]: Point, [bx, by]: Point) =>
  (ax === bx && (ax === 0 || ax === W)) || (ay === by && (ay === 0 || ay === H))
// Fine teeth along one stretch of a tear. The part on the other side makes the
// same ones, whichever way round it goes.
function teeth(a: Point, b: Point): Point[] {
  const flip = a[0] > b[0] || (a[0] === b[0] && a[1] > b[1])
  const [p, q] = flip ? [b, a] : [a, b]
  const random = chance(1 + Math.round(Math.abs(p[0] * 7919 + p[1] * 104729 + q[0] * 31 + q[1])))
  for (let i = 0; i < 3; i++) random()
  const dx = q[0] - p[0], dy = q[1] - p[1], long = Math.hypot(dx, dy) || 1
  const count = Math.max(1, Math.round(long / 2.6))
  const line: Point[] = []
  for (let i = 1; i < count; i++) {
    const off = (random() - 0.5) * (random() < 0.12 ? 9 : 3.4)
    line.push([p[0] + dx * i / count - dy / long * off, p[1] + dy * i / count + dx / long * off])
  }
  return flip ? line.reverse() : line
}

// Room around a part for its loose fibres.
const spare = 8
export type Cut = { canvas: HTMLCanvasElement; x: number; y: number; width: number; height: number }
const cuts = new Map<string, Cut>()
// One torn part. Its back has nothing on it.
export function cutOf(part: Part, back = false): Cut {
  const key = part + back
  const known = cuts.get(key)
  if (known) return known
  const bounds = boundsOf([part])
  const x = bounds.x - spare, y = bounds.y - spare
  const width = Math.ceil(bounds.width) + 2 * spare, height = Math.ceil(bounds.height) + 2 * spare
  const layer = () => {
    const made = blank(width * fine, height * fine)
    made.ctx.scale(fine, fine)
    made.ctx.translate(-x, -y)
    made.ctx.lineCap = made.ctx.lineJoin = 'round'
    return made
  }
  const [tint, stain] = wear[part]
  const random = chance(977 + Math.round(stain * 1000) + (back ? 5000 : 0))
  const tears: Point[][] = [], edge: Point[] = []
  outlines[part].forEach((from, i, all) => {
    const to = all[(i + 1) % all.length]
    const between = uncut(from, to) ? [] : teeth(from, to)
    edge.push(from, ...between)
    if (!uncut(from, to)) tears.push([from, ...between, to])
  })
  const trace = (ctx: Ctx) => {
    ctx.beginPath()
    for (const [px, py] of edge) ctx.lineTo(px, py)
    ctx.closePath()
  }

  // The printed face.
  const face = layer()
  const { ctx } = face
  trace(ctx)
  ctx.save()
  ctx.clip()
  ctx.fillStyle = '#d8cba8'
  ctx.fillRect(x, y, width, height)
  fibres(ctx, x, y, width, height, width * height / 420, random)
  if (!back) {
    if (part === 'office') ctx.drawImage(paintPortrait(photo.width, photo.height), photo.x, photo.y, photo.width, photo.height)
    ctx.globalCompositeOperation = 'multiply'
    ctx.globalAlpha = 0.93
    ctx.drawImage(print(), 0, 0, W, H)
    ctx.globalAlpha = 1
  }
  ctx.globalCompositeOperation = 'multiply'
  ctx.fillStyle = tint
  ctx.fillRect(x, y, width, height)
  puddle(ctx, x + width * (0.2 + stain * 0.7), y + height * (0.9 - stain * 0.5), 90 + stain * 90, random, 0.8 + stain)
  puddle(ctx, x + width * random(), y + height * random(), 26 + 40 * random(), random, 0.9)
  for (let i = 0; i < width * height / 9000; i++) {
    const r = 1.5 + 7 * random() ** 3, cx = x + width * random(), cy = y + height * random()
    shape(ctx, `rgba(134,84,32,${(0.1 + 0.2 * random()).toFixed(2)})`, () => ctx.ellipse(cx, cy, r, r * (0.7 + 0.3 * random()), 0, 0, 7))
  }
  // Where tape once held the corners of the sheet.
  for (const [cx, cy, turn] of [[0, 0, -1], [W, 0, 1], [W, H, -1], [0, H, 1]]) {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(turn * Math.PI / 4)
    ctx.fillStyle = 'rgba(150,104,44,.24)'
    ctx.fillRect(-90, -27, 180, 54)
    ctx.restore()
  }
  ctx.globalCompositeOperation = 'source-over'
  crumple(ctx, x, y, width, height, random)
  ctx.restore()

  // Torn paper splits: the face gives way a little before the core does.
  ctx.globalCompositeOperation = 'destination-out'
  let along = random() * 100
  for (const tear of tears) for (let i = 1; i < tear.length; i++) {
    along += Math.hypot(tear[i][0] - tear[i - 1][0], tear[i][1] - tear[i - 1][1])
    const bare = 2.7 + 1.9 * Math.sin(along / 23) + 1.3 * Math.sin(along / 9.1) + 1.2 * random()
    stroke(ctx, [tear[i - 1], tear[i]], 2 * Math.max(0.5, bare))
  }

  const core = layer()
  const under = core.ctx
  trace(under)
  under.fillStyle = '#efe5c9'
  under.fill()
  under.save()
  under.clip()
  for (const tear of tears) for (const [px, py] of tear) for (let i = 0; i < 3; i++) {
    under.strokeStyle = random() < 0.5 ? 'rgba(255,252,238,.8)' : 'rgba(150,124,80,.35)'
    const turn = random() * 7, hx = px + (random() - 0.5) * 16, hy = py + (random() - 0.5) * 16
    stroke(under, [[hx, hy], [hx + 5 * Math.cos(turn), hy + 5 * Math.sin(turn)]], 0.8)
  }
  under.restore()
  under.strokeStyle = 'rgba(239,229,201,.75)'
  for (const tear of tears) for (const [px, py] of tear) {
    if (random() > 0.16) continue
    const turn = random() * 7, long = 2 + 4 * random()
    stroke(under, [[px, py], [px + long * Math.cos(turn), py + long * Math.sin(turn)]], 0.7)
  }
  under.shadowColor = 'rgba(66,44,18,.55)'
  under.shadowBlur = 2 * fine
  under.setTransform(1, 0, 0, 1, 0, 0)
  under.drawImage(face.canvas, 0, 0)
  const cut = { canvas: core.canvas, x, y, width, height }
  cuts.set(key, cut)
  return cut
}

// Once screwed up, then flattened: creases that catch the light on one side.
function crumple(ctx: Ctx, x: number, y: number, width: number, height: number, random: () => number) {
  const far = Math.hypot(width, height)
  const crease = (cx: number, cy: number, turn: number, long: number, deep: number) => {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(turn)
    for (const side of [-1, 1]) {
      const reach = 20 + 50 * random(), tone = side < 0 ? '255,248,222' : '78,52,20'
      ctx.save()
      ctx.scale(long / 2, side * reach)
      const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
      shade.addColorStop(0, `rgba(${tone},${deep})`)
      shade.addColorStop(0.4, `rgba(${tone},${deep * 0.5})`)
      shade.addColorStop(1, `rgba(${tone},0)`)
      shape(ctx, shade, () => ctx.arc(0, 0, 1, 0, Math.PI))
      ctx.restore()
    }
    const line: Point[] = []
    for (let at = -long / 2; at <= long / 2; at += 14) line.push([at, (random() - 0.5) * 2.4])
    ctx.strokeStyle = `rgba(74,48,18,${deep * 1.5})`
    stroke(ctx, line.map(([px, py]): Point => [px, py + 1.3]), 1.1)
    ctx.strokeStyle = `rgba(255,249,226,${deep * 2})`
    stroke(ctx, line, 1)
    ctx.restore()
  }
  for (let i = 0; i < width * height / 15000; i++) {
    crease(x + width * random(), y + height * random(), random() * 7, 70 + 170 * random(), 0.1 + 0.12 * random())
  }
  // One right across, from being kept in a pocket.
  crease(x + width * (0.4 + 0.2 * random()), y + height * (0.5 + 0.1 * random()), (random() - 0.5) * 0.24, far * 1.3, 0.2)
}

export function drawParts(ctx: Ctx, parts: Part[]) {
  for (const part of parts) {
    const { canvas, x, y, width, height } = cutOf(part)
    ctx.drawImage(canvas, x, y, width, height)
  }
}

// Only as large as what has been found, so the picture never shows how much
// is still to come. `sharp` is for reading up close.
export function picture(parts: Part[], sharp = false) {
  const { x, y, width, height } = boundsOf(parts)
  const scale = sharp ? fine : 1
  const { canvas, ctx } = blank(Math.ceil(width + 2 * spare) * scale, Math.ceil(height + 2 * spare) * scale)
  ctx.scale(scale, scale)
  ctx.translate(spare - x, spare - y)
  drawParts(ctx, parts)
  return canvas
}

// The scrap as it lies in the hand after taking it from the board: one corner turned up, and a
// shadow under it. Painted once. The size includes the room for the shadow.
let scrap: Cut | undefined
export function scrapOf(): Cut {
  if (scrap) return scrap
  const front = cutOf('first'), reverse = cutOf('first', true)
  const room = 60
  const x = front.x - room, y = front.y - room, width = front.width + 2 * room, height = front.height + 2 * room
  const layer = () => {
    const made = blank(width * fine, height * fine)
    made.ctx.scale(fine, fine)
    made.ctx.translate(-x, -y)
    return made
  }
  // The corner folds over the line from a to b.
  const a: Point = [W - 96, 520], b: Point = [W + 20, 350]
  const dx = b[0] - a[0], dy = b[1] - a[1], long = Math.hypot(dx, dy)
  const nx = dy / long, ny = -dx / long
  // Which side of the line is kept: the one with the middle of the scrap.
  const side = (675 - a[0]) * nx + (200 - a[1]) * ny > 0 ? 1 : -1
  const half = (ctx: Ctx, keep: boolean) => {
    const way = (keep ? 1 : -1) * side * 2000
    ctx.beginPath()
    for (const [t, out] of [[-9, 0], [9, 0], [9, way], [-9, way]]) ctx.lineTo(a[0] + dx * t + nx * out, a[1] + dy * t + ny * out)
    ctx.closePath()
  }
  const flat = layer()
  half(flat.ctx, true)
  flat.ctx.clip()
  flat.ctx.drawImage(front.canvas, front.x, front.y, front.width, front.height)
  // The sheet darkens as it bends towards the fold.
  const bend = flat.ctx.createLinearGradient(a[0], a[1], a[0] + nx * side * 90, a[1] + ny * side * 90)
  bend.addColorStop(0, 'rgba(60,38,14,.5)')
  bend.addColorStop(0.45, 'rgba(60,38,14,.16)')
  bend.addColorStop(1, 'rgba(60,38,14,0)')
  flat.ctx.globalCompositeOperation = 'source-atop'
  flat.ctx.fillStyle = bend
  flat.ctx.fillRect(x, y, width, height)

  const flap = layer()
  // Mirrored in the fold.
  const off = 2 * (a[0] * nx + a[1] * ny)
  flap.ctx.transform(1 - 2 * nx * nx, -2 * nx * ny, -2 * nx * ny, 1 - 2 * ny * ny, off * nx, off * ny)
  half(flap.ctx, false)
  flap.ctx.clip()
  flap.ctx.drawImage(reverse.canvas, reverse.x, reverse.y, reverse.width, reverse.height)
  // Rounded: dark at the fold, a highlight, then falling away again.
  const round = flap.ctx.createLinearGradient(a[0], a[1], a[0] - nx * side * 80, a[1] - ny * side * 80)
  round.addColorStop(0, 'rgba(66,42,16,.5)')
  round.addColorStop(0.28, 'rgba(255,246,216,.4)')
  round.addColorStop(0.6, 'rgba(120,86,40,.12)')
  round.addColorStop(1, 'rgba(66,42,16,.36)')
  flap.ctx.globalCompositeOperation = 'source-atop'
  flap.ctx.fillStyle = round
  flap.ctx.fillRect(x - 400, y - 400, width + 800, height + 800)

  const { canvas, ctx } = blank(width * fine, height * fine)
  const lay = (image: HTMLCanvasElement, color: string, blur: number, down: number) => {
    Object.assign(ctx, { shadowColor: color, shadowBlur: blur * fine, shadowOffsetX: -down * 0.5 * fine, shadowOffsetY: down * fine })
    ctx.drawImage(image, 0, 0)
  }
  lay(flat.canvas, 'rgba(0,0,0,.75)', 26, 16)
  lay(flap.canvas, 'rgba(30,18,6,.6)', 9, 2)
  return scrap = { canvas, x, y, width, height }
}
