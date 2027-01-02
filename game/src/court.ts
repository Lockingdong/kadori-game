import * as T from 'three'
import { chance, puddle, stroke } from './aged'
import { clad } from './cladding'
import { wardens } from './crowd'
import { blot, country, lanterns, linings, onBoards, printed, trodden, wall } from './hall'
import { litByLamp } from './lantern'
import { join, slab, tube, type Part } from './leftovers'

// What lies past the hall: the turn between painted rocks, where two machines
// stuck on their rails, the court with its long desk under a broken bridge, and
// the back of it all along the staff passage. Nothing here stops anyone, can be
// used or can be read. What stands in the rooms is in crowd.ts and judge.ts.
const turn = { west: 50, east: 54, north: 16.125, south: 20 }

// Rocks as for a stage: grey slabs leaning on each other, with black between.
function rocks(long: number, seed: number) {
  const face = document.createElement('canvas'), scale = 200, high = 3.3
  const W = face.width = Math.round(long * scale), H = face.height = Math.round(high * scale)
  const ctx = face.getContext('2d')!, random = chance(seed)
  ctx.save()
  ctx.scale(scale, -scale)
  ctx.translate(0, -3.25)
  ctx.lineJoin = ctx.lineCap = 'round'
  ctx.fillStyle = '#1b1a19'
  ctx.fillRect(-1, -0.1, long + 2, high + 0.2)
  // From the back, up under the ceiling, to the front along the floor.
  for (let row = 0; row < 4; row++) {
    const base = 2.1 - 0.72 * row, light = 50 + 17 * row
    for (let x = -0.4 + 0.3 * random(); x < long + 0.4; x += 0.62 + 0.42 * random()) {
      const wide = 0.5 + 0.3 * random(), tall = 0.72 + 0.55 * random(), lean = 0.22 * (random() - 0.5)
      const peak: [number, number] = [x + lean, base + tall], tone = light * (0.85 + 0.3 * random())
      const left: [number, number][] = [[x - wide, base - 0.5], [x - wide * 0.86, base + tall * 0.35], [x - wide * 0.36, base + tall * 0.72], peak]
      const right: [number, number][] = [peak, [x + wide * 0.42, base + tall * 0.66], [x + wide * 0.78, base + tall * 0.28], [x + wide, base - 0.5]]
      const paint = (points: [number, number][], share: number) => {
        ctx.beginPath()
        for (const [px, py] of points) ctx.lineTo(px, py)
        ctx.fillStyle = `rgb(${tone * share | 0},${tone * share * 0.97 | 0},${tone * share * 0.9 | 0})`
        ctx.fill()
      }
      paint([...left, ...right], 1)
      const ridge: [number, number][] = [peak, [x + 0.05 + lean * 0.4, base + tall * 0.5], [x - 0.04, base], [x + 0.07, base - 0.5]]
      paint([...ridge, ...right.slice(1).reverse()], 0.46)
      // Dry brush down the slopes, and an ink line round the whole.
      for (let i = 0; i < 22; i++) {
        const t = random(), px = x - wide * 0.8 * t + lean * (1 - t), py = base + tall * (0.85 - 0.75 * t)
        ctx.strokeStyle = random() < 0.5 ? 'rgba(18,17,16,.4)' : 'rgba(176,172,154,.24)'
        stroke(ctx, [[px, py], [px - 0.03 + 0.05 * random(), py - 0.12 - 0.2 * random()]], 0.008 + 0.01 * random())
      }
      ctx.strokeStyle = 'rgba(12,11,10,.85)'
      stroke(ctx, [...left, ...right.slice(1)], 0.014)
    }
  }
  const fade = ctx.createLinearGradient(0, 0.9, 0, -0.05)
  fade.addColorStop(0, 'rgba(16,13,11,0)')
  fade.addColorStop(1, 'rgba(16,13,11,.8)')
  ctx.fillStyle = fade
  ctx.fillRect(0, -0.05, long, 0.95)
  ctx.restore()
  for (let i = 0; i < 5; i++) puddle(ctx, W * random(), H * random(), 50 + 90 * random(), random, 1)
  return printed(face)
}

