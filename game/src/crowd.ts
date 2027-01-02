import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Greybox } from './greybox'

// Everyone who stands in the haunted house: children of pasted paper and, at the
// turn, two grown-ups on rails. They never move, turn or make a sound, and none
// of them can be used. The judge, who holds a piece, is judge.ts.
// From the front they get worse the further in: painted, then never painted,
// then only half pasted over, and last of all nothing but cane.
export type Kind = 'boy' | 'girl' | 'blank' | 'half' | 'bones'
export type Stand = {
  x: number; z: number
  // 0 faces south, like the model.
  turn: number
  kind: Kind
  // How the head hangs to one side, and what the years made of the colours.
  tilt?: number; tint?: number
  // Behind something that already stops whoever walks here.
  free?: boolean
}
const { PI } = Math, east = PI / 2, west = -PI / 2
export const crowd: Stand[][] = [
  // The hall, all facing the door. Nobody sees that they are hollow before
  // walking past and looking back: from the turn to the court, where the shutter
  // comes down, the whole west row shows its back.
  [
    { x: 50.7, z: 24.9, turn: 0, kind: 'boy', tilt: 0.07 },
    { x: 50.7, z: 23.7, turn: 0, kind: 'girl', tilt: -0.13, tint: 0xe2d8c2 },
    { x: 50.7, z: 22.5, turn: 0, kind: 'boy', tint: 0xb9b6a6 },
    { x: 50.7, z: 21.3, turn: 0, kind: 'girl', tilt: 0.24, tint: 0xc9c1ac },
    { x: 53.3, z: 24.3, turn: 0, kind: 'boy', tilt: -0.05, tint: 0xc9c3ae },
    { x: 53.3, z: 21.9, turn: 0, kind: 'boy', tilt: 0.16, tint: 0xf0e2c4 },
  ],
  // The court. Three wait inside the wire with their open backs to it, and one
  // beside the desk looks at whoever comes round the turn.
  [
    { x: 57.45, z: 16.55, turn: PI, kind: 'boy', tint: 0xcfc7b0, free: true },
    { x: 58.2, z: 16.55, turn: PI, kind: 'girl', tilt: 0.14, tint: 0xd8cdb4, free: true },
    { x: 58.95, z: 16.55, turn: PI, kind: 'boy', tilt: -0.08, tint: 0xb9b6a6, free: true },
    { x: 56.7, z: 19.45, turn: west, kind: 'girl', tilt: 0.1 },
  ],
  // The staff passage, behind the sets, further and further apart.
  [
    { x: 62.7, z: 12.65, turn: east - 0.2, kind: 'blank' },
    { x: 61.2, z: 15.4, turn: east + 0.25, kind: 'blank', tilt: 0.16, tint: 0xe6dcc8 },
    { x: 59.3, z: 12.65, turn: east - 0.1, kind: 'blank', tilt: -0.22, tint: 0xd2c8b0 },
    { x: 57.1, z: 15.4, turn: east + 0.15, kind: 'half' },
    { x: 54.7, z: 12.65, turn: east, kind: 'half', tilt: 0.3, tint: 0xd8cdb4 },
    { x: 51.9, z: 15.4, turn: east + 0.1, kind: 'bones', tilt: -0.1 },
    { x: 48.7, z: 12.65, turn: east - 0.3, kind: 'bones', tilt: 0.35 },
    // The last one is whole again and looks back the way everyone comes from. The
    // rest of the way is empty but for redcloth.ts.
    { x: 43.6, z: 12.75, turn: east, kind: 'boy', tilt: 0.1, tint: 0xe6dcc8 },
  ],
]
// Against the wall at the end of the hall. Their rails are in court.ts.
export const wardens = [
  { name: 'ox', x: 51.02, z: 16.64, turn: 0.1, radius: 0.42 },
  { name: 'horse', x: 52.98, z: 16.64, turn: -0.1, radius: 0.42 },
] as const

