import * as T from 'three'
import { ivory, red, type Greybox } from './greybox'
import { hill, track } from './hill'
import { litByLamp } from './lantern'

// The raceway on the slope, only ever seen from the top of the climb. The
// asphalt, its kerbs and lines are drawn here, where the lie of the land is
// known. What stands on it comes from raceway.py.
const course = new T.CatmullRomCurve3([
  [-21, 2.5], [-13.6, -9.9], [3.7, -13.6], [18.6, -7.4], [21.1, 3.7], [13.6, 12.4],
  [12.4, -2.5], [3.7, -6.2], [-7.4, -2.5], [2.5, 1.2], [3.7, 8.7], [-7.4, 9.9],
  [-3.7, 5], [-12.4, 1.2], [-14.9, 9.9],
].map(([x, z]) => new T.Vector3(track.x + x, 0, track.z + z)), true)
const long = course.getLength(), half = 1.9
const middle = course.getSpacedPoints(Math.round(long)).slice(0, -1)

// Metres from the middle of the road.
export function fromRoad(x: number, z: number) {
  let near = Infinity
  for (const p of middle) near = Math.min(near, (p.x - x) ** 2 + (p.z - z) ** 2)
  return Math.sqrt(near)
}

// `along` in metres round the course, `aside` to its left.
type Spot = { x: number; z: number; ahead: T.Vector3; aside: T.Vector3 }
function frame(along: number, aside = 0): Spot {
  const share = ((along / long) % 1 + 1) % 1, p = course.getPointAt(share), ahead = course.getTangentAt(share)
  const left = new T.Vector3(ahead.z, 0, -ahead.x)
  return { x: p.x + aside * left.x, z: p.z + aside * left.z, ahead, aside: left }
}
const spotAt = (along: number, aside: number, up: number) => {
  const { x, z } = frame(along, aside)
  return new T.Vector3(x, hill(x, z) + up, z)
}
// How sharply it turns, more than 0 to the left.
function bend(along: number) {
  const a = frame(along - 1.5).ahead, b = frame(along + 1.5).ahead
  return (a.z * b.x - a.x * b.z) / 3
}

// Two columns behind the line on the straight. All of them wait in their
// places, noses forward, but for one.
const line = 86.6, empty = 3
export const grid = Array.from({ length: 7 }, (_, i) => ({ along: line - 2 - i * 1.75, aside: i % 2 ? -0.92 : 0.92, i }))
const karts = grid.filter(({ i }) => i !== empty)
const start = frame(line - 6)
export const startAt = { x: start.x, z: start.z }
const coats = [0x9c4f42, 0xb39a5c, 0x54787f, 0xb7ad93, 0x54787f, 0x9c4f42, 0xb39a5c]
const shelterAt = { x: 65, z: -140, turn: 0.12 }

function dice(seed: number) {
  let now = seed
  return () => (now = now * 16807 % 2147483647) / 2147483647
}
const random = dice(5119)
// Where grass has come up through the road, for the hillside.
export const cracks: { x: number; z: number }[] = []

