import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Greybox } from './greybox'
import { litByLamp } from './lantern'
import { lostThings } from './lost'

// Dummies without a face, standing all through the haunted house. They never
// move, turn or make a sound, and none of them can be used. The one that holds
// a piece is dummy.ts.
export type Stand = {
  x: number; z: number
  // 0 faces south, like the model.
  turn: number
  // How the head hangs to one side, and how much of the arms is left.
  tilt?: number; arms?: 'both' | 'one' | 'none'
  shroud?: boolean
  // Behind something that already stops whoever walks here.
  free?: boolean
}
const { PI } = Math, east = PI / 2, west = -PI / 2
export const crowd: Stand[][] = [
  // The hall. A few at first, then shoulder to shoulder, all turned to the middle.
  [
    { x: 50.42, z: 25.3, turn: east },
    { x: 53.58, z: 24.1, turn: west, tilt: 0.16 },
    { x: 50.42, z: 22.75, turn: east, arms: 'one' },
    { x: 50.42, z: 21.85, turn: east, shroud: true },
    { x: 53.58, z: 22.3, turn: west },
    { x: 53.58, z: 20.55, turn: west, tilt: -0.3, arms: 'none' },
    { x: 50.42, z: 20.35, turn: east, tilt: -0.12 },
    // In the corner that the light reaches last, nose to the wall.
    { x: 50.55, z: 16.65, turn: PI + 0.5 },
    { x: 50.5, z: 17.9, turn: east, shroud: true },
    { x: 52.3, z: 16.5, turn: 0, tilt: 0.34 },
  ],
  // Lost property. Three share the cage with their backs to the wire.
  [
    { x: 57.45, z: 16.55, turn: PI, free: true },
    { x: 58.2, z: 16.55, turn: PI, tilt: 0.2, arms: 'one', free: true },
    { x: 58.95, z: 16.55, turn: PI, free: true },
    { x: 55.1, z: 19.6, turn: PI, tilt: 0.1 },
    { x: 56.1, z: 19.6, turn: PI, shroud: true },
    { x: 54.6, z: 16.55, turn: 0, arms: 'none' },
    { x: 63.3, z: 19.55, turn: PI, tilt: -0.24 },
    { x: 67.4, z: 19.4, turn: PI + 0.75 },
    { x: 62.6, z: 16.55, turn: 0.2, shroud: true },
  ],
  // The staff passage, on both sides and further and further apart.
  [
    { x: 63.2, z: 12.6, turn: 0, tilt: 0.14 },
    { x: 62.4, z: 15.45, turn: PI },
    { x: 61.5, z: 12.6, turn: 0, shroud: true },
    { x: 60.6, z: 12.6, turn: 0, arms: 'one' },
    { x: 59.4, z: 15.45, turn: PI, tilt: -0.28 },
    { x: 57.6, z: 12.6, turn: 0 },
    { x: 56.7, z: 12.6, turn: 0, tilt: 0.3, arms: 'none' },
    { x: 55.2, z: 15.45, turn: PI, shroud: true },
    { x: 52.4, z: 12.6, turn: 0 },
    { x: 48.9, z: 15.45, turn: PI, arms: 'one' },
    // The last one looks back the way everyone comes from. The rest of the way is
    // empty but for redcloth.ts.
    { x: 43.6, z: 12.75, turn: east, tilt: 0.1 },
  ],
]

// One for each room. Hidden wherever nobody could see into it.
export const rooms = crowd.map(() => new T.Group())
export function lookIn({ x, z }: { x: number; z: number }) {
  const inside = x > 49.8 && x < 68.2 && z > 11.8 && z < 27
  rooms[0].visible = inside || Math.hypot(x - 52, z - 26) < 26 && z > 26
  rooms[1].visible = inside
  rooms[2].visible = inside && z < 20.2 || x > 20 && x < 68.2 && z > 11.8 && z < 25
}

