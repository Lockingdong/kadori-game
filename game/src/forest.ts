import * as T from 'three'
import { climbEnd, climbStart, climbZ, nearTrack } from './coaster'
import { leafy } from './garden'
import { blocksTrack, blocksWheel, hill, onTrack, wheelAt } from './hill'

// The woods behind the fence. Close to where someone can stand they are whole
// trees, further off crossed cards with a picture of one, all from forest.py.
type Kind = 'broad' | 'slim' | 'dead'
type Tree = { x: number; y: number; z: number; high: number; wide: number; turn: number; kind: Kind; near: boolean; light: number; warm: number }
const kinds: Kind[] = ['broad', 'slim', 'dead']
// How tall each one was made.
const tall = 10

// Metres from the nearest place that can be reached.
function reach(x: number, z: number) {
  const outside = (x0: number, x1: number, z0: number, z1: number) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1))
  return Math.min(outside(-36, 112, -40, 38), outside(-4, climbEnd, climbZ - 1, climbZ + 1), outside(22, climbStart, -72, -62))
}

// The same woods every time.
export const woods = plant()
function plant() {
  const all: Tree[] = []
  let seed = 157
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const add = (x: number, z: number, high: number, bare = 0.08) => {
    const pick = random(), kind = pick < bare ? 'dead' : pick < 0.6 ? 'broad' : 'slim'
    // Many are sunk to their crowns, for what grows between the stems.
    const sunk = kind === 'dead' ? 0 : Math.max(0, 0.5 * random() - 0.12), whole = high / (1 - sunk)
    all.push({ x, y: hill(x, z) - 0.15 - sunk * whole, z, high: whole, wide: 0.9 + 0.35 * random(), turn: 6.28 * random(), kind, near: reach(x, z) < 15, light: 0.75 + 0.4 * random(), warm: 0.16 * random() - 0.07 })
  }
  function grove(x: number, z: number, width: number, depth: number, count: number, height: number) {
    for (let i = 0; i < count; i++) {
      const high = (0.45 + 0.6 * random()) * height, r = 0.45 * high
      const tx = x + random() * width, tz = z + random() * depth
      if (nearTrack(tx, tz, r + 2)) continue
      if (onTrack(tx, tz, 2) || (tz < -97 && blocksTrack(tx, tz)) || blocksWheel(tx, tz) || Math.hypot(tx - wheelAt.x, tz - wheelAt.z) < 14) continue
      add(tx, tz, high)
    }
  }
  grove(-90, -200, 150, 40, 260, 11)
  grove(56, -178, 130, 36, 420, 7.5)
  grove(58, -146, 60, 6, 40, 3.4)
  grove(-70, -158, 138, 60, 400, 10)
  grove(114, -150, 96, 70, 230, 8)
  grove(-125, -150, 60, 70, 90, 11)
  grove(-20, -88, 66, 9, 50, 5)
  grove(50, -90, 110, 8, 70, 3.6)
  grove(-64, -92, 46, 16, 60, 8)
  grove(46, -66, 70, 10, 60, 4.2)
  grove(44, -50, 96, 5, 60, 2.6)
  grove(-66, -82, 22, 122, 150, 16)
  grove(118, -62, 22, 102, 130, 14)
  grove(-44, 44, 170, 12, 170, 9)
  // Tall trees behind the station leave only the top of the wheel in sight from
  // the path, the platform and the foot of the climb. They stop short of the
  // view from the top, so the wheel comes clear on the way up.
  for (let x = -8; x <= 37; x += 2.2) {
    const z = -84 - 4 * random()
    add(x, z, (x < 18 ? 18.5 : 15) + 1.5 * random() - hill(x, z), 0)
  }
  // Lower ones keep the raceway from being seen before the top.
  for (let x = 39; x <= 55; x += 1.5) for (const row of [-80.5, -84.5]) {
    const z = row - 2 * random(), high = 7 + 1.5 * random() - hill(x, z)
    if (!nearTrack(x, z, 3)) add(x, z, high, 0)
  }
  return all
}

type Part = (name: string) => T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
export function dressForest(part: Part) {
  const looks = (name: string, cut?: number) => leafy(part(name).material.map!, part(name).material.normalMap!, cut)
  // Twigs seen from far off cover only part of a point.
  const whole = looks('broad'), card = looks('far', 0.32), all: T.Object3D[] = []
  const spot = new T.Object3D(), tint = new T.Color()
  function stand(shape: T.BufferGeometry, material: T.Material, trees: Tree[]) {
    const mesh = new T.InstancedMesh(shape, material, trees.length)
    trees.forEach(({ x, y, z, high, wide, turn, light, warm }, i) => {
      const size = high / tall
      spot.position.set(x, y, z)
      spot.rotation.y = turn
      spot.scale.set(size * wide, size, size * wide)
      spot.updateMatrix()
      mesh.setMatrixAt(i, spot.matrix)
      mesh.setColorAt(i, tint.setRGB(light * (1 + warm), light, light * (1 - warm)))
    })
    return mesh
  }
  // In stretches, so that what is behind the camera costs nothing.
  const stretch = (near: boolean) => near ? 36 : 60
  kinds.forEach((kind, k) => {
    const shape = part('far').geometry.clone(), places = shape.attributes.uv
    for (let i = 0; i < places.count; i++) places.setXY(i, places.getX(i) + k % 2 / 2, places.getY(i) - (k >> 1) / 2)
    const beds = new Map<string, Tree[]>()
    for (const tree of woods) if (tree.kind === kind) {
      const key = [tree.near, Math.floor(tree.x / stretch(tree.near)), Math.floor(tree.z / stretch(tree.near))].join()
      beds.set(key, [...beds.get(key) ?? [], tree])
    }
    for (const [key, trees] of beds) {
      if (key.startsWith('true')) {
        // Even these are only a picture until someone comes near.
        const both = new T.LOD(), middle = new T.Vector3()
        for (const { x, y, z } of trees) middle.add(spot.position.set(x, y, z))
        both.position.copy(middle.divideScalar(trees.length))
        both.addLevel(stand(part(kind).geometry, whole, trees), 0)
        both.addLevel(stand(shape, card, trees), 48)
        for (const { object } of both.levels) object.position.copy(both.position).negate()
        all.push(both)
      } else {
        // Every third can be spared on a slow machine.
        const most = trees.filter((_, i) => i % 3), rest = trees.filter((_, i) => !(i % 3))
        if (most.length) all.push(stand(shape, card, most))
        const spare = stand(shape, card, rest)
        spare.name = 'spare'
        all.push(spare)
      }
    }
  })
  return all
}
