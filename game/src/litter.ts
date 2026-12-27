import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { chance } from './aged'
import type { Wall } from './greybox'
import { litByLamp } from './lantern'
import { spill, trails } from './reeds'
import { paintLost } from './ticket'

// Old tickets out of a broken box, strewn from the booth down the first way into
// the grass, as far as the fork. Most are the half that was torn off at the
// gate, which leaves them nearly square: from a few steps off they look like
// the yellow paper that is burned and scattered for the dead. Close up they are
// only tickets. Nothing here can be picked up, and nothing on it can be read as
// a clue: no date, no name.
type Cut = 'whole' | 'left' | 'right'
type Lost = { x: number; y: number; z: number; turn: number; tilt: number; back: boolean; cut: Cut }

const long = 0.22, wide = long * 600 / 1360
const early = 76, strewn = 290, heaped = 80
// How the box lies, its open end towards whoever comes from the booth.
const facing = 0.5

export function lostTickets(): Lost[] {
  const random = chance(4711), all: Lost[] = []
  const put = (x: number, y: number, z: number, tilt: number) => {
    const kind = random()
    all.push({ x, y, z, tilt: (random() - 0.5) * tilt, turn: random() * 6.28, back: random() < 0.33, cut: kind < 0.1 ? 'whole' : kind < 0.55 ? 'left' : 'right' })
  }
  const either = () => random() + random() - 1
  // Before the booth, seen from where the game begins.
  for (let i = 0; i < early; i++) {
    const x = -15.1 + 2.3 * either(), z = 14.7 - 3.5 * Math.sqrt(random())
    put(x, Math.abs(x + 15) < 2 ? 0.024 : -0.004, z, 0.08)
  }
  const way = new T.CatmullRomCurve3(trails[0].map(([x, z]) => new T.Vector3(x, 0, z))), length = way.getLength()
  let to = 0
  for (let metres = 0, least = Infinity; metres < length; metres += 0.25) {
    const { x, z } = way.getPointAt(metres / length), away = Math.hypot(x - spill.x, z - spill.z)
    if (away < least) [least, to] = [away, metres / length]
  }
  // Closer and closer together towards the box, over the whole way and in among
  // the feet of the grass.
  for (let i = 0; i < strewn; i++) {
    const { x, z } = way.getPointAt(2 / length + (to - 2 / length) * (i / strewn) ** 0.78)
    put(x + (random() < 0.5 ? 0.9 * either() : 2.3 * (random() - 0.5)), 0.018 + 0.03 * random(), z + either(), 0.25)
  }
  for (let i = 0; i < heaped; i++) {
    const r = 0.62 * random() ** 0.7, a = random() * 6.28
    put(spill.x + 0.55 * Math.sin(facing) + r * Math.cos(a), 0.02 + 0.13 * (1 - r / 0.62) * random(), spill.z + 0.55 * Math.cos(facing) + r * Math.sin(a), 0.5)
  }
  return all
}

// Curled up a little at both ends. `lift` raises one end in the wind.
function curl(shape: T.BufferGeometry, lift = 0) {
  const at = shape.getAttribute('position'), half = shape.boundingBox!.max.x
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i) / half, z = at.getZ(i) / wide * 2
    at.setY(i, 0.13 * half * x * x + 0.003 * z + lift * Math.max(0, x + 0.35 * z) ** 2)
  }
  at.needsUpdate = true
  shape.computeVertexNormals()
}
// Printed above and bare below. The two sides share one picture, one over the
// other. Where it was torn the edge is nearly straight, but never quite.
function leaf(cut: Cut) {
  const [from, to] = cut === 'whole' ? [0, 1] : cut === 'left' ? [0, 0.5] : [0.5, 1]
  const across = cut === 'whole' ? 6 : 4, down = cut === 'whole' ? 2 : 9, random = chance(cut === 'left' ? 88 : 1717)
  const side = (under: boolean) => {
    const shape = new T.PlaneGeometry(long * (to - from), wide, across, down).rotateX(-Math.PI / 2)
    const at = shape.getAttribute('position'), uv = shape.getAttribute('uv')
    for (let i = 0; i < at.count; i++) {
      const u = from + uv.getX(i) * (to - from), torn = cut !== 'whole' && Math.abs(u - 0.5) < 0.001
      const off = torn && !under ? 0.028 * (random() - 0.5) : 0
      at.setX(i, at.getX(i) + off * long)
      uv.setXY(i, u + off, uv.getY(i) / 2 + (under ? 0 : 0.5))
    }
    return shape
  }
  const top = side(false), bottom = side(true), order = bottom.index!
  bottom.setAttribute('position', top.getAttribute('position').clone())
  for (let i = 0; i < order.count; i += 3) {
    const a = order.getX(i)
    order.setX(i, order.getX(i + 1))
    order.setX(i + 1, a)
  }
  const shape = mergeGeometries([top, bottom])
  shape.computeBoundingBox()
  return shape
}

