import { brush } from './fonts'
import { dice, type Ctx, type Draw } from './signwork'

// What was painted on the walls along the street, and what thirty years of rain
// did to it.

// `cracks` run from the top down. `mould` is how much of it there is.
function age(ctx: Ctx, w: number, h: number, random: () => number, cracks = 9, mould = 1) {
  ctx.lineCap = ctx.lineJoin = 'round'
  const trace = (points: number[]) => {
    ctx.beginPath()
    for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1])
    ctx.stroke()
  }
  // Paint that came off with the plaster, down to older paint and to concrete.
  const flake = (x: number, y: number, r: number, color: string) => {
    ctx.fillStyle = color
    ctx.beginPath()
    const lean = random() * 3, thin = 0.4 + 0.5 * random()
    for (let i = 0; i < 17; i++) {
      const a = i / 17 * 2 * Math.PI, far = r * (0.35 + 0.95 * random())
      const dx = far * Math.cos(a) * 1.4, dy = far * Math.sin(a) * thin
      ctx.lineTo(x + dx * Math.cos(lean) - dy * Math.sin(lean), y + dx * Math.sin(lean) + dy * Math.cos(lean))
    }
    ctx.fill()
  }
  // In clusters: where some has gone, more follows.
  for (let i = 0; i < 46; i++) {
    const cx = w * random(), cy = h * (random() < 0.5 ? random() * 0.25 : random()), wide = h * (0.02 + 0.09 * random())
    for (let k = 0; k < 14; k++) {
      const x = cx + wide * (random() + random() - 1) * 1.3, y = cy + wide * (random() + random() - 1), r = h * (0.002 + 0.016 * random() ** 3)
      flake(x, y, r * 1.4, 'rgba(216,186,104,.6)')
      flake(x, y, r, ['#8a7a55', '#7c7058', '#6a5f49'][k % 3])
    }
  }
  // Mould: a dark crust along the top, runs below it, specks everywhere.
  for (let i = 0; i < 240 * mould; i++) {
    const x = w * random(), long = h * (0.06 + 0.8 * random() ** 2.4), wide = h * (0.01 + 0.06 * random() ** 2)
    ctx.save()
    ctx.translate(x, 0)
    ctx.scale(wide, long)
    const run = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    run.addColorStop(0, `rgba(30,26,18,${(0.16 + 0.3 * random()).toFixed(2)})`)
    run.addColorStop(0.5, `rgba(30,26,18,${(0.06 + 0.16 * random()).toFixed(2)})`)
    run.addColorStop(1, 'rgba(30,26,18,0)')
    ctx.fillStyle = run
    ctx.fillRect(-1, 0, 2, 1)
    ctx.restore()
  }
  for (let i = 0; i < 2600 * mould; i++) {
    const x = w * random(), y = h * random() ** 1.7
    ctx.globalAlpha = 0.12 + 0.4 * random()
    flake(x, y, h * (0.0015 + 0.011 * random() ** 4), '#231e15')
  }
  ctx.globalAlpha = 1
  const foot = ctx.createLinearGradient(0, h, 0, h * 0.8)
  foot.addColorStop(0, 'rgba(24,24,16,.6)')
  foot.addColorStop(1, 'rgba(24,24,16,0)')
  ctx.fillStyle = foot
  ctx.fillRect(0, h * 0.8, w, h * 0.2)
  // Cracks, from the top down.
  ctx.lineJoin = 'round'
  for (let i = 0; i < cracks; i++) {
    let x = w * (i + 0.2 + 0.6 * random()) / cracks, y = h * 0.3 * random() ** 2
    const line = [x, y], end = h * (0.5 + 0.5 * random())
    while (y < end) line.push(x += h * 0.028 * (random() - 0.5), y += h * (0.01 + 0.03 * random()))
    ctx.strokeStyle = 'rgba(24,19,12,.75)'
    ctx.lineWidth = h * 0.0035
    trace(line)
  }
}