export function buildRaceway({ group, mark, box }: Greybox) {
  const place: number[] = [], colour: number[] = [], index: number[] = [], tone = new T.Color()
  const corner = (p: T.Vector3, c: T.Color) => {
    place.push(p.x, p.y, p.z)
    colour.push(c.r, c.g, c.b)
    return place.length / 3 - 1
  }
  const quad = (a: T.Vector3, b: T.Vector3, c: T.Vector3, d: T.Vector3, tint: T.Color) => {
    const first = corner(a, tint)
    for (const p of [b, c, d]) corner(p, tint)
    index.push(first, first + 1, first + 2, first, first + 2, first + 3)
  }
  // Along the road from s to t, across it from a to b.
  const patch = (s: number, t: number, a: number, b: number, up: number, tint: T.Color) =>
    quad(spotAt(s, a, up), spotAt(s, b, up), spotAt(t, b, up), spotAt(t, a, up), tint)

  // Broad and small stains, and soil washed in from both sides.
  const wave = (x: number, z: number) => 0.5 * Math.sin(x * 0.9 + 1.7 * Math.sin(z * 0.53)) + 0.5 * Math.sin(z * 1.3 + 1.4 * Math.sin(x * 0.71))
  const asphalt = new T.Color(0x676a6c), soil = new T.Color(0x4a4634), patched = new T.Color(0x45494c)
  const steps = Math.round(long * 1.6), rows = [-2.05, -1.75, -1.3, -0.6, 0, 0.6, 1.3, 1.75, 2.05]
  for (let i = 0; i <= steps; i++) {
    const s = i / steps * long
    for (const a of rows) {
      const p = spotAt(s, a, 0.14 - 0.05 * Math.max(0, Math.abs(a) - 1.7) * 5), stain = wave(p.x, p.z), fine = wave(p.x * 2.7, p.z * 2.7)
      tone.copy(asphalt).multiplyScalar(0.92 + 0.1 * stain + 0.08 * fine)
      // Mended once, in long pieces.
      if (Math.sin(s * 0.23) > 0.72 && a > -1) tone.lerp(patched, 0.7)
      tone.lerp(soil, T.MathUtils.smoothstep(Math.abs(a) + 0.5 * stain + 0.25 * fine, 1.25, 2.1))
      corner(p, tone)
    }
    if (i) for (let k = 0; k < rows.length - 1; k++) {
      const a = (i - 1) * rows.length + k, b = a + rows.length
      index.push(a, a + 1, b, b, a + 1, b + 1)
    }
  }

  // Kerbs inside and outside of every bend, one metre red and one white.
  const paints = [new T.Color(red).lerp(new T.Color(0x6b6255), 0.3), new T.Color(ivory).multiplyScalar(0.72)]
  for (let i = 0; i < Math.floor(long); i++) {
    if (Math.abs(bend(i + 0.5)) < 0.085 || random() < 0.05) continue
    for (const side of [-1, 1]) {
      const near = side * (half - 0.02), far = side * (half + 0.4), tint = tone.copy(paints[i % 2]).multiplyScalar(0.8 + 0.3 * random()).clone()
      const up = (s: number, a: number, h: number) => spotAt(i + s, a, h)
      const [a, b, c, d] = [up(0.02, near, 0.17), up(0.02, far, 0.29), up(0.98, far, 0.29), up(0.98, near, 0.17)]
      if (side > 0) quad(a, b, c, d, tint)
      else quad(d, c, b, a, tint)
      // Its back, which is all that shows from behind.
      const [e, f] = [up(0.02, far, -0.1), up(0.98, far, -0.1)]
      if (side > 0) quad(b, e, f, c, tint)
      else quad(c, f, e, b, tint)
    }
  }

  // Cracks across the whole width, jagged, with weeds in them.
  const dark = new T.Color(0x1f211e)
  for (let i = 0; i < 46; i++) {
    const s = random() * long, lean = 2.4 * (random() - 0.5), wide = 0.03 + 0.06 * random()
    let was = s, from = -1.9
    for (let a = -1.5; a < 2; a += 0.45) {
      const next = s + lean * a / 3.8 + 0.5 * (random() - 0.5)
      quad(spotAt(was, from, 0.155), spotAt(next, a, 0.155), spotAt(next + wide, a, 0.155), spotAt(was + wide, from, 0.155), dark)
      if (random() < 0.4) cracks.push(frame(next, a))
      was = next
      from = a
    }
  }

  // What is left of the start: a chequered band, and a bracket for each kart.
  const white = new T.Color(0xb9b29c), black = new T.Color(0x24282a)
  for (let i = 0; i < 3; i++) for (let k = 0; k < 10; k++)
    patch(line + i * 0.36, line + (i + 1) * 0.36, -1.8 + k * 0.36, -1.8 + (k + 1) * 0.36, 0.165, (i + k) % 2 ? white : black)
  for (const { along, aside } of grid) {
    patch(along + 1.32, along + 1.42, aside - 0.72, aside + 0.72, 0.165, white)
    for (const side of [-0.72, 0.64]) patch(along + 0.72, along + 1.32, aside + side, aside + side + 0.08, 0.165, white)
  }

  const shape = new T.BufferGeometry()
  shape.setAttribute('position', new T.Float32BufferAttribute(place, 3))
  shape.setAttribute('color', new T.Float32BufferAttribute(colour, 3))
  shape.setIndex(index)
  shape.computeVertexNormals()
  group.add(new T.Mesh(shape, wet()))
  // Until the model is here.
  mark('raceway', () => {
    for (const { along, aside, i } of karts) {
      const { x, z, ahead } = frame(along, aside)
      box(x, hill(x, z) + 0.4, z, 1.2, 0.45, 2.1, coats[i]).rotation.y = Math.atan2(-ahead.x, -ahead.z)
    }
    box(shelterAt.x, hill(shelterAt.x, shelterAt.z) + 1.5, shelterAt.z, 9, 3, 3.4, 0x6d6a60)
  })
}

