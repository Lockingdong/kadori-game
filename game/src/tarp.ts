import * as T from 'three'
import { chance, fibres } from './aged'
import type { Wall } from './greybox'
import { litByLamp } from './lantern'
import { tricycle } from './leftovers'
import fallen from './tarp.json'

// The sixth tricycle has left the row. It lies tipped over backwards at the edge
// of the yard, beside the way out to the haunted house, and someone has thrown an
// old tarpaulin over it. From the cabin it is a child crouching there with its
// head down: the front wheel is the head and the handlebars are the shoulders.
// It never moves.

// The back wheels stick out on the far side, so whoever walks past sees them last.
export const tarpAt = { x: 81.1, z: 9.3, turn: 0.6 }
// Resting on its back wheels and the back of its saddle.
const tipped = -1.93, axle = { y: 0.1, z: -0.22 }

const tip = (shape: T.BufferGeometry) => shape.translate(0, -axle.y, -axle.z).rotateX(tipped).translate(0, axle.y, 0)

// Dropped once, by assets/models/tarp.mjs, and left the way it fell.
function draped() {
  const { columns, rows, at } = fallen, shape = new T.PlaneGeometry(1, 1, columns, rows)
  shape.setAttribute('position', new T.Float32BufferAttribute(at.map(mm => mm / 1000), 3))
  shape.computeVertexNormals()
  return shape
}

// Blue once, so it does not look like the grass behind it. All its stains are
// grey or brown.
function canvas() {
  const face = document.createElement('canvas'), W = face.width = 768, H = face.height = 640
  const ctx = face.getContext('2d')!, random = chance(207)
  ctx.fillStyle = '#6c7a86'
  ctx.fillRect(0, 0, W, H)
  for (let i = 0; i < 110; i++) {
    const x = W * random(), y = H * random(), r = 20 + 110 * random()
    const spot = ctx.createRadialGradient(x, y, 0, x, y, r), tone = ['48,56,64', '84,80,72', '146,152,154'][Math.floor(3 * random())]
    spot.addColorStop(0, `rgba(${tone},.3)`)
    spot.addColorStop(1, `rgba(${tone},0)`)
    ctx.fillStyle = spot
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  // Creases from the years it lay folded, and the seam between its two widths.
  for (const [x, y, w, h] of [[W * 0.25, 0, 3, H], [W * 0.75, 0, 3, H], [0, H * 0.34, W, 3], [0, H * 0.68, W, 3]]) {
    ctx.fillStyle = 'rgba(168,176,180,.3)'
    ctx.fillRect(x, y, w, h)
  }
  ctx.fillStyle = 'rgba(32,38,44,.5)'
  ctx.fillRect(W * 0.5, 0, 3, H)
  ctx.fillRect(W * 0.5 + 14, 0, 2, H)
  // Hem and eyelets.
  ctx.strokeStyle = 'rgba(34,40,46,.55)'
  ctx.lineWidth = 3
  ctx.strokeRect(20, 20, W - 40, H - 40)
  const eye = (x: number, y: number) => {
    ctx.fillStyle = '#6d6250'
    ctx.beginPath()
    ctx.arc(x, y, 9, 0, 7)
    ctx.fill()
    ctx.fillStyle = '#12120e'
    ctx.beginPath()
    ctx.arc(x, y, 4.5, 0, 7)
    ctx.fill()
  }
  for (let i = 0; i <= 5; i++) for (const y of [12, H - 12]) eye(12 + i * (W - 24) / 5, y)
  for (let i = 1; i < 4; i++) for (const x of [12, W - 12]) eye(x, 12 + i * (H - 24) / 4)
  for (let i = 0; i < 500; i++) {
    ctx.fillStyle = `rgba(36,38,38,${0.1 + 0.3 * random()})`
    ctx.beginPath()
    ctx.arc(W * random(), H * random(), 0.8 + 2.6 * random() ** 3, 0, 7)
    ctx.fill()
  }
  fibres(ctx, 0, 0, W, H, 900, random)
  return face
}

export function buildTarp(group: T.Group, walls: Wall[]) {
  const { x, z, turn } = tarpAt, heap = new T.Group()
  heap.name = 'tarp'
  heap.position.set(x, 0, z)
  heap.rotation.y = turn
  const [frame, wheels] = tricycle()
  heap.add(new T.Mesh(tip(frame), litByLamp(new T.MeshLambertMaterial({ vertexColors: true, color: 0xa88a35, side: T.DoubleSide }), true)))
  heap.add(new T.Mesh(tip(wheels), litByLamp(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), true)))
  const map = new T.CanvasTexture(canvas())
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  heap.add(new T.Mesh(draped(), litByLamp(new T.MeshLambertMaterial({ map, color: 0x7f8794, side: T.DoubleSide }))))
  group.add(heap)
  // Round what lies under the cloth, not its hem.
  walls.push({ x: x - 0.2 * Math.sin(turn), z: z - 0.2 * Math.cos(turn), radius: 0.42 })
}
