import * as T from 'three'
import { lantern, litByLamp } from './lantern'
import { nearTrack } from './coaster'
import { hill, onTrack, wheelAt } from './hill'
import { cracks, fromRoad, startAt } from './raceway'
import { islands } from './route'

// Silvergrass, taller than whoever walks here, all over the park. It leaves
// open what is listed below and the narrow ways that someone has trodden
// through it. Nobody has to stay on them: grass stops nothing, so routes and
// walls do not depend on it.
type Point = [number, number]

// Trodden again and again, a child wide. They wander within the old paths.
export const trails: Point[][] = [
  // From the booth uphill to the foot of the ramp.
  [[-15, 12.4], [-15.4, 5], [-13, -2], [-11.6, -9], [-8.8, -15.5], [-7.8, -22], [-7.2, -29], [-7, -36], [-7.4, -46], [-6.8, -56], [-6.6, -62], [-4.8, -65]],
  // From the fork to the carousel, and on to the teacups.
  [[-9, -16.4], [-3, -18.4], [4, -17.4], [10, -16.4], [14, -12.4], [16.6, -8], [19, -5.6], [26, -4.4], [33, -4.7], [40, -5]],
  // From the carousel back to the exit.
  [[18.6, -5.8], [13.6, 0], [9.8, 5.6], [5, 10], [0, 12.4], [-4, 14.2]],
  // From the office door to the exit.
  [[20, 23.5], [12, 23.2], [7.6, 20.6], [4.6, 16.6], [0.4, 13.4]],
  // Out of the grass and up to the horses.
  [[18.8, -5.6], [20.8, -8.6]],
  // From the teacups past the haunted house, close by the face, and round
  // behind the office to its side door.
  [[40, -5], [46, -5.6], [52, -5.1], [59, -5.2], [67.4, 0.8], [71.4, 11], [72.4, 21], [71.4, 29], [68.4, 32.2], [62, 33.3], [56, 32.9], [52, 33.6], [44, 33.4], [36, 33],
    [29, 32.6], [21, 34.1], [12.4, 33.3], [7.6, 30.6], [6.2, 26], [7.4, 20.8]],
  // In at the door of the house.
  [[52.2, 33.6], [52, 30.4], [52, 27.4]],
  // Down from the platform to where the two rides meet.
  [[28.5, -41], [33, -37], [37, -31], [38.7, -23], [38.4, -12], [39.8, -5.2]],
  // Up to the cups.
  [[51.8, -5.2], [52, -9.8]],
  // To the octopus, and the long way round behind it.
  [[59, -5.2], [67, -6.6], [74, -6.2], [76.6, -1.4], [77.4, 2]],
  [[73.6, -6.4], [80, -10.4], [88, -12.4], [96.6, -11.8], [101.2, -4.6], [101.6, 6], [101, 16.4]],
  [[101, 19], [94, 20.6], [86, 27.4], [78, 29.6], [71.2, 29.2]],
  [[71.8, 13], [79.6, 14.8], [83, 11.4]],
]
const half = 1.05
// Where a box of old tickets has spilled beside the fork, see litter.ts.
export const spill = { x: -9.9, z: -17.5, r: 1.25 }
// Little is left lying there, or it would hide the paper.
const littered = (x: number, z: number) => x > -18 && x < -5.5 && z > -19.5
const spilled = ({ x, z }: { x: number; z: number }) => Math.hypot(x - spill.x, z - spill.z) < spill.r

type Round = { x: number; z: number; r: number }
// No grass at all around the rides, at the foot of the stairs and of the ramp,
// at the fork where the strollers stand, along the wall where the umbrellas
// hang, before the haunted house, and where the chairs stand in a ring.
export const carouselYard: Round = { x: 25, z: -18, r: 10.3 }
export const octopusYard: Round = { x: 88, z: 2, r: 10.6 }
export const ringYard: Round = { x: 101, z: 19, r: 2.7 }
const open: Round[] = [carouselYard, octopusYard, ringYard, { x: 52, z: -19, r: 9.7 }, { x: 28.5, z: -40.4, r: 2.8 }, { x: -6, z: -64.8, r: 2.3 },
  { x: -7, z: -18.8, r: 2.5 }, { x: -3.6, z: -21, r: 2.9 }, { x: -18.4, z: 9.6, r: 2.6 }, { x: 52, z: 28.8, r: 2.7 }]

