import * as T from 'three'
import { iron, ivory, stone, type Greybox } from './greybox'
import { litByLamp } from './lantern'
import { bank, gallery, mural } from './murals'

// Across the street from the gate, after photographs of the road below the old
// park: the name on a yellow wall, white stairs up its left side, a high bank
// of black concrete over it, and pictures of the rides along the rest. Nothing
// here can be entered. All of it stands before the fence of route.ts.
const face = 36.95, east = -1.4, nameEnd = -4, middle = -23, west = -36
// How high the ground lies behind each stretch.
const high = 7.6, low = 4.1
const white = 0xd3ccba, bare = 0x8b8678

// What garden.ts grows here: along both edges, hanging over them, and in the
// cracks at the foot.
type Growth = { x: number; y: number; z: number; wide: number; high: number; kind: 'bush' | 'tree' | 'tuft' }
export const growth: Growth[] = []
let seed = 733
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
const between = (a: number, b: number) => a + (b - a) * random()
for (let x = middle - 0.6; x > west; x -= between(0.75, 1.15)) {
  growth.push({ x, y: low - between(0, 0.35), z: between(37.5, 37.9), wide: between(0.9, 1.4), high: between(0.7, 1.2), kind: 'bush' })
  growth.push({ x, y: low, z: between(38.8, 39.8), wide: between(1.3, 1.9), high: between(1.6, 2.6), kind: 'bush' })
}
for (let x = east - 0.4; x > middle; x -= between(0.9, 1.5)) {
  growth.push({ x, y: high - between(0, 0.3), z: between(38.1, 38.6), wide: between(0.9, 1.5), high: between(0.7, 1.4), kind: 'bush' })
}
// Creepers over the edge: tufts turned upside down. Long ones only between two
// pictures, so the names stay clear.
const pictures = (middle - west) / 5
for (let x = middle - 0.1; x > west; x -= between(0.12, 0.3)) {
  const off = Math.abs((middle - x) / pictures - Math.round((middle - x) / pictures)) * pictures
  growth.push({ x, y: low + 0.16, z: between(36.78, 36.86), wide: between(0.6, 1), high: -(off < 0.32 ? between(1, 2.6) : between(0.35, 0.75)), kind: 'tuft' })
}
for (let x = nameEnd; x > middle; x -= between(0.15, 0.6))
  growth.push({ x, y: high + 0.1, z: between(37.5, 37.6), wide: between(0.7, 1.2), high: -between(0.6, 2.8), kind: 'tuft' })
const palms = [[-9.5, high, 40.2, 1.3], [-17.5, high, 41.2, 1.15], [-26.5, low, 40.6, 1.45], [-33.5, low, 40.2, 1.25]]
for (let x = east - 1; x > west; x -= between(2.2, 3.4)) if (palms.every(([at]) => Math.abs(at - x) > 1.5))
  growth.push({ x, y: (x > middle ? high : low) - 0.3, z: between(40, 41.6), wide: between(1, 1.4), high: between(0.9, 1.3), kind: 'tree' })
for (let x = -7.6; x > west; x -= between(0.3, 1.1))
  growth.push({ x, y: 0, z: between(36.35, 36.85), wide: between(0.5, 1), high: between(0.4, 1), kind: 'tuft' })