// The name as a wall painter fattens it: each letter is a few very thick
// strokes in a box of 100. No font has these.
type Fat = { thick: number; strokes: number[][]; frame?: number[] }
const fat: Fat[] = [
  { thick: 17, strokes: [[50, 8, 50, 50], [50, 28, 82, 28], [8, 51, 92, 51], [50, 51, 50, 93], [57, 66, 79, 80]] },
  { thick: 11, strokes: [
    [4, 32, 27, 32, 27, 66, 4, 66, 4, 32],
    [64, 2, 41, 27], [57, 14, 88, 14, 66, 40, 40, 51], [56, 27, 65, 33],
    [75, 44, 43, 73], [66, 57, 98, 57, 74, 86, 37, 98], [62, 71, 72, 77]] },
  { thick: 15, strokes: [
    [17, 10, 83, 10, 83, 52, 17, 52, 17, 10], [17, 31, 83, 31], [50, 10, 50, 91], [20, 72, 80, 72], [7, 92, 93, 92]] },
  { thick: 9.5, strokes: [
    [52, 1, 46, 10], [37, 13, 63, 13, 63, 43, 37, 43, 37, 13], [37, 28, 63, 28],
    [21, 5, 9, 20, 24, 21], [26, 15, 8, 38, 27, 37], [23, 30, 29, 43],
    [83, 5, 73, 20, 88, 21], [92, 15, 72, 38, 91, 37], [87, 30, 93, 43],
    [6, 58, 94, 58], [50, 50, 50, 97], [43, 63, 11, 91], [57, 63, 89, 91]] },
  { thick: 8.5, frame: [7, 6, 93, 6, 93, 95, 7, 95, 7, 6], strokes: [
    [31, 23, 69, 23], [50, 15, 50, 35], [24, 36, 76, 36], [36, 47, 64, 47, 64, 57, 36, 57, 36, 47],
    [48, 60, 23, 76], [39, 68, 39, 85, 50, 79], [72, 63, 60, 71], [51, 61, 77, 84]] },
]
// KADORI, in a box 7 wide and 10 high.
const plain: number[][][] = [
  [[0, 0, 0, 10], [7, 0, 0, 6], [2.6, 4, 7, 10]],
  [[0, 10, 3.5, 0, 7, 10], [1.3, 7, 5.7, 7]],
  [[0, 0, 4.4, 0, 7, 2.6, 7, 7.4, 4.4, 10, 0, 10, 0, 0]],
  [[2.2, 0, 4.8, 0, 7, 2.2, 7, 7.8, 4.8, 10, 2.2, 10, 0, 7.8, 0, 2.2, 2.2, 0]],
  [[0, 10, 0, 0, 5, 0, 7, 1.6, 7, 4, 5, 5.6, 0, 5.6], [3.4, 5.6, 7, 10]],
  [[3.5, 0, 3.5, 10]],
]