// Inside the fence, as x and z from and to. The second part is the strip that
// climbs to the platform.
const grounds = [[-35.5, 111.5, -39.5, 37.5], [-11.5, 37.5, -73.5, -30]]
// What is built on. Blades lean, so they keep clear of walls.
const built = [
  // The street, the plaza and the west wing.
  [-60, -0.7, 11.2, 60], [-60, 4.8, 11.2, 30.6], [-60, -17, 6.8, 60],
  // Office, passage and haunted house.
  [19.2, 29.8, 16.2, 25.8], [22.6, 41, 11.1, 16.8], [39.2, 68.8, 11.1, 27.2],
  // Ramp, platform, stairs and the start of the climb.
  [-4.2, 22, -67.7, -62.3], [21.3, 34.7, -72.7, -61.3], [25.4, 31.6, -62, -41.6], [34, 40, -70.5, -67.5],
]

const lines = trails.map(points => {
  const curve = new T.CatmullRomCurve3(points.map(([x, z]) => new T.Vector3(x, 0, z)))
  const at = curve.getSpacedPoints(Math.ceil(curve.getLength() / 0.5)), box = new T.Box3().setFromPoints(at)
  return { at, box }
})
// Further into the grass than this, nobody asks how far.
const enough = 3

// Metres into the grass from the nearest edge of it, below 0 where it is open.
export function deepAt(x: number, z: number) {
  if (!grounds.some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1)) return -1
  let deep = enough
  for (const [x0, x1, z0, z1] of built) deep = Math.min(deep, Math.max(x0 - x, x - x1, z0 - z, z - z1))
  for (const o of open) deep = Math.min(deep, Math.hypot(x - o.x, z - o.z) - o.r)
  for (const { at, box } of lines) {
    if (x < box.min.x - half - deep || x > box.max.x + half + deep || z < box.min.z - half - deep || z > box.max.z + half + deep) continue
    for (let i = 1; i < at.length; i++) {
      const a = at[i - 1], b = at[i], dx = b.x - a.x, dz = b.z - a.z
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)))
      deep = Math.min(deep, Math.hypot(x - a.x - t * dx, z - a.z - t * dz) - half)
    }
  }
  return deep
}
// Bare in the plaza and round the rides, where there is nothing to tread on.
const bare = (x: number, z: number) => x < 4.8 && z > 10.6
  || [carouselYard, octopusYard, open[3]].some(o => Math.hypot(x - o.x, z - o.z) < o.r - 0.5)
// Grass underfoot, standing or trodden down.
export function grassAt(x: number, z: number) {
  return deepAt(x, z) > 0 || !bare(x, z) && lines.some(({ at }) => at.some(p => Math.hypot(p.x - x, p.z - z) < half))
}

// The same field every time.
function dice(seed: number) {
  let now = seed
  return () => (now = now * 16807 % 2147483647) / 2147483647
}