// The box they were dropped into at the gate, on its side. Its lid, with the
// slot, has come off and lies in front of it.
function brokenBox() {
  const parts: T.BufferGeometry[] = []
  const board = (w: number, h: number, d: number, x: number, y: number, z: number, turn = 0, lean = 0) =>
    parts.push(new T.BoxGeometry(w, h, d).rotateX(lean).rotateY(turn).translate(x, y, z))
  board(0.46, 0.018, 0.5, 0, 0.009, 0)
  board(0.46, 0.018, 0.5, 0, 0.371, 0)
  board(0.018, 0.344, 0.5, 0.221, 0.19, 0)
  // One side has split, and only its lower half is left.
  board(0.018, 0.15, 0.5, -0.221, 0.093, 0)
  board(0.424, 0.344, 0.018, 0, 0.19, -0.241)
  for (const x of [-0.2, 0.2]) board(0.035, 0.344, 0.035, x, 0.19, 0.2)
  // Four pieces round a slot.
  const lid = new T.Vector3(0.36, 0.05, 0.5), turn = 0.7
  for (const [w, d, x, z] of [[0.46, 0.16, 0, -0.1], [0.46, 0.16, 0, 0.1], [0.11, 0.04, -0.175, 0], [0.11, 0.04, 0.175, 0]])
    parts.push(new T.BoxGeometry(w, 0.018, d).translate(x, 0, z).rotateX(0.16).rotateY(turn).translate(lid.x, lid.y, lid.z))
  return mergeGeometries(parts)
}

export function buildLitter(group: T.Group, walls: Wall[]) {
  const spot = new T.Object3D(), all = lostTickets()
  const map = new T.CanvasTexture(paintLost())
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  // Toned down, or the lamp burns them out at one's feet.
  const paper = litByLamp(new T.MeshLambertMaterial({ map, color: 0xbfb5a0, alphaTest: 0.5 }))
  function lay(shape: T.BufferGeometry, some: Lost[]) {
    const mesh = new T.InstancedMesh(shape, paper, some.length)
    some.forEach(({ x, y, z, turn, tilt, back }, i) => {
      spot.position.set(x, y + (back ? 0.012 : 0), z)
      spot.rotation.set(tilt + (back ? Math.PI : 0), turn, tilt / 2, 'YXZ')
      spot.updateMatrix()
      mesh.setMatrixAt(i, spot.matrix)
    })
    group.add(mesh)
  }
  // A few have one end free. The rest lie wet and flat.
  const free = all.slice(early, early + strewn).filter(({ back, cut }) => !back && cut === 'left').filter((_, i) => i % 12 === 5)
  for (const cut of ['whole', 'left', 'right'] as const) {
    const shape = leaf(cut)
    curl(shape)
    lay(shape, all.filter(one => one.cut === cut && !free.includes(one)))
  }
  const loose = leaf('left')
  curl(loose, 0.012)
  lay(loose, free)

  const box = new T.Mesh(brokenBox(), litByLamp(new T.MeshLambertMaterial({ color: 0x5a4a34, side: T.DoubleSide }), true))
  box.position.set(spill.x, 0, spill.z)
  box.rotation.y = facing
  group.add(box)
  walls.push({ x: spill.x, z: spill.z, radius: 0.3 })

  let time = 0
  // Returns whether the view changed.
  return (seconds: number, { x, z }: T.Vector3) => {
    if (!free.some(one => Math.hypot(one.x - x, one.z - z) < 9)) return false
    time += seconds
    const gust = Math.max(0, Math.sin(time * 0.9) + 0.5 * Math.sin(time * 2.3))
    curl(loose, 0.012 + 0.016 * gust * (1 + 0.25 * Math.sin(time * 17)))
    return true
  }
}
