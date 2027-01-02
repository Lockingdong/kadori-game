import * as T from 'three'
import { chance } from './aged'
import { litByLamp } from './lantern'

// Years of fallen leaves, blown against the wall outside the exit. Four kinds
// share one picture, two by two: every leaf is a small sheet cut to its outline,
// curled as it dried. One draw call for each kind.
const tile = 256
type Ctx = CanvasRenderingContext2D
type Point = [number, number]
// Half the outline from the stem at the bottom to the tip, as shares of the tile.
const halves: Point[][] = [
  // Camphor: a pointed oval.
  [[0, 0.2], [0.1, 0.27], [0.19, 0.4], [0.21, 0.52], [0.17, 0.68], [0.09, 0.82], [0.03, 0.91], [0, 0.97]],
  // Terminalia: broad towards a blunt tip.
  [[0, 0.17], [0.05, 0.24], [0.12, 0.38], [0.22, 0.56], [0.29, 0.72], [0.27, 0.86], [0.15, 0.95], [0.03, 0.965], [0, 0.985]],
  // Sweetgum: three lobes.
  [[0, 0.27], [0.1, 0.24], [0.2, 0.28], [0.32, 0.37], [0.45, 0.5], [0.31, 0.53], [0.17, 0.53], [0.18, 0.66], [0.12, 0.81], [0.05, 0.91], [0, 0.97]],
  // Bamboo and the like: a narrow blade.
  [[0, 0.12], [0.05, 0.22], [0.085, 0.38], [0.085, 0.55], [0.06, 0.74], [0.025, 0.9], [0, 0.985]],
]
// Where the side veins leave the middle one, how far out and how far up they go.
const veins: Point[][] = [
  [[0.17, 0.1], [0.18, 0.13], [0.15, 0.14], [0.1, 0.12]], [[0.11, 0.12], [0.19, 0.15], [0.25, 0.16], [0.24, 0.15], [0.15, 0.11]],
  [[0.4, 0.22], [0.1, 0.16], [0.09, 0.14]], [[0.05, 0.16], [0.06, 0.18], [0.05, 0.16]],
]

function draw(ctx: Ctx, kind: number) {
  const random = chance(4001 + kind * 977), px = (x: number) => (0.5 + x) * tile, py = (y: number) => (1 - y) * tile
  const half = halves[kind]
  // Nibbled a little differently on either side.
  const edge: Point[] = [...half, ...half.slice(1, -1).reverse().map(([x, y]): Point => [-x, y])]
    .map(([x, y]) => [x * (0.93 + 0.14 * random()), y + 0.012 * (random() - 0.5)])
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#a08a6a'
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.moveTo(px(0.03 * (random() - 0.5)), py(0.015))
  ctx.quadraticCurveTo(px(0.03), py(0.12), px(0), py(half[0][1] + 0.04))
  ctx.stroke()
  ctx.save()
  ctx.beginPath()
  edge.forEach(([x, y], i) => {
    const [u, v] = edge[(i + 1) % edge.length]
    // Through the middles, so that only the lobes and the tip stay sharp.
    if (!i) ctx.moveTo(px(x), py(y))
    if (kind === 2 || i + 1 === half.length - 1) ctx.lineTo(px(u), py(v))
    else ctx.quadraticCurveTo(px(x), py(y), px((x + u) / 2), py((y + v) / 2))
  })
  ctx.closePath()
  ctx.clip()
  // Pale: every leaf brings its own colour. Browner towards the edge.
  ctx.fillStyle = '#8d775c'
  ctx.fillRect(0, 0, tile, tile)
  const glow = ctx.createRadialGradient(px(0), py(0.5), tile * 0.03, px(0), py(0.52), tile * 0.4)
  glow.addColorStop(0, 'rgba(238,222,188,.95)')
  glow.addColorStop(0.6, 'rgba(220,196,154,.7)')
  glow.addColorStop(1, 'rgba(120,92,62,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, tile, tile)
  // Blotches of damp, and the fine net between the veins.
  for (let i = 0; i < 34; i++) {
    ctx.fillStyle = random() < 0.65 ? `rgba(64,42,26,${(0.08 + 0.2 * random()).toFixed(2)})` : 'rgba(250,226,170,.14)'
    ctx.beginPath()
    ctx.ellipse(tile * random(), tile * random(), 4 + 20 * random() ** 2, 3 + 14 * random() ** 2, 3 * random(), 0, 7)
    ctx.fill()
  }
  ctx.lineWidth = 1
  ctx.strokeStyle = 'rgba(70,48,30,.22)'
  for (let i = 0; i < 90; i++) {
    const x = tile * random(), y = tile * random()
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + 16 * (random() - 0.5), y + 16 * (random() - 0.5))
    ctx.stroke()
  }
  // Dark beside every vein and light along it, as if it stood out.
  const from = half[0][1], ribs = veins[kind]
  for (const [off, wide, colour] of [[2, 5, 'rgba(58,36,22,.5)'], [0, 3, 'rgba(244,226,186,.9)']] as const) {
    ctx.strokeStyle = colour
    ctx.lineWidth = wide + 1
    ctx.beginPath()
    ctx.moveTo(px(0) + off, py(from))
    ctx.lineTo(px(0) + off, py(0.95))
    ctx.stroke()
    ctx.lineWidth = wide * 0.55
    ribs.forEach(([out, up], i) => {
      const y = kind === 2 && !i ? from + 0.02 : from + 0.06 + (0.9 - from) * i / ribs.length
      for (const side of [-1, 1]) {
        ctx.beginPath()
        ctx.moveTo(px(0) + off, py(y))
        ctx.quadraticCurveTo(px(side * out * 0.55) + off, py(y + up * 0.35), px(side * out) + off, py(y + up))
        ctx.stroke()
      }
    })
  }
  // Scorched along the edge, then eaten through here and there.
  ctx.lineWidth = 8
  ctx.strokeStyle = 'rgba(66,44,28,.3)'
  ctx.beginPath()
  for (const [x, y] of edge) ctx.lineTo(px(x), py(y))
  ctx.closePath()
  ctx.stroke()
  const eaten = [2, 4, 3, 1][kind]
  for (let i = 0; i < eaten; i++) {
    const y = 0.35 + 0.45 * random(), x = (random() < 0.5 ? -1 : 1) * (0.04 + 0.11 * random()), r = tile * (0.012 + 0.02 * random())
    ctx.fillStyle = 'rgba(48,30,20,.7)'
    ctx.beginPath()
    ctx.ellipse(px(x), py(y), r * 1.5, r * 1.3, 0, 0, 7)
    ctx.fill()
    ctx.globalCompositeOperation = 'destination-out'
    ctx.fillStyle = '#000'
    ctx.beginPath()
    ctx.ellipse(px(x), py(y), r, r * 0.8, random() * 3, 0, 7)
    ctx.fill()
    ctx.globalCompositeOperation = 'source-over'
  }
  ctx.restore()
}

