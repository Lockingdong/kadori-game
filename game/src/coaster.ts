import * as T from 'three'
import { litByLamp } from './lantern'
import { quakeAt } from './quake'
import { createGreybox, iron, type Greybox } from './greybox'

// One shuttle line, west to east: high approach, station, an arch that is
// broken at its crest, a full loop, then a spike that stops in mid-air.
// A path point is the top of a tie, which is also where the player walks.
export const deck = 5.5, climbStart = 34, climbEnd = 56.4, climbZ = -69
const crest = 57.4, crestHeight = 15.1, farEdge = 4
const half = 0.8, gauge = 1.05, railRadius = 0.24
const loopRadius = 12, loopBase = 2.8, loopShift = 4, loopRun = 26.6
// The loop is turned towards the park, so it opens up when seen from the break.
const turn = 25 * Math.PI / 180
const { smoothstep } = T.MathUtils

export function climbHeight(x: number) {
  return deck + (crestHeight - deck) * smoothstep(Math.min(x, climbEnd), climbStart, crest)
}

// Covers the whole walkable width. Nothing at ground level can be reached
// here, because the fence closes off the strip below the climb.
export function onClimb(x: number, z: number) {
  return x > climbStart && x <= climbEnd && Math.abs(z - climbZ) <= half
}

type Line = T.Vector3[]
const across = new T.Vector3(0, 0, 1)

// Follow a heading that changes along the ground, with the height given by
// distance travelled.
function follow(from: T.Vector3, length: number, heading: (s: number) => number,
  height: (s: number) => number) {
  const step = 0.1, at = from.clone(), line: Line = []
  for (let i = 0; i <= Math.round(length / step); i++) {
    const s = i * step
    if (i % 5 === 0) line.push(new T.Vector3(at.x, height(s), at.z))
    at.x += Math.cos(heading(s)) * step
    at.z += Math.sin(heading(s)) * step
  }
  return line
}

function layLines() {
  const west = new T.CatmullRomCurve3([
    [-58, 24], [-50, 24], [-40, 21], [-22, 11.5], [-6, 6.4], [8, 5.5], [24, 5.5],
  ].map(([x, y]) => new T.Vector3(x, y, climbZ)), false, 'centripetal').getSpacedPoints(110)

  const climb: Line = []
  for (let i = 0; i <= 46; i++) {
    const x = climbStart + i * (climbEnd - climbStart) / 46
    climb.push(new T.Vector3(x, climbHeight(x), climbZ))
  }

  const drop = follow(new T.Vector3(crest, 0, climbZ), loopRun, s => turn * smoothstep(s, farEdge, loopRun),
    s => T.MathUtils.lerp(crestHeight, loopBase, smoothstep(s, 0, loopRun)))
  const foot = drop[drop.length - 1]
  const ahead = new T.Vector3(Math.cos(turn), 0, Math.sin(turn))
  const aside = new T.Vector3(Math.sin(turn), 0, -Math.cos(turn))
  const loop: Line = []
  for (let i = 0; i <= 120; i++) {
    const a = i * Math.PI / 60
    loop.push(foot.clone().addScaledVector(ahead, loopRadius * Math.sin(a))
      .addScaledVector(aside, loopShift * smoothstep(a, 0, 2 * Math.PI))
      .setY(foot.y + loopRadius * (1 - Math.cos(a))))
  }

  // Straighten out, then rise. The profile runs over ground distance.
  const profile = new T.CatmullRomCurve3([
    [0, loopBase], [14, 3.2], [24, 5.5], [32, 11], [39, 20], [44.5, 31], [48, 42],
  ].map(([s, y]) => new T.Vector3(s, y, 0)), false, 'centripetal').getSpacedPoints(130)
  const ground = follow(loop[loop.length - 1], 48.5, s => turn * (1 - smoothstep(s, 2, 22)), () => 0)
  const spike = profile.map(({ x: s, y }) => {
    const i = Math.min(Math.floor(s / 0.5), ground.length - 2)
    return ground[i].clone().lerp(ground[i + 1], s / 0.5 - i).setY(y)
  })
  return { west, climb, drop: drop.slice(farEdge * 2), loop, spike, foot, ahead, aside }
}
const lines = layLines()