// The retaining wall across the street, painted when the park opened: a yellow
// ground, the name in fat red letters, a red band and a green foot. Black mould
// has come down it since, and the plaster has cracked.
export const mural: Draw = (ctx, w, h) => {
  const random = dice(83)
  ctx.fillStyle = '#c8982c'
  ctx.fillRect(0, 0, w, h)
  // Laid on in patches, no two of the same yellow.
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = random() < 0.5 ? 'rgba(226,180,66,.13)' : 'rgba(140,96,24,.1)'
    ctx.fillRect(w * random() - h * 0.3, h * random() - h * 0.1, h * (0.2 + 0.7 * random()), h * (0.06 + 0.2 * random()))
  }
  const band = (from: number, to: number, color: string) => {
    ctx.fillStyle = '#1f1a14'
    ctx.fillRect(0, h * (from - 0.008), w, h * (to - from + 0.016))
    ctx.fillStyle = '#d9cfb4'
    ctx.fillRect(0, h * (from - 0.003), w, h * (to - from + 0.006))
    ctx.fillStyle = color
    ctx.fillRect(0, h * (from + 0.004), w, h * (to - from - 0.008))
  }
  band(0.765, 0.875, '#8f2620')
  ctx.fillStyle = '#2f5b3a'
  ctx.fillRect(0, h * 0.945, w, h * 0.055)

  ctx.lineCap = ctx.lineJoin = 'round'
  const trace = (points: number[]) => {
    ctx.beginPath()
    for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1])
    ctx.stroke()
  }
  const size = h * 0.42, pitch = w * 0.178
  fat.forEach(({ thick, strokes, frame }, i) => {
    ctx.save()
    ctx.translate(w / 2 + pitch * (i - 2) - size * 0.55, h * 0.1 + h * 0.01 * (random() - 0.5))
    ctx.rotate((random() - 0.5) * 0.02)
    ctx.scale(size / 100 * 1.1, size / 100)
    for (const [color, more] of [['rgba(29,23,18,.8)', 7], ['#cdbf98', 4.6], ['#8f2720', 0]] as const) {
      ctx.strokeStyle = color
      ctx.lineWidth = thick + more
      strokes.forEach(trace)
      if (!frame) continue
      ctx.lineWidth = 14 + more
      trace(frame)
    }
    ctx.restore()
  })
  // The brush did not cover evenly, and the sun took some of the red.
  for (let i = 0; i < 260; i++) {
    const x = w * (0.06 + 0.88 * random()), y = h * (0.08 + 0.46 * random()), r = h * (0.02 + 0.07 * random())
    const pale = ctx.createRadialGradient(x, y, 0, x, y, r)
    pale.addColorStop(0, random() < 0.45 ? 'rgba(206,150,62,.16)' : 'rgba(40,20,12,.2)')
    pale.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = pale
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  ctx.strokeStyle = '#2f5f9c'
  ctx.lineCap = 'butt'
  ctx.lineJoin = 'miter'
  plain.forEach((strokes, i) => {
    ctx.save()
    ctx.translate(w / 2 + w * 0.075 * (i - 2.5) - h * 0.035, h * 0.6)
    ctx.scale(h * 0.0098, h * 0.0098)
    ctx.lineWidth = 2.1
    strokes.forEach(trace)
    ctx.restore()
  })

  age(ctx, w, h, random)
}