type Blades = { count: number; wide: number; spread: number; lean: number; plumes: number; flat?: boolean }
// One clump, about a metre high, its feet at the origin. Real blades instead of
// pictures of them, so edges stay sharp in the beam and nothing has to be sorted.
export function clump(seed: number, { count, wide, spread, lean, plumes, flat }: Blades) {
  const random = dice(seed), place: number[] = [], normal: number[] = [], colour: number[] = [], index: number[] = []
  const tint = new T.Color()
  function ribbon(at: (t: number) => T.Vector3, across: T.Vector3, width: (t: number) => number, parts: number, shade: (t: number) => T.Color) {
    const from = place.length / 3
    for (let i = 0; i <= parts; i++) {
      const t = i / parts, p = at(t), ahead = at(Math.min(1, t + 0.05)).sub(at(Math.max(0, t - 0.05))).normalize()
      const out = ahead.cross(across).normalize(), w = width(t) / 2, c = shade(t)
      for (const side of i === parts ? [0] : [-1, 1]) {
        place.push(p.x + side * w * across.x, p.y, p.z + side * w * across.z)
        normal.push(out.x, out.y, out.z)
        colour.push(c.r, c.g, c.b)
      }
      if (!i) continue
      const a = from + (i - 1) * 2
      index.push(a, a + 1, a + 2)
      if (i < parts) index.push(a + 1, a + 3, a + 2)
    }
  }
  const dry = new T.Color(0xa89a68), green = new T.Color(0x667244), dark = new T.Color(0x20241a), silver = new T.Color(0xb3a78c)
  for (let i = 0; i < count; i++) {
    const turn = random() * 6.28, foot = spread * Math.sqrt(random()), side = random() * 6.28
    const x = foot * Math.cos(side), z = foot * Math.sin(side), high = 0.62 + 0.45 * random(), bend = lean * (0.35 + random())
    const way = new T.Vector3(Math.cos(turn), 0, Math.sin(turn)), across = new T.Vector3(-way.z, 0, way.x)
    tint.copy(green).lerp(dry, random()).multiplyScalar(0.75 + 0.4 * random())
    ribbon(t => flat
      // Pressed down along +x, a little springy at the end.
      ? new T.Vector3(x + high * t * (0.8 + 0.2 * Math.cos(turn)), 0.02 + 0.05 * foot + 0.09 * Math.sin(t * 2.6) * random(), z + 0.28 * high * t * Math.sin(turn))
      // Upright first, then falling over under its own weight.
      : new T.Vector3(x + way.x * bend * t * t, high * (t - 0.3 * bend * t ** 3), z + way.z * bend * t * t),
    flat ? new T.Vector3(0, 0, 1) : across, t => wide * (1 - 0.75 * t * t), flat ? 2 : 4,
    t => dark.clone().lerp(tint, flat ? 0.55 + 0.35 * t : Math.min(1, 0.12 + 1.15 * t)))
  }
  for (let i = 0; i < plumes; i++) {
    const turn = random() * 6.28, x = spread * 0.5 * Math.cos(turn * 3), z = spread * 0.5 * Math.sin(turn * 3), high = 1.12 + 0.16 * random()
    const way = new T.Vector3(Math.cos(turn), 0, Math.sin(turn)), across = new T.Vector3(-way.z, 0, way.x)
    ribbon(t => new T.Vector3(x + way.x * 0.1 * t * t, high * t, z + way.z * 0.1 * t * t), across, () => 0.008, 2, t => dark.clone().lerp(dry, t))
    // Threads that start close together and all hang to one side, like a wet brush.
    for (let k = 0; k < 15; k++) {
      const up = high * (0.83 + 0.17 * k / 15), long = 0.2 * (1 - 0.3 * k / 15), off = (k % 5 - 2) * 0.3
      const sway = way.clone().addScaledVector(across, off).normalize()
      ribbon(t => new T.Vector3(x + way.x * 0.09 + sway.x * long * (0.55 * t - 0.2 * t * t), up + long * (0.28 * t - 0.95 * t * t), z + way.z * 0.09 + sway.z * long * (0.55 * t - 0.2 * t * t)),
        new T.Vector3(-sway.z, 0, sway.x), t => 0.026 * (1 - 0.7 * t), 3, t => silver.clone().multiplyScalar(0.6 + 0.4 * t))
    }
  }
  const shape = new T.BufferGeometry()
  shape.setAttribute('position', new T.Float32BufferAttribute(place, 3))
  shape.setAttribute('normal', new T.Float32BufferAttribute(normal, 3))
  shape.setAttribute('color', new T.Float32BufferAttribute(colour, 3))
  shape.setIndex(index)
  return shape
}