// Where an old rope is made fast across the gap, on the side away from the park:
// round the broken rail this side of it and round the one beyond. rag.ts strings
// it. Both follow the bends that buildCoaster gives those two rails.
export const ropeEnds = {
  near: lines.climb[lines.climb.length - 1].clone().add(new T.Vector3(0.68, 0.09, -gauge - 0.1)),
  far: lines.drop[0].clone().add(new T.Vector3(-0.72, 0.23, -gauge - 0.09)),
}

// Keeps planting off the track bed and out of the drop below the break.
export function nearTrack(x: number, z: number, margin: number) {
  if (x > 44 && x < 70 && z > -80 && z < -56) return true
  return [lines.drop, lines.loop, lines.spike].some(line =>
    line.some(p => p.y < 12 && Math.hypot(p.x - x, p.z - z) < margin))
}

// Tangent, up and side at each point. Up swings inwards through the loop.
function frames(line: Line) {
  return line.map((at, i) => {
    const ahead = line[Math.min(i + 1, line.length - 1)].clone().sub(line[Math.max(i - 1, 0)]).normalize()
    const side = across.clone().addScaledVector(ahead, -across.dot(ahead)).normalize()
    return { at, ahead, side, up: side.clone().cross(ahead) }
  })
}
type Frame = ReturnType<typeof frames>[number]

// Perforated plate. The holes are real, so the drop shows through them.
function grating() {
  const face = document.createElement('canvas')
  face.width = face.height = 64
  const ctx = face.getContext('2d')!
  ctx.fillStyle = '#75716c'
  ctx.fillRect(0, 0, 64, 64)
  ctx.globalCompositeOperation = 'destination-out'
  for (const [x, y] of [[32, 32], [0, 0], [64, 0], [0, 64], [64, 64]]) {
    ctx.beginPath()
    ctx.arc(x, y, 15, 0, Math.PI * 2)
    ctx.fill()
  }
  const map = new T.CanvasTexture(face)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
  const material = litByLamp(new T.MeshLambertMaterial({ map, alphaTest: 0.5, side: T.DoubleSide }))

  // The sheet follows the arch. Its last row is ripped and sags.
  const run = climbEnd - climbStart, columns = 60, rows = 16
  const sheet = new T.PlaneGeometry(run, half * 2, columns, rows).rotateX(-Math.PI / 2)
  const at = sheet.attributes.position, uv = sheet.attributes.uv
  const rip = [0.3, 0.06, 0.2, 0.02, 0.1, 0.34, 0.12, 0, 0.16, 0.04, 0.26, 0.08, 0.22, 0.03, 0.14, 0.32, 0.1]
  for (let i = 0; i < at.count; i++) {
    const torn = i % (columns + 1) === columns ? rip[Math.floor(i / (columns + 1))] : 0
    const x = climbStart + run / 2 + at.getX(i), z = climbZ + at.getZ(i)
    at.setXYZ(i, x + torn, climbHeight(x) - torn * 0.5, z)
    uv.setXY(i, (x + torn) * 1.12 / 0.1, z / 0.1)
  }
  sheet.computeVertexNormals()
  return new T.Mesh(sheet, material)
}

// The climb is built apart from the rest, because it shakes once (quake.ts).
export type Span = {
  // Hinged where it leaves the platform.
  frame: T.Group
  // What is walked on. It tips about `axis`, the trestles below it do not.
  plate: T.Group
  axis: T.Vector3
  // Loose on the ties.
  rails: T.Group
  // How far the rail on the park side is out of place, from 0 to 1.
  bend: (share: number) => void
}