// One picture for each of the five rides, on a sheet 100 wide and 138 high.
type Scene = { name: string; sky: string; land: string; ground: string; draw: (ctx: Ctx, random: () => number) => void }
const outline = '#2b2a26'
function shape(ctx: Ctx, color: string, points: number[], line = 1) {
  ctx.beginPath()
  for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1])
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
  if (!line) return
  ctx.strokeStyle = outline
  ctx.lineWidth = line
  ctx.stroke()
}
function round(ctx: Ctx, color: string, x: number, y: number, rx: number, ry = rx, line = 1) {
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, 0, 0, 7)
  ctx.fillStyle = color
  ctx.fill()
  if (!line) return
  ctx.strokeStyle = outline
  ctx.lineWidth = line
  ctx.stroke()
}
function pole(ctx: Ctx, color: string, wide: number, ...points: number[]) {
  for (const [tone, more] of [[outline, 1.4], [color, 0]] as const) {
    ctx.beginPath()
    for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1])
    ctx.strokeStyle = tone
    ctx.lineWidth = wide + more
    ctx.stroke()
  }
}
function horse(ctx: Ctx, x: number, y: number, size: number, color: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size, size)
  pole(ctx, '#c9a24a', 0.9, 0, -17, 0, 13)
  for (const [from, to] of [[-6, -10], [-5, -3], [5, 9], [4, 3]]) pole(ctx, color, 1.6, from, 3, to, 7, to - 1, 11)
  shape(ctx, color, [-9, -3, -4, -4, 3, -4, 7, -13, 10, -14, 15, -9, 13, -7, 10, -8, 9, 1, 6, 4, -7, 4])
  pole(ctx, '#5b3a28', 1.4, -9, -2, -13, 1, -13, 6)
  shape(ctx, '#a5382c', [-3, -5, 3, -5, 3, 0, -3, 0], 0.7)
  ctx.restore()
}
function cup(ctx: Ctx, x: number, y: number, size: number, color: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size, size)
  round(ctx, '#d8d0b8', 0, 11, 17, 4)
  ctx.beginPath()
  ctx.ellipse(14, 1, 6, 6, 0, 0, 7)
  ctx.strokeStyle = outline
  ctx.lineWidth = 3.6
  ctx.stroke()
  ctx.strokeStyle = color
  ctx.lineWidth = 2
  ctx.stroke()
  shape(ctx, color, [-14, -8, 14, -8, 12, 4, 7, 11, -7, 11, -12, 4])
  shape(ctx, '#e4dcc2', [-13.3, -3, 13.3, -3, 12.6, 1, -12.6, 1], 0)
  round(ctx, '#4b4238', 0, -8, 14, 3.6)
  ctx.restore()
}
const scenes: Scene[] = [
  { name: '旋轉木馬', sky: '#6ea394', land: '#4f8a68', ground: '#b29a5c', draw(ctx) {
    round(ctx, '#8a4a34', 50, 113, 42, 10)
    round(ctx, '#c79a4c', 50, 109, 42, 9)
    shape(ctx, '#5f8fa0', [41, 62, 59, 62, 59, 106, 41, 106])
    for (const x of [46, 50, 54]) pole(ctx, '#e0d6b8', 0.6, x, 64, x, 105)
    horse(ctx, 50, 84, 0.72, '#cbb48e')
    horse(ctx, 24, 90, 0.95, '#e6dfcc')
    horse(ctx, 74, 92, 1.05, '#9a6a48')
    for (let i = 0; i < 8; i++) shape(ctx, i % 2 ? '#dccfa6' : '#a83c2e', [50, 33, 8 + i * 10.5, 58, 18.5 + i * 10.5, 58])
    for (let i = 0; i < 8; i++) round(ctx, i % 2 ? '#c9983e' : '#3f7d78', 13.25 + i * 10.5, 60, 5.2, 4.2)
    pole(ctx, '#c9983e', 1.4, 50, 33, 50, 27)
    shape(ctx, '#a83c2e', [50, 26, 60, 29, 50, 32], 0.7)
  } },
  { name: '咖啡杯', sky: '#c5b67e', land: '#a9a062', ground: '#b3835a', draw(ctx) {
    round(ctx, '#7d6a50', 50, 104, 45, 19)
    round(ctx, '#d2b878', 50, 101, 45, 18)
    round(ctx, '#b0553e', 50, 101, 30, 11, 0.8)
    round(ctx, '#d2b878', 50, 101, 26, 9, 0.8)
    cup(ctx, 50, 76, 0.85, '#3f7d78')
    cup(ctx, 24, 91, 1, '#c9983e')
    cup(ctx, 73, 97, 1.15, '#a83c2e')
  } },
  { name: '八爪章魚', sky: '#5b8fb6', land: '#4c7f92', ground: '#6f8f86', draw(ctx) {
    const arms = [[-42, -14], [-34, 14], [-18, 29], [18, 29], [34, 14], [42, -14], [24, -31], [-24, -31]]
    const cabins = ['#c9983e', '#a83c2e', '#e0d6b8', '#4d8a5a']
    shape(ctx, '#3b5a63', [40, 84, 60, 84, 66, 118, 34, 118])
    arms.forEach(([x, y], i) => {
      pole(ctx, '#7c4a78', 4.4, 50, 78, 50 + x * 0.55, 74 + y * 0.35 - 9, 50 + x, 78 + y - 3)
      pole(ctx, '#40454a', 0.8, 50 + x, 76 + y, 50 + x, 82 + y)
      round(ctx, cabins[i % 4], 50 + x, 85 + y, 7, 5)
      round(ctx, '#2c3436', 50 + x, 83 + y, 5, 2.2, 0.6)
    })
    round(ctx, '#7c4a78', 50, 70, 16, 17)
    for (const x of [44, 56]) { round(ctx, '#eee6cd', x, 68, 4.4, 5); round(ctx, '#1f1d1b', x, 69, 1.9, 2.6, 0) }
    pole(ctx, '#2c2028', 1, 45, 78, 50, 80, 55, 78)
  } },
  { name: '鬼屋', sky: '#4b5a78', land: '#3d5355', ground: '#5c5a46', draw(ctx, random) {
    round(ctx, '#d8cda0', 79, 42, 7, 7, 0)
    shape(ctx, '#57463a', [14, 62, 86, 62, 82, 118, 18, 118])
    for (let i = 0; i < 12; i++) pole(ctx, '#6b5747', 0.5, 19 + i * 5.6, 64, 20 + i * 5.5, 116)
    shape(ctx, '#2f3338', [8, 64, 30, 40, 70, 40, 92, 64])
    // The bald grey face over the door, one horn broken off.
    shape(ctx, '#b9b19c', [28, 54, 24, 30, 33, 47], 0.9)
    shape(ctx, '#b9b19c', [66, 47, 70, 41, 73, 54], 0.9)
    round(ctx, '#aaa38f', 50, 68, 25, 24)
    pole(ctx, '#26221e', 3, 32, 56, 45, 63)
    pole(ctx, '#26221e', 3, 68, 56, 55, 63)
    for (const x of [39, 61]) { round(ctx, '#e3dabd', x, 67, 5.4, 3.6); round(ctx, '#a8432c', x, 67, 2.3, 2.6, 0) }
    shape(ctx, '#7f7866', [50, 66, 55, 77, 45, 77], 0.7)
    shape(ctx, '#17171a', [32, 84, 68, 84, 66, 118, 34, 118])
    for (let i = 0; i < 7; i++) shape(ctx, '#d8ceae', [33 + i * 5, 84, 38 + i * 5, 84, 35.5 + i * 5, 91 + 4 * random()], 0.6)
  } },
  { name: '雲霄飛車', sky: '#7aa9bd', land: '#7c9a5e', ground: '#a98a55', draw(ctx) {
    for (let i = 0; i < 9; i++) pole(ctx, '#4c6f8c', 1, 6 + i * 11, 118, 6 + i * 11, [52, 66, 90, 106, 108, 106, 92, 72, 58][i])
    const track: number[] = []
    for (let i = 0; i <= 14; i++) track.push(2 + i * 2.9, 44 + 64 * Math.sin(i / 14 * Math.PI / 2) ** 1.6)
    for (let i = 0; i <= 26; i++) { const a = i / 26 * 2 * Math.PI; track.push(46 + 21 * Math.sin(a) + i * 0.3, 86 + 22 * Math.cos(a)) }
    for (let i = 0; i <= 12; i++) track.push(56 + i * 3.6, 108 - 60 * (i / 12) ** 1.8)
    pole(ctx, '#c9983e', 3, ...track)
    for (let i = 0; i < 3; i++) {
      ctx.save()
      ctx.translate(12 + i * 7.6, 50 + i * 11)
      ctx.rotate(0.95)
      shape(ctx, ['#a83c2e', '#d8ceae', '#a83c2e'][i], [-6, -7, 6, -7, 6, 1, -6, 1])
      for (const x of [-3, 3]) round(ctx, '#d9b08a', x, -9, 2, 2.2, 0.6)
      ctx.restore()
    }
  } },
]