type Clump = { x: number; y?: number; z: number; turn: number; wide: number; high: number; light: number }
// Thick along every edge, where it is seen from. Behind that a thin stand of
// broad blades is enough.
export function field() {
  const random = dice(90417), edge: Clump[] = [], inner: Clump[] = [], laid: Clump[] = []
  const between = (a: number, b: number) => a + (b - a) * random()
  const inside = (x: number, z: number) => islands.some(o => Math.hypot(x - o.x, z - o.z) < o.r - 0.3)
  for (const [i, [x0, x1, z0, z1]] of grounds.entries()) for (let x = x0; x < x1; x += 0.6) for (let z = z0; z < (i ? grounds[0][2] : z1); z += 0.6) {
    const px = x + between(-0.26, 0.26), pz = z + between(-0.26, 0.26), deep = deepAt(px, pz)
    if (deep < 0) continue
    // Lower beside the way, so the tops of the rides still show over it.
    const put = { x: px, z: pz, turn: random() * 6.28, wide: between(0.85, 1.25), high: between(1.36, 1.6) + 0.4 * Math.min(1, deep / 2.2), light: between(0.75, 1.15) }
    // Down to the teeth in front of the face.
    if (Math.abs(px - 58.9) < 3.1 && pz > 27 && pz < 31.8) put.high *= 0.56
    if (deep < 1.9) edge.push(put)
    else if (random() < 0.27) inner.push({ ...put, high: put.high * (inside(px, pz) ? 0.9 : 1), wide: put.wide * 1.25 })
  }
  for (const { at: line } of lines) for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i]
    if (bare(a.x, a.z)) continue
    const along = Math.atan2(-(b.z - a.z), b.x - a.x)
    for (let k = 0; k < 5; k++) {
      const off = (random() + random() - 1) * 1.15, t = random()
      const x = a.x + t * (b.x - a.x) + off * Math.sin(along), z = a.z + t * (b.z - a.z) + off * Math.cos(along)
      if (bare(x, z)) continue
      const put = { x, z, turn: along + between(-0.35, 0.35) + (random() < 0.2 ? Math.PI : 0), wide: between(0.7, 1.1), high: 1, light: between(0.7, 1.05) }
      if (!k || !littered(x, z)) laid.push(put)
    }
  }
  const kept = (one: Clump) => !spilled(one)
  return { edge: edge.filter(kept), inner: inner.filter(kept), laid: laid.filter(kept) }
}

// Wild on the slope below the climb, right up to the raceway and over its
// cracks. Never so tall that it hides the road from up there.
const lookout = { x: 56, y: 16.6, z: -69 }
export function slope() {
  const random = dice(2203), all: Clump[] = []
  const between = (a: number, b: number) => a + (b - a) * random()
  const put = (x: number, z: number, high: number, wide: number) =>
    all.push({ x, y: hill(x, z) - 0.05, z, turn: random() * 6.28, wide, high, light: between(0.7, 1.2) })
  for (let x = 20; x < 128; x += 1.3) for (let z = -152; z < -79; z += 1.3) {
    const px = x + between(-0.6, 0.6), pz = z + between(-0.6, 0.6), chance = random()
    const patch = Math.sin(px * 0.19 + 2 * Math.sin(pz * 0.11)) + Math.sin(pz * 0.23 + 1.5 * Math.sin(px * 0.09))
    if (chance > 0.72 + 0.32 * patch || Math.hypot(px - wheelAt.x, pz - wheelAt.z) < 11 || nearTrack(px, pz, 1)) continue
    let most = 2.7
    if (onTrack(px, pz, 14)) {
      if (fromRoad(px, pz) < 2.7 || Math.hypot(px - startAt.x, pz - startAt.z) < 8) continue
      const dx = px - lookout.x, dz = pz - lookout.z, away = Math.hypot(dx, dz)
      for (let d = 1; d < 12; d++) {
        const bx = px + dx / away * d, bz = pz + dz / away * d
        if (fromRoad(bx, bz) > 2) continue
        const from = hill(px, pz), to = hill(bx, bz)
        most = Math.min(most, 0.8 * (to + (lookout.y - to) * d / (away + d) - from))
        break
      }
    }
    if (most > 0.25) put(px, pz, Math.min(most, between(1.3, 2.7)), between(1.1, 1.7))
  }
  for (const { x, z } of cracks) if (Math.hypot(x - startAt.x, z - startAt.z) > 7) put(x, z, between(0.25, 0.5), between(0.4, 0.8))
  return all
}