function picture() {
  const face = document.createElement('canvas')
  face.width = face.height = 2 * tile
  const ctx = face.getContext('2d')!
  for (let kind = 0; kind < 4; kind++) {
    ctx.save()
    ctx.translate(kind % 2 * tile, (kind >> 1) * tile)
    draw(ctx, kind)
    ctx.restore()
  }
  return face
}

// One long, lying flat with the tip to the north: folded a little along the
// middle, the edges rolled up and the tip lifted.
function sheet(kind: number) {
  const shape = new T.PlaneGeometry(1, 1, 4, 2), at = shape.getAttribute('position'), uv = shape.getAttribute('uv')
  const [roll, lift] = [[1.1, 0.12], [0.8, 0.2], [0.55, 0.1], [1.6, 0.22]][kind]
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), y = at.getY(i)
    at.setZ(i, 0.1 * Math.abs(x) + roll * x * x + lift * (y + 0.2) ** 2 * (1 + 0.8 * x))
    uv.setXY(i, (uv.getX(i) + kind % 2) / 2, (uv.getY(i) + 1 - (kind >> 1)) / 2)
  }
  shape.rotateX(-Math.PI / 2)
  shape.computeVertexNormals()
  return shape
}

// Ochre, rust, brown and a little old green. Never a clear red.
const tones = [0xb5834f, 0x9d6a42, 0xc09c62, 0x8a6a4e, 0x765641, 0x9f8658, 0x6a5140, 0xa87a4a, 0x837f58].map(tone => new T.Color(tone))

export function buildFallen(group: T.Group) {
  const random = chance(41), map = new T.CanvasTexture(picture())
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const dry = litByLamp(new T.MeshLambertMaterial({ map, alphaTest: 0.4, side: T.DoubleSide }))
  const spots: { kind: number; matrix: T.Matrix4; tone: T.Color }[] = []
  const spot = new T.Object3D()
  function lay(x: number, y: number, z: number, lean = 0) {
    const pick = random(), kind = pick < 0.34 ? 0 : pick < 0.6 ? 1 : pick < 0.86 ? 2 : 3
    const size = [0.15, 0.2, 0.17, 0.19][kind] * (0.75 + 0.5 * random())
    // One in three lies on its face.
    const over = random() < 0.33 ? Math.PI : 0
    spot.position.set(x, y + (over ? 0.02 : 0), z)
    spot.rotation.set(over + 0.55 * (random() - 0.5), 6.28 * random(), 0.55 * (random() - 0.5) + lean, 'ZXY')
    spot.scale.set(size * (0.85 + 0.3 * random()), size * (0.5 + random()), size)
    spot.updateMatrix()
    const tone = tones[Math.floor(tones.length * random())].clone().multiplyScalar(0.7 + 0.45 * random())
    spots.push({ kind, matrix: spot.matrix.clone(), tone })
  }
  // Along the top of the wall, heaped in the middle and hanging over the edge.
  const wall = -1.65, middle = 22.15
  for (let i = 0; i < 640; i++) {
    const across = 2 * random() - 1, z = middle + 3.2 * (random() - 0.5)
    const heap = (0.05 + 0.07 * (0.5 + 0.5 * Math.sin(z * 2.6 + 1))) * (1 - across * across)
    lay(wall + 0.37 * across, 0.49 + heap * Math.sqrt(random()), z, Math.abs(across) > 0.86 ? -0.7 * across : 0)
  }
  // And at its foot, thinning out into the street.
  for (let i = 0; i < 420; i++) {
    const out = random() ** 2, heap = 0.1 * (1 - out) ** 4
    lay(wall - 0.32 - 1.05 * out, 0.005 + heap * Math.sqrt(random()), middle + 3.5 * (random() - 0.5), -0.4 * (1 - out) ** 6)
  }
  for (let kind = 0; kind < 4; kind++) {
    const some = spots.filter(one => one.kind === kind), mesh = new T.InstancedMesh(sheet(kind), dry, some.length)
    some.forEach(({ matrix, tone }, i) => {
      mesh.setMatrixAt(i, matrix)
      mesh.setColorAt(i, tone)
    })
    group.add(mesh)
  }
}