// Side by side with white bars between them, seen from the street.
export const gallery: Draw = (ctx, w, h) => {
  const random = dice(151), wide = w / scenes.length, unit = wide / 100
  ctx.lineCap = ctx.lineJoin = 'round'
  scenes.forEach(({ name, sky, land, ground, draw }, i) => {
    ctx.save()
    ctx.translate(i * wide, 0)
    ctx.scale(unit, h / 138)
    ctx.beginPath()
    ctx.rect(0, 0, 100, 138)
    ctx.clip()
    const air = ctx.createLinearGradient(0, 0, 0, 80)
    air.addColorStop(0, sky)
    air.addColorStop(1, '#c9c7a6')
    ctx.fillStyle = air
    ctx.fillRect(0, 0, 100, 138)
    // Hills far off, then grass in short strokes of a wide brush.
    ctx.globalAlpha = 0.55
    for (const [y, up] of [[62, 15], [72, 9]]) {
      const hills = [0, 138]
      for (let x = 0; x <= 100; x += 10) hills.push(x, y - up * Math.sin(x * 0.05 + i * 1.7 + y) ** 2 - 4 * random())
      shape(ctx, y < 70 ? '#5d7f86' : land, [...hills, 100, 138], 0)
    }
    ctx.globalAlpha = 1
    const field = ctx.createLinearGradient(0, 74, 0, 138)
    field.addColorStop(0, land)
    field.addColorStop(1, ground)
    ctx.fillStyle = field
    ctx.fillRect(0, 80, 100, 58)
    for (let k = 0; k < 420; k++) {
      const x = 100 * random(), y = 138 * random(), low = y > 74
      ctx.strokeStyle = low ? [land, ground, '#3f6246', '#b8a860'][k % 4] : ['#e0e0cc', sky, '#8db0b4'][k % 3]
      ctx.globalAlpha = low ? 0.4 : 0.16
      ctx.lineWidth = low ? 0.9 : 3
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + (low ? 3 * random() - 1.5 : 10), y - (low ? 3 + 4 * random() : random() * 2))
      ctx.stroke()
    }
    ctx.globalAlpha = 1
    draw(ctx, random)
    // The name in a white frame, as on a ticket.
    const half = 7 + name.length * 6.6
    ctx.beginPath()
    ctx.roundRect(50 - half, 7, half * 2, 17, 5)
    ctx.fillStyle = 'rgba(150,48,36,.82)'
    ctx.fill()
    ctx.strokeStyle = '#ded6be'
    ctx.lineWidth = 1.3
    ctx.stroke()
    ctx.fillStyle = '#e4dcc4'
    ctx.font = `12.5px ${brush}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(name, 50, 15.8)
    ctx.restore()
  })
  ctx.fillStyle = '#cfc8b4'
  for (let i = 0; i <= scenes.length; i++) ctx.fillRect(i * wide - 2.2 * unit, 0, 4.4 * unit, h)
  // Sun and rain have thinned all of it.
  ctx.fillStyle = 'rgba(176,170,146,.24)'
  ctx.fillRect(0, 0, w, h)
  age(ctx, w, h, random, 7, 0.8)
}

// Bare concrete above the painted wall, black where the water comes down and
// green where it stays.
export const bank: Draw = (ctx, w, h) => {
  const random = dice(97)
  ctx.fillStyle = '#7d7869'
  ctx.fillRect(0, 0, w, h)
  const blot = (color: string, x: number, y: number, rx: number, ry: number) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(rx, ry)
    const soft = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    soft.addColorStop(0, color)
    soft.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'))
    ctx.fillStyle = soft
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
  for (let i = 0; i < 150; i++) blot(`rgba(28,27,21,${(0.2 + 0.35 * random()).toFixed(2)})`, w * random(), h * random() * 0.3, h * (0.06 + 0.3 * random()), h * (0.4 + 0.8 * random()))
  for (let i = 0; i < 130; i++) blot(`rgba(62,78,38,${(0.15 + 0.35 * random()).toFixed(2)})`, w * random(), h * (0.4 + 0.7 * random()), h * (0.1 + 0.4 * random()), h * (0.1 + 0.3 * random()))
  // Where one pour ended and the next began.
  ctx.fillStyle = 'rgba(24,22,17,.5)'
  for (const y of [0.34, 0.72]) ctx.fillRect(0, h * y, w, h * 0.012)
  for (let x = 0; x < w; x += h * 0.9) ctx.fillRect(x, 0, h * 0.01, h)
  age(ctx, w, h, random, 6, 0.6)
}