// What stops the player, and plain figures until house.glb is here.
export function standIns({ walls, mark, box, ball }: Greybox) {
  for (const { x, z, turn, shroud, free } of crowd.flat()) {
    if (!free) walls.push({ x, z, radius: 0.27 })
    mark('house', () => {
      const color = shroud ? 0x8f8875 : 0x6e6c62
      box(x, 0.85, z, 0.56, 1.7, 0.3, color).rotation.y = turn
      ball(x, 1.95, z, 0.12, 0.18, shroud ? color : 0xb0a78f)
    })
  }
}

type Made = { geometry: T.BufferGeometry }
// The same body as the one behind the wire, cut off at the neck, with its arms
// hanging and another head. One mesh for each kind in each room.
export function dressCrowd(part: (name: string) => Made, skin: T.Material, cloth: T.Material) {
  const body = headless(part('body').geometry)
  const arm = (side: number, whole: boolean) => {
    const pieces = (whole ? ['upper', 'lower', 'fingers'] : ['upper']).map((name, i) => {
      const shape = part(name).geometry.clone()
      if (i === 2) shape.rotateX(-0.3).translate(0, -0.315, 0)
      if (i) shape.rotateX(-0.1).translate(0, -0.3, 0)
      return shape
    })
    const shape = mergeGeometries(pieces)
    if (side < 0) flip(shape)
    return shape.rotateX(0.02).translate(side * 0.39, 1.6, 0.02)
  }
  const kinds = {
    both: mergeGeometries([body, arm(1, true), arm(-1, true)]),
    one: mergeGeometries([body, arm(1, false), arm(-1, true)]),
    none: mergeGeometries([body, arm(1, false), arm(-1, false)]),
  }
  const spot = new T.Object3D()
  spot.rotation.order = 'YXZ'
  const many = (to: T.Group, shape: T.BufferGeometry, material: T.Material, stands: Stand[], put: (stand: Stand) => void) => {
    if (!stands.length) return
    const mesh = new T.InstancedMesh(shape, material, stands.length)
    stands.forEach((stand, i) => {
      spot.position.set(stand.x, 0, stand.z)
      spot.rotation.set(0, stand.turn, 0)
      put(stand)
      spot.updateMatrix()
      mesh.setMatrixAt(i, spot.matrix)
    })
    to.add(mesh)
  }
  crowd.forEach((room, i) => {
    const to = rooms[i]
    const bare = room.filter(stand => !stand.shroud)
    for (const arms of ['both', 'one', 'none'] as const)
      many(to, kinds[arms], skin, bare.filter(stand => (stand.arms ?? 'both') === arms), () => {})
    many(to, part('blank').geometry, skin, bare, ({ tilt = 0 }) => {
      spot.position.y = 1.78
      spot.rotation.x = 0.1
      spot.rotation.z = tilt
    })
    const covered = room.filter(stand => stand.shroud)
    many(to, part('shroud').geometry, cloth, covered, () => {})
    many(to, body, skin, covered, () => {})
  })
  rooms[1].add(new T.Mesh(lostThings(), litByLamp(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), true)))
  return new T.Group().add(...rooms)
}

// Everything above the collar but the neck.
function headless(shape: T.BufferGeometry) {
  const cut = shape.clone(), at = cut.getAttribute('position'), index = cut.index!, kept: number[] = []
  for (let i = 0; i < index.count; i += 3) {
    const corners = [0, 1, 2].map(k => index.getX(i + k))
    const neck = corners.every(k => Math.hypot(at.getX(k), at.getZ(k) - 0.035) < 0.07)
    if (neck || corners.some(k => at.getY(k) < 1.79)) kept.push(...corners)
  }
  cut.setIndex(kept)
  return cut
}

// A right arm made into a left one, its outside still outside.
function flip(shape: T.BufferGeometry) {
  shape.scale(-1, 1, 1)
  const index = shape.index!
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i)
    index.setX(i, index.getX(i + 1))
    index.setX(i + 1, a)
  }
}