// Bends in the wind, and out of the way of whoever walks through.
export function swaying<M extends T.MeshLambertMaterial | T.MeshBasicMaterial>(time: { value: number }, walker: { value: T.Vector3 }, plain: M) {
  const material = litByLamp(plain), lit = material.onBeforeCompile, key = material.customProgramCacheKey()
  material.onBeforeCompile = (shader, renderer) => {
    lit(shader, renderer)
    Object.assign(shader.uniforms, { reedTime: time, walker })
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'uniform float reedTime;\nuniform vec3 walker;\nvoid main() {')
      .replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 root = instanceMatrix[3].xyz;
          float up = position.y * position.y;
          // Wind in slow gusts, and out of the way of whoever pushes through.
          float gust = sin(reedTime * 0.9 + root.x * 0.21 + root.z * 0.17), shiver = sin(reedTime * 2.7 + root.x * 1.9 + root.z * 2.3);
          vec3 lean = up * vec3(0.07 * gust + 0.025 * shiver, 0.0, 0.05 * gust - 0.02 * shiver);
          vec2 off = root.xz - walker.xz;
          float near = length(off);
          lean.xz += off / max(near, 0.05) * 0.75 * min(1.0, 1.3 * position.y) * smoothstep(1.15, 0.2, near) * step(abs(root.y - walker.y), 4.0);
          mat3 turned = mat3(instanceMatrix);
          transformed += (lean * turned) / dot(turned[0], turned[0]);
        #endif`)
  }
  material.customProgramCacheKey = () => 'reeds ' + key
  return material
}

const side = 9
// Nothing on the ground can be seen from further off than this, and less in
// thicker fog. From the climb the whole field shows, as a few broad blades.
const sight = 42, wide = 115
// From here on a few broad blades look the same.
const hazy = 19
export class Reeds {
  readonly group = new T.Group()
  private time = { value: 0 }
  private walker = { value: new T.Vector3() }
  private sets: { mesh: T.InstancedMesh; full: T.BufferGeometry; few: T.BufferGeometry; faint: T.BufferGeometry; x: number; z: number; far: boolean }[] = []
  private few = false