function walls({ box, solid, panel, surface }: Greybox) {
  const span = (from: number, to: number) => [(from + to) / 2, from - to] as const
  surface('concrete', () => {
    const [nx, nw] = span(nameEnd, middle), [gx, gw] = span(middle, west), [bx, bw] = span(east, middle)
    solid(nx, 37.2, nw, 0.5, 5.4, 0x8a7a55)
    box(nx, 5.45, 37.25, nw + 0.1, 0.18, 0.7, stone)
    solid(gx, 37.35, gw, 0.8, low, bare)
    box(gx, low + 0.05, 37.3, gw, 0.16, 0.95, stone)
    solid(bx, 38.35, bw, 1.3, high, 0x6f6a5c)
    box(bx, high + 0.04, 38.3, bw + 0.1, 0.16, 1.45, stone)
    solid((east + nameEnd) / 2, 37.4, east - nameEnd, 0.9, high, 0x6f6a5c)
    // The gutter at the foot.
    box((west - 7.2) / 2, 0.02, 36.68, -west - 7.2, 0.1, 0.5, 0x6d685d)
    // Old fence posts along both edges.
    for (let x = west + 0.4; x < middle; x += 2) box(x, low + 0.6, 37.62, 0.16, 1, 0.16, bare)
    for (let x = middle + 0.4; x < east; x += 2.1) box(x, high + 0.55, 38, 0.16, 1, 0.16, bare)
  })
  for (const up of [0.55, 0.95]) {
    box((middle + west) / 2, low + up, 37.62, middle - west, 0.05, 0.05, iron)
    box((middle + east) / 2, high + up - 0.05, 38, east - middle, 0.05, 0.05, iron)
  }
  // Earth behind the edges.
  box((middle + west) / 2, low - 0.2, 40.3, middle - west, 0.3, 5.2, 0x39402c)
  box((middle + east) / 2, high - 0.2, 41, east - middle, 0.3, 4.2, 0x39402c)
  panel((nameEnd + middle) / 2, 2.7, face - 0.02, nameEnd - middle, 5.4, Math.PI, 768, mural)
  panel((middle + west) / 2, 2.12, face - 0.02, middle - west, 3.6, Math.PI, 640, gallery)
  panel((nameEnd + middle) / 2, 6.35, 37.68, nameEnd - middle, 2.5, Math.PI, 256, bank)
}

// Shut off at the foot. They climb beside the name, then turn into the hill.
function stairs({ box, walls: blocked, surface }: Greybox) {
  const foot = -7, z = 36.15, deep = 1.4, rise = 0.2, steps = 17, run = (east - foot) / steps
  const top = steps * rise, slope = Math.atan(rise / run), long = Math.hypot(top, east - foot)
  blocked.push({ x: (foot + 0.6) / 2 - 0.05, z, width: 0.7 - foot, depth: deep + 0.3 })
  surface('concrete', () => {
    for (let i = 0; i < steps; i++) box(foot + (i + 0.5) * run, (i + 1) * rise / 2 - 0.02, z, run, (i + 1) * rise + 0.04, deep, i % 2 ? bare : 0x847f72)
    box(east + 1, top / 2, 36.85, 2, top, 2.9, bare)
    const more = 21, step = 5.2 / more
    for (let i = 0; i < more; i++) box(east + 1, (top + (i + 1) * rise) / 2, 38.3 + (i + 0.5) * step, 2, top + (i + 1) * rise, step, bare)
  })
  surface('plaster', () => {
    const edge = z - deep / 2 - 0.05
    // Two sloping bands and the posts between them.
    for (const [up, thick] of [[-0.02, 0.36], [0.68, 0.26]])
      box((foot + east) / 2, top / 2 + up + 0.08, edge, long, thick, 0.16, white).rotation.z = slope
    for (let i = 0; i <= 3; i++) box(foot + i * (east - foot) / 3, i * top / 3 + 0.52, edge, 0.26, 1.24, 0.26, white)
    for (const [up, thick] of [[0.05, 0.36], [0.76, 0.26]]) {
      box(east + 1, top + up, 35.35, 2, thick, 0.16, white)
      box(east + 2, top + up, 36.85, 0.16, thick, 3, white)
    }
    for (const px of [east + 0.02, east + 2]) box(px, top + 0.45, 35.35, 0.26, 1.24, 0.26, white)
  })
  box((foot + east) / 2, top / 2 + 0.42, z - deep / 2 - 0.05, long, 0.05, 0.05, iron).rotation.z = slope
  // A gate of bars, with a chain round it.
  for (let i = 0; i <= 9; i++) box(foot - 0.2, 0.85, z - deep / 2 + i * deep / 9, 0.035, 1.6, 0.035, iron)
  for (const y of [0.25, 1.5]) box(foot - 0.2, y, z, 0.05, 0.06, deep + 0.1, iron)
  box(foot - 0.24, 0.95, z, 0.04, 0.05, deep, 0x6b4a34).rotation.x = 0.12
}

