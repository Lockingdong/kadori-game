// Drops the tarpaulin of game/src/tarp.ts over its tricycle and writes how it
// came to lie to game/src/tarp.json, in millimetres. Needs nothing but Node:
//   node assets/models/tarp.mjs
// The tricycle is the one in game/src/leftovers.ts, tipped over as in tarp.ts.
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const tipped = -1.93, axle = { y: 0.1, z: -0.22 }
const wide = 1.5, long = 1.3, columns = 30, rows = 26
// Where its middle is dropped, and how far it is turned.
// How little it gives aslant, how little it bends, and its weight.
const shear = 0.05, bend = 0.008, weight = 3
const middle = { x: 0.03, z: -0.27 }, askew = 0.13

// What holds the cloth up, as balls where the parts are. They are thicker than
// those, or the cloth would slip past between its own points.
const balls = []
const ball = (x, y, z, r) => {
  const c = Math.cos(tipped), s = Math.sin(tipped), up = y - axle.y, on = z - axle.z
  balls.push({ x, y: up * c - on * s + axle.y, z: up * s + on * c, r })
}
// The front wheel and its mudguard: this is the head.
for (let i = 0; i < 18; i++) {
  const a = i * Math.PI / 9
  for (const x of [-0.03, 0.03]) ball(x, 0.15 + 0.12 * Math.sin(a), 0.3 + 0.12 * Math.cos(a), 0.075)
}
ball(0, 0.15, 0.3, 0.075)
for (let i = -10; i <= 10; i++) ball(i * 0.021, 0.54 - 0.00013 * i * i, 0.2 - 0.0011 * i * i, 0.04)
for (let i = 0; i <= 8; i++) ball(0, 0.31 + 0.026 * i, 0.27 - 0.009 * i, 0.05)
for (let i = 0; i <= 8; i++) ball(0, 0.2 + 0.025 * i, -0.1 + 0.04 * i, 0.05)
for (const x of [-0.05, 0, 0.05]) ball(x, 0.35, -0.1, 0.06)
for (const x of [-1, 1]) ball(x * 0.09, 0.15, 0.3 + x * 0.06, 0.045)

const line = columns + 1, flat = [], threads = []
for (let y = 0; y <= rows; y++) for (let x = 0; x <= columns; x++) {
  const a = (x / columns - 0.5) * wide, b = (y / rows - 0.5) * long
  flat.push(a * Math.cos(askew) + b * Math.sin(askew) + middle.x, 0.82, b * Math.cos(askew) - a * Math.sin(askew) + middle.z)
}
const now = Float64Array.from(flat)
// Never the same twice across, or it would fall like a tent.
let seed = 31
const chance = () => (seed = seed * 16807 % 2147483647) / 2147483647
for (let i = 1; i < now.length; i += 3) now[i] += 0.02 * chance()
const join = (a, b, stiff) => threads.push([3 * a, 3 * b, Math.hypot(now[3 * a] - now[3 * b], now[3 * a + 2] - now[3 * b + 2]), stiff])
for (let y = 0; y <= rows; y++) for (let x = 0; x <= columns; x++) {
  const i = y * line + x
  if (x < columns) join(i, i + 1, 1)
  if (y < rows) join(i, i + line, 1)
  if (x < columns && y < rows) {
    join(i, i + line + 1, shear)
    join(i + 1, i + line, shear)
  }
  // Heavy canvas: wide folds, no small ones.
  if (x < columns - 2) join(i, i + 3, bend)
  if (y < rows - 2) join(i, i + 3 * line, bend)
}

const before = now.slice(), steps = 700
for (let step = 0; step < steps; step++) {
  // Let down gently, so that it does not tear itself through the wheel.
  const keeps = step < steps * 0.8 ? 0.97 : 0.8
  for (let i = 0; i < now.length; i++) {
    const was = now[i]
    now[i] += (was - before[i]) * keeps - (i % 3 === 1 ? weight / 3600 : 0)
    before[i] = was
  }
  for (let round = 0; round < 28; round++) {
    for (const [i, j, far, stiff] of threads) {
      const x = now[j] - now[i], y = now[j + 1] - now[i + 1], z = now[j + 2] - now[i + 2]
      const is = Math.sqrt(x * x + y * y + z * z) || 1e-6, pull = 0.5 * stiff * (is - far) / is
      now[i] += x * pull
      now[i + 1] += y * pull
      now[i + 2] += z * pull
      now[j] -= x * pull
      now[j + 1] -= y * pull
      now[j + 2] -= z * pull
    }
    for (let i = 0; i < now.length; i += 3) {
      for (const b of balls) {
        const x = now[i] - b.x, y = now[i + 1] - b.y, z = now[i + 2] - b.z, off = x * x + y * y + z * z
        if (off >= b.r * b.r) continue
        const out = b.r / (Math.sqrt(off) || 1e-6)
        now[i] = b.x + x * out
        now[i + 1] = b.y + y * out
        now[i + 2] = b.z + z * out
        // It hardly slides on what it lies on.
        for (const k of [0, 2]) before[i + k] += 0.2 * (now[i + k] - before[i + k])
      }
      if (now[i + 1] < 0.012) {
        now[i + 1] = 0.012
        for (const k of [0, 2]) before[i + k] += 0.3 * (now[i + k] - before[i + k])
      }
    }
  }
}

const stretched = Math.max(...threads.map(([i, j, far]) => Math.hypot(now[i] - now[j], now[i + 1] - now[j + 1], now[i + 2] - now[j + 2]) / far))
const top = Math.max(...now.filter((_, i) => i % 3 === 1))
console.log(`top ${top.toFixed(3)} m, longest thread ${stretched.toFixed(2)}`)
if (top < 0.65 || stretched > 1.3) throw new Error('the cloth fell through')
const file = fileURLToPath(new URL('../../game/src/tarp.json', import.meta.url))
writeFileSync(file, JSON.stringify({ columns, rows, at: Array.from(now, m => Math.round(1000 * m)) }) + '\n')
if (process.argv.includes('--look')) for (const k of [2, 0]) {
  const high = {}
  for (let i = 0; i < now.length; i += 3) { const at = Math.round(now[i + k] * 20); high[at] = Math.max(high[at] ?? 0, now[i + 1]) }
  for (const at of Object.keys(high).map(Number).sort((a, b) => a - b)) console.log((at / 20).toFixed(2).padStart(6), '#'.repeat(Math.round(high[at] * 60)))
  console.log()
}