  constructor(parent: T.Object3D) {
    this.group.name = 'reeds'
    parent.add(this.group)
    const { edge, inner, laid } = field(), blades = () => new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
    const standing = swaying(this.time, this.walker, blades()), lying = litByLamp(blades())
    const shapes = {
      edge: [clump(11, { count: 26, wide: 0.028, spread: 0.34, lean: 0.62, plumes: 0 }), clump(12, { count: 18, wide: 0.034, spread: 0.34, lean: 0.62, plumes: 0 }), clump(19, { count: 8, wide: 0.075, spread: 0.36, lean: 0.62, plumes: 0 })],
      tall: [clump(13, { count: 22, wide: 0.028, spread: 0.3, lean: 0.55, plumes: 2 }), clump(14, { count: 15, wide: 0.034, spread: 0.3, lean: 0.55, plumes: 1 }), clump(20, { count: 7, wide: 0.075, spread: 0.34, lean: 0.55, plumes: 1 })],
      inner: [clump(15, { count: 13, wide: 0.07, spread: 0.6, lean: 0.6, plumes: 1 }), clump(16, { count: 8, wide: 0.11, spread: 0.6, lean: 0.6, plumes: 0 }), clump(21, { count: 5, wide: 0.17, spread: 0.6, lean: 0.6, plumes: 0 })],
      slope: [clump(23, { count: 9, wide: 0.09, spread: 0.5, lean: 0.6, plumes: 0 }), clump(24, { count: 5, wide: 0.14, spread: 0.5, lean: 0.6, plumes: 0 }), clump(24, { count: 11, wide: 0.06, spread: 0.62, lean: 0.7, plumes: 0 })],
      plumed: [clump(25, { count: 8, wide: 0.09, spread: 0.5, lean: 0.6, plumes: 2 }), clump(26, { count: 5, wide: 0.14, spread: 0.5, lean: 0.6, plumes: 0 }), clump(27, { count: 9, wide: 0.06, spread: 0.62, lean: 0.7, plumes: 1 })],
      laid: [clump(17, { count: 15, wide: 0.03, spread: 0.42, lean: 0, plumes: 0, flat: true }), clump(18, { count: 8, wide: 0.05, spread: 0.42, lean: 0, plumes: 0, flat: true }), clump(22, { count: 4, wide: 0.09, spread: 0.42, lean: 0, plumes: 0, flat: true })],
    }
    this.sow(edge.filter((_, i) => i % 4), shapes.edge, standing)
    this.sow(edge.filter((_, i) => !(i % 4)), shapes.tall, standing)
    this.sow(inner, shapes.inner, standing, true)
    this.sow(laid, shapes.laid, lying)
    const far = slope()
    this.sow(far.filter((_, i) => i % 4), shapes.slope, standing, true)
    this.sow(far.filter((_, i) => !(i % 4)), shapes.plumed, standing, true)
  }

  // A mesh for each stretch, so what is behind or lost in the fog costs nothing.
  private sow(all: Clump[], [full, few, faint]: T.BufferGeometry[], material: T.Material, far = false) {
    const beds = new Map<string, Clump[]>()
    for (const one of all) {
      const key = [Math.floor(one.x / side), Math.floor(one.z / side)].join()
      if (!beds.has(key)) beds.set(key, [])
      beds.get(key)!.push(one)
    }
    const spot = new T.Object3D(), tint = new T.Color()
    for (const [key, bed] of beds) {
      const mesh = new T.InstancedMesh(full, material, bed.length)
      bed.forEach(({ x, y = -0.01, z, turn, wide, high, light }, i) => {
        spot.position.set(x, y, z)
        spot.rotation.y = turn
        spot.scale.set(wide, high, wide)
        spot.updateMatrix()
        mesh.setMatrixAt(i, spot.matrix)
        mesh.setColorAt(i, tint.setRGB(light, light * 0.99, light * 0.95))
      })
      const [i, k] = key.split(',').map(Number)
      this.sets.push({ mesh, full, few, faint, x: (i + 0.5) * side, z: (k + 0.5) * side, far })
      this.group.add(mesh)
    }
  }

  // Fewer but broader blades. What they hide stays the same.
  sparse(few: boolean) {
    this.few = few
  }

  // Returns whether the view changed. On a weak device the wind only shows
  // while something else moves anyway.
  step(seconds: number, { x, y, z }: T.Vector3) {
    this.time.value += seconds
    this.walker.value.set(x, y, z)
    const metres = Math.min(sight, side + 1.5 * 2.45 / Math.max(0.01, lantern.mist.value))
    let close = false
    for (const set of this.sets) {
      const away = Math.hypot(set.x - x, set.z - z)
      set.mesh.visible = away < metres || (set.far && y > 4 && away < wide)
      set.mesh.geometry = away > hazy ? set.faint : this.few ? set.few : set.full
      close ||= away < 16
    }
    return close && !this.few
  }
}