// The bridge everyone has to cross, and its middle is gone. Nobody is on it.
const span = { from: 56.15, long: 4.9 }
const bridge = () => onBoards(span.from, span.long, true, 1283, (ctx, random) => {
  const end = span.from + span.long, middle = span.from + span.long / 2
  country(ctx, span.from, span.long, random)
  // Black water, high, with long white curls.
  ctx.fillStyle = '#27302f'
  ctx.fillRect(span.from, 0.9, span.long, 0.72)
  for (let row = 0; row < 7; row++) {
    const y = 1.58 - 0.085 * row
    ctx.strokeStyle = `rgba(150,152,134,${0.22 + 0.06 * row})`
    for (let x = span.from - 0.2 * random(); x < end; x += 0.3) {
      const points: [number, number][] = []
      for (let t = 0; t <= 1; t += 0.1) points.push([x + 0.3 * t, y + 0.035 * Math.sin(Math.PI * t) ** 2 * (1 + row * 0.12)])
      stroke(ctx, points, 0.007)
      if (random() < 0.3) stroke(ctx, [[x + 0.13, y + 0.03], [x + 0.17, y + 0.062], [x + 0.21, y + 0.045], [x + 0.19, y + 0.03]], 0.007)
    }
  }
  // Both ends of a steep arch, on piers, and planks hanging off the break.
  const arch = (x: number) => 1.62 + 0.72 * Math.sqrt(Math.max(0, 1 - ((x - middle) / 2.28) ** 2)), gap = 0.5
  for (const side of [-1, 1]) {
    const at = (t: number) => middle + side * (gap + (2.2 - gap) * t)
    for (const t of [0.2, 0.55, 0.9]) blot(ctx, [[at(t) - 0.07, 1.3], [at(t) - 0.055, arch(at(t)) - 0.05], [at(t) + 0.055, arch(at(t)) - 0.05], [at(t) + 0.07, 1.3]], '#211a17')
    const deck: [number, number][] = [], under: [number, number][] = []
    for (let t = 0; t <= 1.001; t += 0.1) {
      deck.push([at(t), arch(at(t))])
      under.unshift([at(t), arch(at(t)) - 0.13 - 0.02 * Math.sin(t * 40)])
    }
    ctx.beginPath()
    for (const [x, y] of [...deck, ...under]) ctx.lineTo(x, y)
    ctx.fillStyle = '#5f2219'
    ctx.fill()
    ctx.strokeStyle = '#1d1511'
    ctx.lineWidth = 0.018
    ctx.stroke()
    for (let t = 0; t < 1; t += 0.045) stroke(ctx, [[at(t), arch(at(t))], [at(t), arch(at(t)) - 0.1]], 0.005)
    // Rails that end in the air.
    ctx.strokeStyle = '#4d1f18'
    for (const up of [0.13, 0.24]) stroke(ctx, deck.slice(1).map(([x, y]) => [x, y + up]), 0.026)
    for (let t = 0.1; t <= 1; t += 0.15) {
      stroke(ctx, [[at(t), arch(at(t))], [at(t), arch(at(t)) + 0.3]], 0.034)
      blot(ctx, [[at(t) - 0.025, arch(at(t)) + 0.29], [at(t), arch(at(t)) + 0.36], [at(t) + 0.025, arch(at(t)) + 0.29]], '#8a7040')
    }
    ctx.strokeStyle = '#2a201a'
    for (let k = 0; k < 4; k++) {
      const x = at(0) - side * (0.02 + 0.05 * k), y = arch(at(0)) - 0.06 - 0.035 * k
      stroke(ctx, [[x + side * 0.1, y + 0.05], [x - side * 0.04, y - 0.1 - 0.06 * random()]], 0.022)
    }
  }
  // Two planks that the water keeps.
  for (const [x, y, lean] of [[middle - 0.16, 1.5, 0.05], [middle + 0.25, 1.36, -0.03]]) stroke(ctx, [[x - 0.14, y - lean], [x + 0.14, y + lean]], 0.032)
  // Mist under it.
  for (let i = 0; i < 46; i++) {
    const x = span.from + span.long * random(), y = 1.35 + 0.45 * random(), r = 0.14 + 0.3 * random()
    const soft = ctx.createRadialGradient(x, y, 0, x, y, r)
    soft.addColorStop(0, 'rgba(146,144,124,.13)')
    soft.addColorStop(1, 'rgba(146,144,124,0)')
    ctx.fillStyle = soft
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
})

// Two flat rails for each machine, level with the tiles, a slot for the chain
// between them, and old chains from the ceiling, far above anyone's head.
const rust = 0x4a3a2c, dark = 0x1c1815
export function machinery() {
  const parts: Part[] = []
  for (const { x, z } of wardens) {
    for (const side of [-0.2, 0.2]) parts.push(slab([0.045, 0.012, 2.1], [x + side, 0.027, z + 0.75], rust))
    parts.push(slab([0.07, 0.01, 2.1], [x, 0.0265, z + 0.75], dark))
    for (let k = 0; k < 7; k++) parts.push(slab([0.46, 0.008, 0.03], [x, 0.0265, z - 0.1 + k * 0.28], dark))
    // Where the rails end, a buffer.
    parts.push(slab([0.5, 0.02, 0.05], [x, 0.03, z + 1.82], rust))
  }
  const random = chance(77)
  for (const [x, z, long] of [[50.5, 17.2, 0.62], [51.55, 16.5, 0.85], [52.1, 17.5, 0.5], [52.45, 16.6, 0.7], [53.5, 17.1, 0.56], [51.1, 18.6, 0.38], [53.2, 18.7, 0.42]]) {
    for (let k = 0; k * 0.043 < long; k++) parts.push({ shape: new T.TorusGeometry(0.02, 0.0046, 4, 8).scale(0.72, 1.35, 1).rotateY(k % 2 * Math.PI / 2 + 0.3 * random()).translate(x + 0.004 * Math.sin(k), 3.13 - 0.043 * k, z), color: rust })
    parts.push(tube([[x, 3.13 - long, z], [x + 0.012, 3.06 - long, z], [x + 0.045, 3.03 - long, z], [x + 0.06, 3.08 - long, z]], 0.007, rust))
  }
  return new T.Mesh(join(parts), litByLamp(new T.MeshLambertMaterial({ vertexColors: true }), true))
}

// On the desk, for a judge who is not sitting at it: brushes gone stiff, a dry
// inkstone, a block of wood to knock with and a few rolls tied shut.
export function desk() {
  const top = 0.905, parts: Part[] = [], wood = 0x3a2721, cord = 0x6d332a, paper = 0x8f8261
  const roll = (x: number, z: number, lean: number, y = 0) => {
    const turned = (shape: T.BufferGeometry, color: number) => parts.push({ shape: shape.rotateZ(Math.PI / 2).rotateY(lean).translate(x, top + 0.028 + y, z), color })
    turned(new T.CylinderGeometry(0.027, 0.027, 0.34, 12), paper)
    turned(new T.CylinderGeometry(0.012, 0.012, 0.4, 8), wood)
    turned(new T.CylinderGeometry(0.029, 0.029, 0.014, 12), cord)
  }
  parts.push(slab([0.19, 0.03, 0.13], [59.12, top + 0.015, 19.22], 0x232323), slab([0.13, 0.004, 0.08], [59.13, top + 0.031, 19.22], 0x121212))
  parts.push(slab([0.15, 0.05, 0.065], [58.62, top + 0.025, 19.16], wood), slab([0.11, 0.018, 0.04], [58.62, top + 0.058, 19.16], wood))
  // A rack with four brushes hanging from it.
  for (const x of [59.55, 59.97]) parts.push(slab([0.02, 0.27, 0.02], [x, top + 0.135, 19.3], wood), slab([0.03, 0.02, 0.13], [x, top + 0.01, 19.3], wood))
  parts.push(slab([0.5, 0.02, 0.024], [59.76, top + 0.275, 19.3], wood))
  for (let i = 0; i < 4; i++) {
    const x = 59.62 + i * 0.09, long = 0.13 + 0.02 * (i % 3)
    parts.push(tube([[x, top + 0.265, 19.3], [x, top + 0.265 - long, 19.3]], 0.005, i % 2 ? 0x6b5a3a : wood))
    parts.push({ shape: new T.ConeGeometry(0.009, 0.045, 8).rotateX(Math.PI).translate(x, top + 0.243 - long, 19.3), color: 0x2a2420 })
  }
  roll(57.9, 19.3, 0.1)
  roll(57.93, 19.37, 0.02)
  roll(57.91, 19.335, 0.16, 0.05)
  roll(60.35, 19.2, -0.5)
  return new T.Mesh(join(parts), litByLamp(new T.MeshLambertMaterial({ vertexColors: true }), true))
}

// Behind the sets: bare posts and props flat against both walls, canes that were
// never used, and what fell on the floor while the paper children were made.
export function backstage() {
  const parts: Part[] = [], random = chance(1907), wood = 0x5d4b38
  for (const [z, out] of [[12.165, 1], [15.875, -1]] as const) for (let x = 42.2; x < 63.6; x += 2.1) {
    const at = z + out * 0.03
    parts.push(slab([0.07, 2.9, 0.045], [x, 1.47, at], wood))
    parts.push({ shape: new T.BoxGeometry(0.055, 2.2, 0.03).rotateZ(out * 0.72).translate(x + 1.02, 1.75, z + out * 0.02), color: 0x4c3d2f })
    parts.push(slab([2.05, 0.06, 0.035], [x + 1.03, 2.62, z + out * 0.025], wood))
  }
  for (const [x, z, count, out] of [[60.1, 15.74, 9, -1], [56.1, 12.3, 7, 1], [53.4, 15.74, 11, -1], [50.4, 12.3, 8, 1], [46.4, 15.74, 6, -1]]) for (let i = 0; i < count; i++) {
    const dx = 0.3 * (random() - 0.5), tall = 1.3 + 0.9 * random(), lean = 0.3 * (random() - 0.5)
    parts.push(tube([[x + dx, 0.02, z - out * 0.0 + out * 0.07 * random()], [x + dx + lean, tall, z - out * 0.07]], 0.0065 + 0.004 * random(), random() < 0.5 ? 0x7a6a44 : 0x6a5a3a))
  }
  // Short ends of cane and torn strips, brown and far too small for a piece of the notice.
  for (let i = 0; i < 150; i++) {
    const near = random() < 0.5 ? 12.3 + 0.55 * random() : 15.15 + 0.6 * random(), x = 47 + 16.5 * random() ** 0.8, lean = 6.3 * random()
    const shape = random() < 0.6 ? new T.BoxGeometry(0.05 + 0.13 * random(), 0.005, 0.007) : new T.BoxGeometry(0.03 + 0.05 * random(), 0.002, 0.012 + 0.014 * random())
    parts.push({ shape: shape.rotateY(lean).translate(x, 0.024, near), color: random() < 0.6 ? 0x6e5d3c : 0x6f644c })
  }
  return new T.Mesh(join(parts), litByLamp(new T.MeshLambertMaterial({ vertexColors: true }), true))
}

export function dressCourt() {
  const all = new T.Group(), { west, east, north, south } = turn
  const side = (map: T.Texture, long: number, x: number, z: number, way: number) => {
    // Canvas stiffened with plaster, not boards.
    const sheet = new T.Mesh(new T.PlaneGeometry(long, 3.3).rotateY(way), clad('plaster', map))
    sheet.position.set(x, 1.6, z)
    return sheet
  }
  const painting = new T.Mesh(new T.PlaneGeometry(span.long, wall.high - wall.low).rotateY(Math.PI), clad('boards', bridge()))
  painting.position.set(span.from + span.long / 2, (wall.low + wall.high) / 2, 19.935)
  const tiles = new T.Mesh(new T.PlaneGeometry(17.84, 3.86).rotateX(-Math.PI / 2), clad('quarry',
    trodden(17.84, 3.86, [[2, 3.86], [2.3, 2.2], [3.6, 1.75], [10.3, 1.75], [16.1, 1.7], [16.1, 0]], 411)))
  tiles.position.set(west + 8.92, 0.0255, south - 1.97)
  all.add(
    side(rocks(south - north, 211), south - north, west + 0.05, (north + south) / 2, Math.PI / 2),
    side(rocks(east - west, 347), east - west, (west + east) / 2, north + 0.012, 0),
    painting, tiles, machinery(), desk(),
    linings([{ x: 60.91, z: 19.945, long: 13.84, turn: Math.PI }, { x: 59, z: north + 0.012, long: 10, turn: 0 }, { x: 67.825, z: 18.06, long: 3.88, turn: -Math.PI / 2 }]),
    lanterns([[55.45, 18.3, 0.19, 59], [60, 16.95, 0.17, 91], [64.3, 18.35, 0.21, 131]]),
  )
  return all
}
