import type { Point } from './sheet'

// What fifteen years in the open do to paper, shared by the notice and the ticket.
type Ctx = CanvasRenderingContext2D

// The same numbers every time, so a paper looks the same whenever it is drawn.
export function chance(seed: number) {
  return () => (seed = seed * 16807 % 2147483647) / 2147483647
}

export function stroke(ctx: Ctx, points: Point[], thick: number) {
  ctx.lineWidth = thick
  ctx.beginPath()
  for (const [x, y] of points) ctx.lineTo(x, y)
  ctx.stroke()
}

// A dried puddle, darkest where the water stopped.
export function puddle(ctx: Ctx, x: number, y: number, r: number, random: () => number, dark = 1) {
  const [a, b, c] = [random() * 7, random() * 7, random() * 7]
  const rim = (far: number) => {
    ctx.beginPath()
    for (let t = 0; t < 6.3; t += 0.06) {
      const out = far * r * (1 + 0.09 * Math.sin(2 * t + a) + 0.06 * Math.sin(5 * t + b) + 0.022 * Math.sin(13 * t + c))
      ctx.lineTo(x + 1.35 * out * Math.cos(t), y + out * Math.sin(t))
    }
    ctx.closePath()
  }
  ctx.fillStyle = `rgba(176,132,70,${0.045 * dark})`
  for (const far of [1, 0.985, 0.965, 0.93, 0.86]) {
    rim(far)
    ctx.fill()
  }
  rim(1)
  for (const [thick, deep] of [[2, 0.16], [5, 0.07], [11, 0.04]]) {
    ctx.strokeStyle = `rgba(132,88,38,${deep * dark})`
    ctx.lineWidth = thick
    ctx.stroke()
  }
}

// Fibres in cheap paper.
export function fibres(ctx: Ctx, x: number, y: number, width: number, height: number, count: number, random: () => number) {
  for (let i = 0; i < count; i++) {
    const fx = x + width * random(), fy = y + height * random(), turn = random() * 7, long = 3 + 9 * random()
    ctx.strokeStyle = random() < 0.5 ? 'rgba(255,250,228,.2)' : 'rgba(112,80,38,.11)'
    stroke(ctx, [[fx, fy], [fx + long * Math.cos(turn), fy + long * Math.sin(turn)]], 1)
  }
}
