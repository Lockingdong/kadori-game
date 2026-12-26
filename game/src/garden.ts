import * as T from 'three'
import { litByLamp } from './lantern'
import { deepAt } from './reeds'
import { fences, islands } from './route'
import { growth } from './street'

// Every plant and the ironwork on the low walls, put where route.ts keeps room for them. Each island is a mesh of its own, so what
// is behind the camera costs nothing.
type Name = 'bush' | 'tree' | 'tuft' | 'fence'
type Put = (spot: T.Object3D, tint: T.Color) => void

export function leafy(map: T.Texture, outline: T.Texture, alphaTest = 0.42) {
  const material = litByLamp(new T.MeshLambertMaterial({ map, alphaMap: outline, alphaTest, side: T.DoubleSide, vertexColors: true }))
  const lit = material.onBeforeCompile
  // Both sides of a leaf take the light of the bush they are on.
  material.onBeforeCompile = (shader, renderer) => {
    lit(shader, renderer)
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>',
      T.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'))
  }
  material.customProgramCacheKey = () => 'leaves'
  return material
}

export function plant(shape: (name: Name) => T.BufferGeometry, map: T.Texture, outline: T.Texture, steel: T.Material) {
  const green = leafy(map, outline)
  const all: T.Object3D[] = []
  const add = (name: Name, puts: Put[], label: string = name) => {
    if (!puts.length) return
    const plain = name === 'fence'
    const mesh = new T.InstancedMesh(shape(name), plain ? steel : green, puts.length)
    puts.forEach((put, i) => {
      const spot = new T.Object3D(), tint = new T.Color(1, 1, 1)
      put(spot, tint)
      spot.updateMatrix()
      mesh.setMatrixAt(i, spot.matrix)
      if (!plain) mesh.setColorAt(i, tint)
    })
    mesh.name = label
    all.push(mesh)
  }
  // The same garden every time.
  let seed = 4127
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const between = (a: number, b: number) => a + (b - a) * random()
  const grow = (x: number, z: number, wide: number, high: number, sink = 0): Put => {
    const turn = random() * 6.28, light = between(0.75, 1.1), warm = between(-0.08, 0.1)
    return (spot, tint) => {
      spot.position.set(x, -sink, z)
      spot.rotation.y = turn
      spot.scale.set(wide, high, wide)
      tint.setRGB(light * (1 + warm), light, light * (1 - warm))
    }
  }

  for (const { x, z, r, tall } of islands) {
    const bushes: Put[] = [], trees: Put[] = [], tufts: Put[] = []
    // Low at the edge, rising to the middle, never over what was there before.
    // Where the silvergrass stands over it only the trees would be seen.
    const hidden = deepAt(x, z) > 0
    for (let ring = r - 0.55, row = 0; ring > -0.4 && !hidden; ring -= row++ ? 1.35 : 1) {
      const at = Math.max(0, ring), size = row ? between(1.05, 1.25) : 0.72
      const count = Math.max(1, Math.round(2 * Math.PI * at / (row ? 1.55 : 1.05)))
      const first = random() * 6.28
      for (let i = 0; i < count; i++) {
        const a = first + (i + between(-0.22, 0.22)) * 2 * Math.PI / count
        const wide = size * between(0.88, 1.15)
        bushes.push(grow(x + at * Math.cos(a), z + at * Math.sin(a), wide, Math.min(1.2, (row ? 0.78 + 0.12 * row : 0.6) * between(0.85, 1.15)), 0.06))
      }
    }
    for (let i = 0; i < r * 9 && !hidden; i++) {
      const a = random() * 6.28, at = r + between(-0.35, 0.3)
      tufts.push(grow(x + at * Math.cos(a), z + at * Math.sin(a), between(0.7, 1.2), between(0.55, 1.15)))
    }
    if (tall) for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + between(-0.2, 0.2), at = r * between(0.4, 0.66)
      trees.push(grow(x + at * Math.cos(a), z + at * Math.sin(a), between(0.9, 1.2), between(0.85, 1.08)))
    }
    add('bush', bushes)
    add('tree', trees)
    add('tuft', tufts)
  }

  // On and over the walls across the street. Kept on a slow machine too.
  for (const kind of ['bush', 'tree', 'tuft'] as const)
    add(kind, growth.filter(one => one.kind === kind).map(({ x, y, z, wide, high }) => grow(x, z, wide, high, -y)), 'street')

  for (const { x, z, wide, deep } of fences) {
    const long = wide || deep, count = Math.max(1, Math.round(long / 2)), way = wide ? 0 : 1
    // In stretches, for the same reason.
    for (let from = 0; from < count; from += 14) {
      const at = (i: number) => (i + 0.5) / count * long - long / 2
      const panels = Array.from({ length: Math.min(14, count - from) }, (_, i) => from + i)
      add('fence', panels.map((i): Put => spot => {
        spot.position.set(x + (way ? 0 : at(i)), 0, z + (way ? at(i) : 0))
        spot.rotation.y = way * Math.PI / 2
        spot.scale.x = long / count / 2
      }))
      add('tuft', panels.flatMap(i => [0, 1, 2].filter(() => random() < 0.75).map(() => {
        const along = at(i) + between(-1, 1), off = (random() < 0.5 ? -1 : 1) * between(0.16, 0.45)
        return grow(x + (way ? off : along), z + (way ? along : off), between(0.7, 1.3), between(0.6, 1.3))
      })))
    }
  }
  return all
}