export function buildCoaster({ group, walls, box, mark }: Greybox): Span {
  const legs = createGreybox(), span = createGreybox(), rails = new T.Group()
  const red = 0xa8452f, yellow = 0xdba02e, frame = 0x3f6080
  const paint = new Map<number, T.Material>()
  function tube(points: Line, radius: number, color: number, torn: 'start' | 'end' | '' = '', to: T.Object3D = group) {
    const curve = new T.CatmullRomCurve3(points, false, 'centripetal')
    const ring = 12, count = (points.length - 1) * (torn ? 2 : 1)
    const shape = new T.TubeGeometry(curve, count, radius, ring)
    if (torn) {
      // Pull the last ring back by uneven amounts for a ragged, hollow end.
      const at = shape.attributes.position
      const first = torn === 'end' ? count * (ring + 1) : 0
      const out = curve.getTangentAt(torn === 'end' ? 1 : 0).multiplyScalar(torn === 'end' ? 1 : -1)
      const bite = [0.09, -0.05, 0.03, -0.1, 0.06, 0.12, -0.03, -0.08, 0.05, -0.02, 0.1, -0.06]
      for (let i = 0; i <= ring; i++) {
        const b = bite[i % ring] * radius / 0.24
        at.setXYZ(first + i, at.getX(first + i) + out.x * b, at.getY(first + i) + out.y * b,
          at.getZ(first + i) + out.z * b)
      }
    }
    if (!paint.has(color)) paint.set(color, litByLamp(new T.MeshLambertMaterial({ color, side: T.DoubleSide }), true))
    const mesh = new T.Mesh(shape, paint.get(color))
    to.add(mesh)
    return mesh
  }
  function beam(a: T.Vector3, b: T.Vector3, size: number, color = frame, put = box) {
    const part = put((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, size, size, a.distanceTo(b), color)
    part.lookAt(b)
  }

  const railAt = ({ at, side, up }: Frame, which: number) =>
    at.clone().addScaledVector(side, which * gauge).addScaledVector(up, 0.15)
  const spineAt = ({ at, up }: Frame) => at.clone().addScaledVector(up, -0.6)
  const basis = new T.Matrix4()
  function ties(path: Frame[], every: number, first = 1, put = box) {
    for (let i = first; i < path.length; i += every) {
      const { at, ahead, up, side } = path[i]
      const turnTo = new T.Quaternion().setFromRotationMatrix(basis.makeBasis(ahead, up, side))
      const tie = at.clone().addScaledVector(up, -0.08)
      put(tie.x, tie.y, tie.z, 0.2, 0.12, gauge * 2 + 0.2, iron).quaternion.copy(turnTo)
      const post = at.clone().addScaledVector(up, -0.34)
      put(post.x, post.y, post.z, 0.16, 0.5, 0.2, iron).quaternion.copy(turnTo)
    }
  }

  // Rails, a heavy spine and ties along every section.
  const paths = {
    west: frames(lines.west), climb: frames(lines.climb), drop: frames(lines.drop),
    loop: frames(lines.loop), spike: frames(lines.spike),
  }
  for (const [path, color, every] of [
    [paths.west, red, 2], [paths.loop, yellow, 2], [paths.spike, red, 3],
  ] as const) {
    for (const side of [-1, 1]) tube(path.map(f => railAt(f, side)), railRadius, color)
    tube(path.map(spineAt), 0.3, color === yellow ? yellow : frame)
    ties(path, every)
  }
  ties(paths.climb.slice(0, -2), 3, 1, span.box)
  ties(paths.drop, 3, 2)

  // Both sides of the break. The rail on the park side is ripped off early, so
  // the last steps have nothing between the player and the ground far below.
  // Each broken rail is wrenched a different way.
  const bend = (points: Line, ...moves: [number, number, number][]) => {
    const tip = points[points.length - 1]
    return [...points, ...moves.map(([x, y, z]) => tip.clone().add(new T.Vector3(x, y, z)))]
  }
  const early = paths.climb.filter(f => f.at.x < climbEnd - 2.5)
  tube(bend(paths.climb.map(f => railAt(f, -1)), [0.4, 0, -0.03], [0.75, -0.08, -0.12], [1.02, -0.24, -0.28]),
    railRadius, red, 'end', rails)
  const giving = tube(bend(early.map(f => railAt(f, 1)), [0.35, -0.02, 0.06], [0.68, -0.1, 0.22], [0.96, -0.26, 0.46]),
    railRadius, red, 'end', rails)
  tube(paths.climb.slice(0, -2).map(spineAt), 0.3, frame, 'end', span.group)
  const back = [...paths.drop].reverse()
  tube(bend(back.map(f => railAt(f, -1)), [-0.4, 0.1, -0.03], [-0.8, 0.08, -0.1], [-1.1, -0.04, -0.24]),
    railRadius, red, 'end')
  tube(bend(back.slice(2).map(f => railAt(f, 1)), [-0.4, 0.16, 0.03], [-0.76, 0.36, 0.09], [-1.04, 0.62, 0.18]),
    railRadius, red, 'end')
  tube(back.slice(1).map(spineAt), 0.3, frame, 'end')

  // The climb: plate on the ties, rails sunk into the deck beside the train.
  span.group.add(grating())
  for (const side of [-1, 1]) box(33, deck + 0.02, climbZ + side * gauge, 2.2, 0.05, 0.22, red)
  // Collision stays smooth: two straight sides and a stop just short of the edge.
  const middle = (climbStart + climbEnd) / 2, run = climbEnd - climbStart
  for (const side of [-1, 1])
    walls.push({ x: middle, z: climbZ + side * (half + 0.15), width: run, depth: 0.3 })
  walls.push({ x: climbEnd + 0.05, z: climbZ, width: 0.3, depth: half * 2 + 0.6 })
  // One low rail at the very end, where the piece is caught.
  const end = climbHeight(climbEnd)
  mark('station', () => {
    box(climbEnd + 0.05, end + 0.95, climbZ, 0.06, 0.06, half * 2, iron)
    for (const side of [-1, 1]) box(climbEnd + 0.05, end + 0.47, climbZ + side * half, 0.06, 0.95, 0.06, iron)
  })
  // The missing span lies on the ground below and gives the drop its scale.
  tube([[57.2, -66.8], [59, -66.4], [61, -65.4]].map(([x, z]) => new T.Vector3(x, 0.24, z)), railRadius, red, 'end')
  tube([[58.6, -65.4], [60.4, -64.4], [62, -62.8]].map(([x, z]) => new T.Vector3(x, 0.24, z)), railRadius, red, 'end')

  // Trestles: two raking legs with ties and crossed braces, wider when taller.
  const level = 3.4
  type Bent = { foot: T.Vector3; side: T.Vector3; top: number }
  function leg({ foot, side, top }: Bent, which: number, y: number) {
    return foot.clone().addScaledVector(side, which * (0.95 + 0.11 * (top - y))).setY(y)
  }
  function trestle(path: Frame[], wanted: number[], put = box) {
    const bents: Bent[] = wanted.map(x => {
      const f = path.reduce((a, b) => Math.abs(b.at.x - x) < Math.abs(a.at.x - x) ? b : a)
      // Vertical clearance under the spine grows with the slope of the track.
      return { foot: f.at.clone().setY(0), side: f.side.clone().setY(0).normalize(),
        top: f.at.y - 0.62 / Math.max(f.up.y, 0.45) }
    })
    for (const [i, bent] of bents.entries()) {
      const stops = [0]
      for (let y = level; y < bent.top - 1.2; y += level) stops.push(y)
      stops.push(bent.top)
      for (const which of [-1, 1]) beam(leg(bent, which, -0.1), leg(bent, which, bent.top), 0.34, frame, put)
      for (let k = 1; k < stops.length; k++) {
        beam(leg(bent, -1, stops[k]), leg(bent, 1, stops[k]), k === stops.length - 1 ? 0.34 : 0.2, frame, put)
        beam(leg(bent, -1, stops[k - 1]), leg(bent, 1, stops[k]), 0.14, frame, put)
        beam(leg(bent, 1, stops[k - 1]), leg(bent, -1, stops[k]), 0.14, frame, put)
      }
      const next = bents[i + 1]
      if (!next) continue
      const shared = Math.min(bent.top, next.top)
      for (let y = level; y < shared; y += level) for (const which of [-1, 1]) {
        beam(leg(bent, which, y), leg(next, which, y), 0.18, frame, put)
        beam(leg(bent, which, y - level), leg(next, which, y), 0.12, frame, put)
      }
    }
  }
  trestle(paths.west, [-57, -52, -47, -42, -37, -32, -27, -22, -17])
  trestle(paths.climb, [38, 43, 48, 53], legs.box)
  trestle(paths.drop, [63, 67, 71])
  trestle(paths.drop, [78])
  trestle(paths.spike, [93, 99, 104.5, 109.5, 114, 118, 121.5, 124.5, 127.5, 130])
  // Inside the fence, portals straddle the route: one leg behind the north
  // fence, the other on the ramp parapet. Neither adds a collision.
  for (const x of [-2, 4, 10, 16, 21]) {
    const { y } = lines.west.reduce((a, b) => Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a)
    for (const post of [-74.4, -67]) box(x, y / 2, post, 0.3, y, 0.3, frame)
    box(x, y - 1, -70.7, 0.28, 0.3, 7.6, frame)
  }

  // Lattice towers hold the loop at both sides, clear of the passing track.
  const { foot, ahead, aside } = lines
  for (const end of [-1, 1]) {
    const shift = loopShift * (end < 0 ? 0.85 : 0.15)
    const at = (out: number, across: number, y: number) => foot.clone()
      .addScaledVector(ahead, end * out).addScaledVector(aside, shift + across).setY(y)
    const inner = loopRadius + 1.5, outer = inner + 3.4, top = 23.8
    for (const w of [-1.5, 1.5]) {
      beam(at(inner, w, -0.1), at(inner, w, top), 0.36)
      beam(at(outer + 1.5, w, -0.1), at(inner + 0.6, w, top), 0.36)
    }
    const rake = (y: number) => outer + 1.5 + (inner + 0.6 - outer - 1.5) * y / top
    for (let y = level; y <= top; y += level) {
      for (const w of [-1.5, 1.5]) {
        beam(at(inner, w, y), at(rake(y), w, y), 0.2)
        beam(at(inner, w, y), at(rake(y - level), w, y - level), 0.14)
      }
      for (const out of [inner, rake(y)]) beam(at(out, -1.5, y), at(out, 1.5, y), 0.2)
      beam(at(inner, -1.5, y - level), at(inner, 1.5, y), 0.14)
      beam(at(inner, 1.5, y - level), at(inner, -1.5, y), 0.14)
    }
    // Arms reach from the tower to the outside of the ring.
    for (const y of [10.2, 13.6, 17, 20.4, 23.8]) {
      const rise = y - loopBase - loopRadius
      const reach = Math.sqrt((loopRadius + 0.7) ** 2 - rise ** 2)
      for (const w of [-1.5, 1.5]) beam(at(inner, w, y), at(reach, w * 0.25, y), 0.22)
    }
  }

  // The rail that gives: pushed off its ties just ahead of whoever comes down.
  const { geometry } = giving, bent = geometry.clone(), at = bent.attributes.position
  for (let i = 0; i < at.count; i++) {
    const push = Math.exp(-(((at.getX(i) - 41.6) / 1.5) ** 2))
    at.setY(i, at.getY(i) - 0.35 * push)
    at.setZ(i, at.getZ(i) + 0.7 * push)
  }
  bent.computeVertexNormals()
  geometry.morphAttributes = { position: [at], normal: [bent.attributes.normal] }
  giving.updateMorphTargets()

  const hinge = new T.Group(), plate = new T.Group(), { group: climb } = span.finish(), { group: below } = legs.finish()
  hinge.position.set(climbStart, deck, climbZ)
  climb.position.copy(hinge.position).negate()
  below.position.copy(climb.position)
  climb.add(rails)
  plate.add(climb)
  hinge.add(plate, below)
  group.add(hinge)
  // Along the plate, from the platform to where it gives way.
  const axis = new T.Vector3(quakeAt, climbHeight(quakeAt), climbZ).sub(hinge.position).normalize()
  return { frame: hinge, plate, axis, rails, bend: share => { giving.morphTargetInfluences![0] = share } }
}
