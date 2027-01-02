import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Wall } from './greybox'
import { litByLamp } from './lantern'
import { deck } from './coaster'
import { octopusYard } from './reeds'

// What was left behind. All of it is old and rusty, and all of it stands far
// too neatly. Nothing here moves, says anything or can be picked up.
type P = [number, number, number]
// Without a colour it keeps the ones it has.
export type Part = { shape: T.BufferGeometry; color?: number }

const at = (p: P) => new T.Vector3(...p)
export function tube(points: P[], radius: number, color: number): Part {
  const curve = points.length > 2 ? new T.CatmullRomCurve3(points.map(at)) : new T.LineCurve3(at(points[0]), at(points[1]))
  return { shape: new T.TubeGeometry(curve, points.length > 2 ? points.length * 4 : 1, radius, 6), color }
}
export function slab(size: P, place: P, color: number, tilt = 0): Part {
  return { shape: new T.BoxGeometry(...size).rotateX(tilt).translate(...place), color }
}
export function join(parts: Part[]) {
  return mergeGeometries(parts.map(({ shape, color }) => {
    const { r, g, b } = new T.Color(color), count = shape.getAttribute('position').count
    if (color !== undefined) shape.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: count }, () => [r, g, b]).flat(), 3))
    return shape.index ? shape.toNonIndexed() : shape
  }))
}

const chrome = 0x77756c, rubber = 0x232322

// A tricycle facing +z. Its frame and mudguard take the colour of the place.
export function tricycle() {
  const parts: Part[] = [], paint = 0xffffff
  const wheel = (x: number, z: number, r: number) => {
    parts.push({ shape: new T.TorusGeometry(r - 0.015, 0.017, 6, 18).rotateY(Math.PI / 2).translate(x, r, z), color: rubber })
    parts.push({ shape: new T.CylinderGeometry(0.02, 0.02, 0.045, 8).rotateZ(Math.PI / 2).translate(x, r, z), color: chrome })
    for (let i = 0; i < 3; i++) parts.push({ shape: new T.CylinderGeometry(0.004, 0.004, 2 * r - 0.04, 4).rotateX(i * Math.PI / 3).translate(x, r, z), color: chrome })
  }
  wheel(0, 0.3, 0.15)
  for (const x of [-0.19, 0.19]) wheel(x, -0.22, 0.1)
  const metal = [
    tube([[-0.19, 0.1, -0.22], [0.19, 0.1, -0.22]], 0.011, paint),
    tube([[0, 0.1, -0.22], [0, 0.2, -0.1], [0, 0.25, 0.08], [0, 0.4, 0.22]], 0.017, paint),
    tube([[0, 0.24, -0.08], [0, 0.34, -0.1]], 0.012, paint),
    ...[-0.032, 0.032].map(x => tube([[x, 0.15, 0.3], [x, 0.31, 0.27]], 0.009, paint)),
    { shape: new T.CylinderGeometry(0.17, 0.17, 0.045, 12, 1, true, -0.9, 1.8).rotateZ(Math.PI / 2).rotateX(-1.45).translate(0, 0.15, 0.3), color: paint },
  ]
  parts.push(tube([[0, 0.31, 0.27], [0, 0.52, 0.2]], 0.011, chrome))
  parts.push(tube([[-0.19, 0.53, 0.12], [-0.1, 0.54, 0.2], [0.1, 0.54, 0.2], [0.19, 0.53, 0.12]], 0.01, chrome))
  for (const x of [-1, 1]) parts.push(tube([[x * 0.17, 0.532, 0.14], [x * 0.215, 0.525, 0.085]], 0.016, rubber))
  // Pedals level, one before and one behind.
  parts.push(tube([[-0.06, 0.15, 0.3], [0.06, 0.15, 0.3]], 0.007, chrome))
  for (const x of [-1, 1]) parts.push(slab([0.07, 0.018, 0.045], [x * 0.09, 0.15, 0.3 + x * 0.06], rubber))
  parts.push({ shape: new T.SphereGeometry(0.1, 12, 6).scale(1, 0.28, 1.15).translate(0, 0.35, -0.1), color: 0x3a2c26 })
  return [join(metal), join(parts)]
}

// A stiff school satchel standing up, its flap towards +z.
export function satchel() {
  const dark = 0x2b1d18, paint = 0xffffff
  const flap = new T.CylinderGeometry(0.095, 0.095, 0.235, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 0.55, 1).translate(0, 0.24, 0)
  return [
    join([slab([0.23, 0.24, 0.17], [0, 0.125, 0], paint), { shape: flap, color: paint }, slab([0.237, 0.2, 0.012], [0, 0.165, 0.092], paint)]),
    join([
      slab([0.24, 0.012, 0.18], [0, 0.006, 0], dark),
      ...[-0.07, 0.07].map(x => tube([[x, 0.26, -0.08], [x, 0.22, -0.125], [x, 0.1, -0.13], [x, 0.03, -0.09]], 0.012, dark)),
      tube([[-0.035, 0.285, -0.03], [0, 0.325, -0.03], [0.035, 0.285, -0.03]], 0.007, dark),
      slab([0.045, 0.04, 0.012], [0, 0.07, 0.1], chrome),
    ]),
  ]
}

type Place = { x: number; z: number; y?: number; turn: number; color?: number }
// Five tricycles along the edge of the octopus's yard, all heading for it. The
// sixth lies under the cloth of tarp.ts.
const tricycles = Array.from({ length: 5 }, (_, i): Place => {
  const angle = Math.PI + 0.02 + i * 0.13
  return { x: octopusYard.x + 9.7 * Math.sin(angle), z: octopusYard.z + 9.7 * Math.cos(angle), turn: angle + Math.PI, color: [0x8c3a2f, 0x48697a, 0xa88a35][i % 3] }
})
// Seven places for satchels against the wall of the platform, a hand apart. The
// middle one is gone: it hangs on the back of standee.ts.
const satchels = [0, 1, 2, 4, 5, 6].map((i): Place => ({ x: 23.5 + i * 0.37, y: deck, z: -62.25, turn: Math.PI, color: 0x4a3a30 }))

export function buildLeftovers(group: T.Group, walls: Wall[]) {
  const material = litByLamp(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), true)
  const spot = new T.Object3D()
  function put(shape: T.BufferGeometry, places: Place[], coloured = false) {
    const mesh = new T.InstancedMesh(shape, material, places.length)
    places.forEach(({ x, y = 0, z, turn, color }, i) => {
      spot.position.set(x, y, z)
      spot.rotation.y = turn
      spot.updateMatrix()
      mesh.setMatrixAt(i, spot.matrix)
      if (coloured) mesh.setColorAt(i, new T.Color(color))
    })
    group.add(mesh)
  }
  const [frame, wheels] = tricycle()
  put(frame, tricycles, true)
  put(wheels, tricycles)
  for (const { x, z } of tricycles) walls.push({ x, z, radius: 0.32 })
  const [leather, straps] = satchel()
  put(leather, satchels, true)
  put(straps, satchels)
  walls.push({ x: 23.5 + 3 * 0.37, z: -62.25, width: 2.5, depth: 0.3 })
}
