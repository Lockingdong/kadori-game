// Everything painted on a board. All of it is set in type and drawn here, and
// then left out in the rain for fifteen years.
type Ctx = CanvasRenderingContext2D
type Draw = (ctx: Ctx, width: number, height: number) => void

function dice(seed: number) {
  let now = seed * 7919 % 2147483647 || 1
  return () => (now = now * 16807 % 2147483647) / 2147483647
}

// Faded, chipped to the primer, streaked and rusty at the edges. `amount` is
// kept low where the words have to be read.
export function weather(ctx: Ctx, w: number, h: number, seed: number, amount = 1, grain = 1) {
  // `grain` below 1 for a board so large that chips are small on it.
  const random = dice(seed), unit = Math.min(w, h)
  const patch = (x: number, y: number, r: number, color: string) => {
    ctx.fillStyle = color
    ctx.beginPath()
    const corners = 9
    for (let i = 0; i < corners; i++) {
      const a = i / corners * 2 * Math.PI, far = r * (0.55 + 0.6 * random())
      ctx.lineTo(x + far * Math.cos(a), y + far * Math.sin(a) * 0.8)
    }
    ctx.closePath()
    ctx.fill()
  }
  // Bleached unevenly.
  for (let i = 0; i < 12 * amount; i++) {
    const x = w * random(), y = h * random(), r = unit * (0.25 + 0.5 * random())
    const pale = ctx.createRadialGradient(x, y, 0, x, y, r)
    pale.addColorStop(0, random() < 0.5 ? 'rgba(214,203,178,.13)' : 'rgba(38,34,26,.17)')
    pale.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = pale
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  // Dirty water, from the top edge down.
  for (let i = 0; i < w / unit * 26 * amount; i++) {
    const x = w * random(), long = h * (0.2 + 0.8 * random()), wide = unit * (0.004 + 0.02 * random())
    const run = ctx.createLinearGradient(0, 0, 0, long)
    run.addColorStop(0, `rgba(46,38,28,${(0.1 + 0.22 * random()).toFixed(2)})`)
    run.addColorStop(1, 'rgba(46,38,28,0)')
    ctx.fillStyle = run
    ctx.fillRect(x, 0, wide, long)
  }
  // Paint that came off, mostly along the edges, with brown iron in the middle.
  for (let i = 0; i < w / unit * 44 * amount / grain; i++) {
    const near = random() ** 3 * 0.5, side = random()
    const x = side < 0.5 ? w * random() : side < 0.75 ? unit * near : w - unit * near
    const y = side < 0.25 ? unit * near : side < 0.5 ? h - unit * near : h * random()
    const r = unit * (0.006 + 0.034 * random() ** 3) * grain
    patch(x, y, r * 1.35, 'rgba(163,155,136,.8)')
    patch(x, y, r, '#5d4936')
    if (r > unit * 0.016 * grain) {
      const run = ctx.createLinearGradient(0, y, 0, y + r * 9)
      run.addColorStop(0, 'rgba(104,78,52,.55)')
      run.addColorStop(1, 'rgba(104,78,52,0)')
      ctx.fillStyle = run
      ctx.fillRect(x - r * 0.5, y, r, r * 9)
    }
  }
}

function screws(ctx: Ctx, w: number, h: number, inset: number, r: number) {
  for (const x of [inset, w - inset]) for (const y of [inset, h - inset]) {
    ctx.fillStyle = 'rgba(30,24,18,.6)'
    ctx.beginPath()
    ctx.arc(x, y + r * 0.3, r * 1.35, 0, 7)
    ctx.fill()
    ctx.fillStyle = '#6b6357'
    ctx.beginPath()
    ctx.arc(x, y, r, 0, 7)
    ctx.fill()
  }
}

let signs = 0
// The park's own signs: dark enamel, a cream rim and cream letters.
export const plate = (text: string): Draw => (ctx, w, h) => {
  ctx.fillStyle = '#1f3438'
  ctx.fillRect(0, 0, w, h)
  ctx.strokeStyle = ctx.fillStyle = '#ecd9ac'
  ctx.lineWidth = h * 0.028
  ctx.strokeRect(h * 0.075, h * 0.075, w - h * 0.15, h * 0.85)
  ctx.font = `bold ${h * 0.61}px serif`
  ctx.textAlign = 'center'
  ctx.fillText(text, w / 2, h * 0.725, w * 0.88)
  weather(ctx, w, h, ++signs, 0.75)
  screws(ctx, w, h, h * 0.15, h * 0.028)
}

// One character of the name over the gate, in a round-cornered frame.
export const tile = (text: string, seed: number): Draw => (ctx, w, h) => {
  ctx.fillStyle = '#e4d6b2'
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#8c3a2f'
  ctx.beginPath()
  ctx.roundRect(w * 0.05, h * 0.05, w * 0.9, h * 0.9, w * 0.13)
  ctx.fill()
  ctx.strokeStyle = '#d6a94f'
  ctx.lineWidth = w * 0.022
  ctx.beginPath()
  ctx.roundRect(w * 0.095, h * 0.095, w * 0.81, h * 0.81, w * 0.1)
  ctx.stroke()
  ctx.fillStyle = '#f1e4c4'
  ctx.font = `bold ${h * 0.68}px serif`
  ctx.textAlign = 'center'
  ctx.fillText(text, w / 2, h * 0.745)
  weather(ctx, w, h, 60 + seed, 1)
}

// The wall across the street: a night fair under a fan of rays.
export const welcome: Draw = (ctx, w, h) => {
  const horizon = h * 0.86, middle = w / 2
  ctx.fillStyle = '#2c5557'
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#38686a'
  for (let i = 0; i < 22; i += 2) {
    const a = Math.PI * (1 + i / 22), b = Math.PI * (1 + (i + 1) / 22)
    ctx.beginPath()
    ctx.moveTo(middle, horizon)
    ctx.lineTo(middle + w * Math.cos(a), horizon + w * Math.sin(a))
    ctx.lineTo(middle + w * Math.cos(b), horizon + w * Math.sin(b))
    ctx.fill()
  }
  // A string of flags along the top.
  const flags = 46, flag = w / flags
  for (let i = 0; i < flags; i++) {
    const hang = (x: number) => h * (0.045 + 0.05 * Math.abs(Math.sin(x / flags * Math.PI * 4)))
    ctx.fillStyle = ['#b1503f', '#e0c88f', '#cf9a3f'][i % 3]
    ctx.beginPath()
    ctx.moveTo(i * flag + 2, hang(i))
    ctx.lineTo((i + 1) * flag - 2, hang(i + 1))
    ctx.lineTo((i + 0.5) * flag, hang(i + 0.5) + h * 0.085)
    ctx.fill()
  }
  // Tents and a wheel at both ends.
  for (const side of [-1, 1]) {
    const x = middle + side * w * 0.415, y = h * 0.52, r = h * 0.25
    ctx.strokeStyle = '#d8bf86'
    ctx.lineWidth = h * 0.011
    for (const share of [1, 0.88]) {
      ctx.beginPath()
      ctx.arc(x, y, r * share, 0, 7)
      ctx.stroke()
    }
    ctx.beginPath()
    for (let i = 0; i < 12; i++) {
      ctx.moveTo(x, y)
      ctx.lineTo(x + r * Math.cos(i * Math.PI / 6), y + r * Math.sin(i * Math.PI / 6))
    }
    for (const lean of [-1, 1]) {
      ctx.moveTo(x, y)
      ctx.lineTo(x + lean * r * 0.62, horizon)
    }
    ctx.stroke()
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = ['#b1503f', '#e0c88f', '#cf9a3f'][i % 3]
      ctx.beginPath()
      ctx.arc(x + r * Math.cos(i * Math.PI / 6), y + r * Math.sin(i * Math.PI / 6), h * 0.033, 0, 7)
      ctx.fill()
    }
  }
  ctx.fillStyle = '#8c3a2f'
  ctx.fillRect(0, horizon, w, h - horizon)
  ctx.fillStyle = '#e0c88f'
  ctx.fillRect(0, horizon, w, h * 0.018)
  ctx.textAlign = 'center'
  ctx.lineJoin = 'round'
  const line = (text: string, y: number, size: number, color: string, under: string, span: number) => {
    ctx.font = `bold ${size}px serif`
    const chars = [...text]
    for (const [i, char] of chars.entries()) {
      const x = middle + span * w * (i / (chars.length - 1) - 0.5)
      ctx.fillStyle = under
      ctx.fillText(char, x + size * 0.045, y + size * 0.05)
      ctx.strokeStyle = under
      ctx.lineWidth = size * 0.05
      ctx.strokeText(char, x, y)
      ctx.fillStyle = color
      ctx.fillText(char, x, y)
    }
  }
  line('歡迎光臨', h * 0.32, h * 0.15, '#e9c66f', '#1d3a3c', 0.26)
  line('卡哆里樂園', h * 0.7, h * 0.33, '#f2e6c8', '#8c3a2f', 0.5)
  ctx.font = `bold ${h * 0.085}px sans-serif`
  ctx.fillStyle = '#f0dfb4'
  ctx.fillText([...'KADORI'].join('  '), middle, h * 0.958)
  weather(ctx, w, h, 97, 1.5, 0.35)
}