// One for each room. Hidden wherever nobody could see into it.
export const rooms = crowd.map(() => new T.Group())
// They come in a file of their own, and are seen all the way from the door.
export const atTurn = new T.Group()
export function lookIn({ x, z }: { x: number; z: number }) {
  const inside = x > 49.8 && x < 68.2 && z > 11.8 && z < 27
  atTurn.visible = rooms[0].visible = inside || Math.hypot(x - 52, z - 26) < 26 && z > 26
  // The corner of the hall hides the court from anyone near the door.
  rooms[1].visible = inside && (z < 24.3 || x > 54.3)
  rooms[2].visible = inside && z < 20.2 || x > 20 && x < 68.2 && z > 11.8 && z < 25
}

// What stops the player, and plain figures until the models are here.
export function standIns({ walls, mark, box, ball }: Greybox) {
  for (const { x, z, turn, free } of crowd.flat()) {
    if (!free) walls.push({ x, z, radius: 0.27 })
    mark('paperfolk', () => {
      box(x, 0.5, z, 0.42, 0.96, 0.3, 0xb0a78f).rotation.y = turn
      ball(x, 1.11, z, 0.13, 0.14, 0xb0a78f)
    })
  }
  for (const { x, z, turn, radius } of wardens) {
    walls.push({ x, z, radius })
    mark('warders', () => {
      box(x, 0.8, z, 0.56, 1.5, 0.34, 0x4b4a44).rotation.y = turn
      ball(x, 1.72, z, 0.14, 0.18, 0x6c6253)
    })
  }
}

// The paper goes round the front and just past both sides, so that the turn to
// the court, 30 to 50 degrees off straight behind, still looks into it. The same
// as SHELL in paperfolk.py.
export const shell = 95 * PI / 180
// Where the head hangs from, NECK_AT over there.
const neck = 0.92

// The pieces of paperfolk.glb that make up each kind, below and above the neck,
// and the one whose picture they wear.
const made: Record<Kind, { body: string[]; head: string[]; paint: string }> = {
  boy: { body: ['frame', 'robe', 'jacket'], head: ['cage', 'face', 'knot'], paint: 'frame' },
  girl: { body: ['frame', 'robe', 'jacket'], head: ['cage', 'face', 'buns'], paint: 'buns' },
  blank: { body: ['frame', 'robe', 'jacket'], head: ['cage', 'face'], paint: 'cage' },
  half: { body: ['frame', 'robe'], head: ['cage'], paint: 'cage' },
  bones: { body: ['frame'], head: ['cage'], paint: 'cage' },
}

type Made = { geometry: T.BufferGeometry }
const spot = new T.Object3D()
spot.rotation.order = 'YXZ'

// The same few over and over, each faded in its own way and with its own way of
// holding its head. Two meshes for each kind in each room.
export function dressPaper<M extends Made>(part: (name: string) => M, painted: (from: M) => T.Material) {
  const paints = new Map<string, T.Material>(), shapes = new Map<string, T.BufferGeometry>()
  const once = <V>(all: Map<string, V>, name: string, make: () => V) => all.get(name) ?? (all.set(name, make()), all.get(name)!)
  crowd.forEach((room, i) => {
    for (const [kind, { paint, ...pieces }] of Object.entries(made)) {
      const stands = room.filter(stand => stand.kind === kind)
      if (!stands.length) continue
      for (const at of ['body', 'head'] as const) {
        const shape = once(shapes, pieces[at].join(), () => mergeGeometries(pieces[at].map(name => part(name).geometry)))
        const mesh = new T.InstancedMesh(shape, once(paints, paint, () => painted(part(paint))), stands.length)
        stands.forEach(({ x, z, turn, tilt = 0, tint = 0xffffff }, k) => {
          spot.position.set(x, at === 'head' ? neck : 0, z)
          spot.rotation.set(at === 'head' ? 0.04 : 0, turn, at === 'head' ? tilt : 0)
          spot.updateMatrix()
          mesh.setMatrixAt(k, spot.matrix)
          mesh.setColorAt(k, new T.Color(tint))
        })
        mesh.name = kind
        rooms[i].add(mesh)
      }
    }
  })
  return new T.Group().add(...rooms)
}

export function dressWardens(part: (name: string) => Made, paint: T.Material) {
  for (const { name, x, z, turn } of wardens) {
    const one = new T.Mesh(part(name).geometry, paint)
    one.position.set(x, 0, z)
    one.rotation.y = turn
    atTurn.add(one)
  }
  return atTurn
}