// Asphalt after rain: at a slant it holds a little of the sky. The darker the
// night, the more its bends have to stand out by it.
function wet() {
  const material = litByLamp(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), true), lit = material.onBeforeCompile
  material.onBeforeCompile = (shader, renderer) => {
    lit(shader, renderer)
    shader.fragmentShader = shader.fragmentShader.replace('// wet', /* glsl */`
      float lying = smoothstep(0.32, 0.62, texture2D(wear, vPlace.xz * 0.043).g + 0.4 * texture2D(wear, vPlace.xz * 0.21).g);
      float glance = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 3.0);
      float night = pow(1.0 - dusk, 3.0);
      outgoingLight = mix(outgoingLight * (1.0 + 3.0 * night), mistColor * (1.15 + 1.7 * night), (0.25 + 0.6 * lying) * glance);`)
  }
  material.customProgramCacheKey = () => 'raceway'
  return material
}

type Part = (name: string) => T.Mesh<T.BufferGeometry, T.Material>
export function dressRaceway(part: Part, steel: T.Material) {
  const spot = new T.Object3D(), tint = new T.Color(), chance = dice(733)
  function many<P>(name: string, places: P[], put: (place: P) => number) {
    const mesh = new T.InstancedMesh(part(name).geometry, steel, places.length)
    places.forEach((place, i) => {
      spot.rotation.set(0, 0, 0)
      const colour = put(place)
      spot.updateMatrix()
      mesh.setMatrixAt(i, spot.matrix)
      mesh.setColorAt(i, tint.set(colour))
    })
    return mesh
  }
  const park = ({ along, aside, i }: typeof grid[number]) => {
    const { x, z, ahead } = frame(along, aside), nose = 0.8, front = hill(x + nose * ahead.x, z + nose * ahead.z), back = hill(x - nose * ahead.x, z - nose * ahead.z)
    spot.position.set(x, (front + back) / 2 + 0.15, z)
    spot.rotation.set(Math.atan2(front - back, 2 * nose), Math.atan2(-ahead.x, -ahead.z), 0, 'YXZ')
    return coats[i]
  }
  // Old tyres stacked along the outside of the sharpest bends.
  const walls: { x: number; z: number; colour: number }[] = []
  for (let s = 0, n = 0; s < long; s += 0.7) {
    const turning = bend(s)
    if (Math.abs(turning) < 0.13) continue
    const { x, z } = frame(s, -Math.sign(turning) * (half + 1.3))
    if (fromRoad(x, z) < half + 0.9 || walls.some(wall => Math.hypot(wall.x - x, wall.z - z) < 0.66)) continue
    n++
    walls.push({ x: x + 0.12 * (chance() - 0.5), z: z + 0.12 * (chance() - 0.5), colour: n % 4 < 2 ? 0xa39b86 : 0x8c4a3f })
  }
  return [
    many('kart', karts, place => { park(place); return 0xffffff }), many('body', karts, park),
    many('tyres', walls, ({ x, z, colour }) => {
      spot.position.set(x, hill(x, z), z)
      spot.rotation.y = chance() * 6
      return colour
    }),
    many('shelter', [shelterAt], ({ x, z, turn }) => {
      spot.position.set(x, hill(x, z) + 0.1, z)
      spot.rotation.y = turn
      return 0xffffff
    }),
  ]
}
