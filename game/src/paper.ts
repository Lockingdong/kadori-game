import { boundsOf, glyphs, outlines, photo, sheet, type Glyph, type Part } from './sheet'

// Draws the notice and the ticket. Every word is set in type, none is in a
// picture, so docs/story-outline.md can be checked against the code.
type Ctx = CanvasRenderingContext2D
const ink = '#2b2620', serif = '"Songti TC","Noto Serif TC","PMingLiU",serif'

function blank(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return { canvas, ctx: canvas.getContext('2d')! }
}

function shape(ctx: Ctx, fill: string, draw: () => void) {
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
  image.src = `/assets/portrait.jpg?v=${version}`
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

let printed: HTMLCanvasElement | undefined
function print() {
  if (printed) return printed
  const { canvas, ctx } = blank(sheet.width, sheet.height)
  ctx.fillStyle = '#d8cba8'
  ctx.fillRect(0, 0, sheet.width, sheet.height)
  ctx.drawImage(paintPortrait(photo.width, photo.height), photo.x, photo.y)
  ctx.fillStyle = ink
  for (const glyph of glyphs) set(ctx, glyph)
  return printed = canvas
}

// No two parts come from the same copy: each has faded and stained its own way.
const wear: Record<Part, [tint: string, stain: number]> = {
  first: ['#f6efdc', 0.2], carousel: ['#e6dcc2', 0.8], cups: ['#f3e6c4', 0.35], octopus: ['#dfe0cf', 0.6],
  climb: ['#fbf6e6', 0.1], house: ['#dfcfaa', 0.7], office: ['#f4ecd6', 0.3],
}
export type Cut = { canvas: HTMLCanvasElement; x: number; y: number; width: number; height: number }
const cuts = new Map<string, Cut>()
// One torn part. Its back has nothing on it.
export function cutOf(part: Part, back = false): Cut {
  const key = part + back
  const known = cuts.get(key)
  if (known) return known
  const { x, y, width, height } = boundsOf([part])
  const { canvas, ctx } = blank(Math.ceil(width), Math.ceil(height))
  ctx.translate(-x, -y)
  const trace = () => {
    ctx.beginPath()
    for (const [px, py] of outlines[part]) ctx.lineTo(px, py)
    ctx.closePath()
  }
  trace()
  ctx.clip()
  if (back) {
    ctx.fillStyle = '#d8cba8'
    ctx.fillRect(x, y, width, height)
  } else ctx.drawImage(print(), 0, 0)
  const [tint, stain] = wear[part]
  ctx.globalCompositeOperation = 'multiply'
  ctx.fillStyle = tint
  ctx.fillRect(x, y, width, height)
  const cx = x + width * (0.2 + stain * 0.7), cy = y + height * (0.9 - stain * 0.5), r = 90 + stain * 90
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(stain * 4)
  ctx.scale(1.5, 0.8)
  ctx.translate(-cx, -cy)
  const water = ctx.createRadialGradient(cx, cy, r * 0.5, cx, cy, r)
  water.addColorStop(0, `rgba(170,140,90,${0.18 * stain})`)
  water.addColorStop(0.93, `rgba(150,115,65,${0.4 * stain})`)
  water.addColorStop(1, 'rgba(150,115,65,0)')
  ctx.fillStyle = water
  ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r)
  ctx.restore()
  // One fold through all of it.
  ctx.fillStyle = 'rgba(120,100,70,.35)'
  ctx.fillRect(x, 800, width, 3)
  ctx.globalCompositeOperation = 'source-over'
  // Bare fibre along the tear.
  ctx.strokeStyle = 'rgba(247,240,220,.75)'
  ctx.lineWidth = 7
  trace()
  ctx.stroke()
  const cut = { canvas, x, y, width, height }
  cuts.set(key, cut)
  return cut
}

export function drawParts(ctx: Ctx, parts: Part[]) {
  for (const part of parts) {
    const { canvas, x, y } = cutOf(part)
    ctx.drawImage(canvas, x, y)
  }
}

// Only as large as what has been found, so the picture never shows how much
// is still to come.
export function picture(parts: Part[]) {
  const { x, y, width, height } = boundsOf(parts)
  const { canvas, ctx } = blank(Math.ceil(width), Math.ceil(height))
  ctx.translate(-x, -y)
  drawParts(ctx, parts)
  return canvas
}

// A child's hand. Drawn stroke by stroke, so it looks the same on every device.
const handwriting: [number, number][][] = [
  [[50, 6], [53, 50], [51, 90], [36, 79]], [[27, 38], [20, 54], [9, 68]], [[71, 35], [83, 49], [93, 67]],
  [[166, 2], [172, 13]], [[131, 21], [126, 40]], [[131, 23], [168, 20], [205, 22], [196, 38]],
  [[146, 44], [188, 41]], [[132, 63], [168, 60], [206, 61]], [[167, 43], [170, 70], [168, 95], [153, 85]],
]
export const ticketSize = { width: 680, height: 340 }
// Fifteen years in the rain: rust spots, a crease and dark edges. Faint, so
// that every word stays as easy to read.
function age(ctx: Ctx) {
  const { width, height } = ticketSize
  let seed = 79812
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  for (let i = 0; i < 46; i++) {
    const x = width * random(), y = height * random(), r = 2 + 9 * random() ** 3
    shape(ctx, `rgba(134,84,32,${(0.1 + 0.16 * random()).toFixed(2)})`, () => ctx.ellipse(x, y, r, r * (0.7 + 0.3 * random()), 0, 0, 7))
  }
  for (const [x, tone] of [[width / 2 - 1, 'rgba(255,248,220,.5)'], [width / 2 + 2, 'rgba(90,62,30,.3)']] as const) {
    ctx.fillStyle = tone
    ctx.fillRect(x, 0, 2, height)
  }
  for (let i = 0; i < 6; i++) {
    ctx.strokeStyle = 'rgba(110,74,34,.07)'
    ctx.lineWidth = 6 + i * 7
    ctx.strokeRect(0, 0, width, height)
  }
}
export function paintTicket(back: boolean) {
  const { width, height } = ticketSize
  const { canvas, ctx } = blank(width, height)
  ctx.fillStyle = back ? '#e3d3a4' : '#ecd58f'
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = 'rgba(120,90,40,.16)'
  ctx.fillRect(width * 0.62, 0, 3, height)
  age(ctx)
  if (back) {
    ctx.strokeStyle = '#3b4668'
    ctx.lineWidth = 8
    ctx.lineCap = ctx.lineJoin = 'round'
    ctx.translate(430, 176)
    ctx.rotate(-0.06)
    ctx.scale(0.8, 0.95)
    for (const stroke of handwriting) {
      ctx.beginPath()
      for (const [x, y] of stroke) ctx.lineTo(x, y)
      ctx.stroke()
    }
    return canvas
  }
  ctx.fillStyle = '#a5392f'
  for (const x of [0, width - 34]) ctx.fillRect(x, 0, 34, height)
  ctx.strokeStyle = '#a5392f'
  ctx.lineWidth = 4
  ctx.strokeRect(52, 18, width - 104, height - 36)
  ctx.fillStyle = ink
  ctx.textAlign = 'center'
  ctx.font = `bold 50px ${serif}`
  ctx.fillText('卡哆里樂園　入園券', width / 2, 98, 540)
  ctx.font = `bold 78px ${serif}`
  ctx.fillText('兒童票', width / 2, 206)
  ctx.font = 'bold 42px monospace'
  ctx.fillText('79.8.12', width / 2, 282)
  return canvas
}