// Royal palms, planted when the park opened. They outgrew everything else.
function palm() {
  const place: number[] = [], colour: number[] = [], tone = new T.Color()
  let now = 59
  const dice = () => (now = now * 16807 % 2147483647) / 2147483647
  const put = (color: number, light: number, ...points: T.Vector3[]) => {
    tone.set(color).multiplyScalar(light)
    for (const p of points) { place.push(p.x, p.y, p.z); colour.push(tone.r, tone.g, tone.b) }
  }
  const at = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
  // Pale and ringed, thicker halfway up, then the smooth green sheath.
  const rings = [[0, 0.3], [0.5, 0.22], [2.4, 0.2], [4, 0.24], [5.6, 0.19], [6.6, 0.15], [6.65, 0.17], [7.6, 0.1]], sides = 9
  rings.slice(1).forEach(([y1, r1], i) => {
    const [y0, r0] = rings[i], parts = y1 > 6.6 ? 1 : Math.ceil((y1 - y0) / 0.3)
    for (let k = 0; k < parts; k++) for (let s = 0; s < sides; s++) {
      const mix = (t: number) => [y0 + (y1 - y0) * t, r0 + (r1 - r0) * t], [ya, ra] = mix(k / parts), [yb, rb] = mix((k + 1) / parts)
      const p = (y: number, r: number, n: number) => at(r * Math.cos(n / sides * 6.2832), y, r * Math.sin(n / sides * 6.2832))
      const a = p(ya, ra, s), b = p(ya, ra, s + 1), c = p(yb, rb, s + 1), d = p(yb, rb, s)
      put(y1 > 6.6 ? 0x5d7040 : 0x8e8a7c, k % 2 ? 0.92 : 1.05, a, d, c, a, c, b)
    }
  })
  for (let i = 0; i < 17; i++) {
    const dead = i > 14, turn = i * 2.4, up = dead ? -0.2 : 0.35 + 1.5 * (1 - i / 15), reach = between(2.3, 2.9) * (dead ? 0.7 : 1)
    const way = at(Math.cos(turn), 0, Math.sin(turn)), side = at(-way.z, 0, way.x)
    const rib = (t: number) => at(way.x * reach * t * (1 - 0.22 * t), 7.5 + up * t - (dead ? 2.6 : 2.1) * t * t, way.z * reach * t * (1 - 0.22 * t))
    const parts = 20
    for (let k = 1; k <= parts; k++) for (const s of [-1, 1]) {
      const t = k / parts, a = rib(t - 0.045), b = rib(t), wide = 0.62 * Math.sin(Math.PI * (0.12 + 0.82 * t)) * (0.8 + 0.4 * dice())
      const tip = b.clone().addScaledVector(side, s * wide).addScaledVector(way, 0.2).add(at(0, -0.32 * wide - 0.12 * dice(), 0))
      put(dead ? 0x6f5a38 : 0x4d6a3a, 0.7 + 0.5 * dice(), a, b, tip)
    }
  }
  const shape = new T.BufferGeometry()
  shape.setAttribute('position', new T.Float32BufferAttribute(place, 3))
  shape.setAttribute('color', new T.Float32BufferAttribute(colour, 3))
  shape.computeVertexNormals()
  return shape
}

export function buildStreet(layout: Greybox) {
  walls(layout)
  stairs(layout)
  const mesh = new T.InstancedMesh(palm(), litByLamp(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })), palms.length)
  palms.forEach(([x, y, z, size], i) => {
    const spot = new T.Object3D()
    spot.position.set(x, y - 0.3, z)
    spot.rotation.set(0.03 * (i - 1), i * 2.1, 0.03)
    spot.scale.setScalar(size)
    spot.updateMatrix()
    mesh.setMatrixAt(i, spot.matrix)
  })
  layout.group.add(mesh)
  // The road runs right up to the walls.
  layout.mark('ground', () => layout.box(-18.7, -0.042, 31.45, 34.6, 0.08, 10.9, 0x555458))
  layout.paved('road', -18.7, 31.45, 34.6, 10.9)
  for (let x = -34; x < -2; x += 4) layout.box(x, 0.002, 30.8, 2.4, 0.008, 0.11, ivory)
}
