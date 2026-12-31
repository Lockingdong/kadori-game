import * as T from 'three'
import { chance, fibres, puddle } from './aged'
import type { Wall } from './greybox'
import { litByLamp } from './lantern'

// Two lengths of old canvas across the start of the staff passage, with a gap in
// the middle just wide enough for one. Nobody can get past anywhere else, so
// whoever comes through stands on the line of redcloth.ts and looks straight at
// it. From the side it cannot be seen at all. Not red: that is kept for the far end.
export const doorway = { x: 64.3, z: 14, gap: 0.65 }
const sides = { north: 12.13, south: 15.87 }, top = 2.95

function canvas(seed: number) {
  const face = document.createElement('canvas'), W = face.width = 512, H = face.height = 1024
  const ctx = face.getContext('2d')!, random = chance(seed)
  ctx.fillStyle = '#7a7159'
  ctx.fillRect(0, 0, W, H)
  for (let i = 0; i < 70; i++) {
    const x = W * random(), y = H * random(), r = 30 + 130 * random()
    const spot = ctx.createRadialGradient(x, y, 0, x, y, r), tone = random() < 0.6 ? '66,58,40' : '134,126,102'
    spot.addColorStop(0, `rgba(${tone},.28)`)
    spot.addColorStop(1, `rgba(${tone},0)`)
    ctx.fillStyle = spot
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  for (let i = 0; i < 60; i++) {
    const x = W * random(), y = H * random() ** 2 * 0.6, long = 100 + 420 * random()
    const run = ctx.createLinearGradient(0, y, 0, y + long)
    run.addColorStop(0, 'rgba(50,42,28,0)')
    run.addColorStop(0.3, 'rgba(50,42,28,.2)')
    run.addColorStop(1, 'rgba(50,42,28,0)')
    ctx.fillStyle = run
    ctx.fillRect(x, y, 2 + 12 * random(), long)
  }
  for (let i = 0; i < 4; i++) puddle(ctx, W * random(), H * (0.55 + 0.4 * random()), 50 + 60 * random(), random, 0.7)
  // Dark along the floor, and by the gap from all the hands that pushed it aside.
  const damp = ctx.createLinearGradient(0, H * 0.72, 0, H)
  damp.addColorStop(0, 'rgba(38,33,24,0)')
  damp.addColorStop(1, 'rgba(38,33,24,.75)')
  ctx.fillStyle = damp
  ctx.fillRect(0, H * 0.72, W, H * 0.28)
  const hands = ctx.createRadialGradient(W, H * 0.55, 0, W, H * 0.55, 190)
  hands.addColorStop(0, 'rgba(44,36,25,.5)')
  hands.addColorStop(1, 'rgba(44,36,25,0)')
  ctx.fillStyle = hands
  ctx.fillRect(W - 190, H * 0.3, 190, H * 0.5)
  ctx.fillStyle = 'rgba(52,45,31,.5)'
  ctx.fillRect(W - 22, 0, 2, H)
  ctx.fillRect(0, 26, W, 3)
  fibres(ctx, 0, 0, W, H, 700, random)
  return face
}

// In deep folds from the rail, the inner edge at 1 and the wall at 0.
function hanging(wide: number, seed: number) {
  const shape = new T.PlaneGeometry(1, 1, 90, 24), at = shape.getAttribute('position')
  for (let i = 0; i < at.count; i++) {
    const u = at.getX(i) + 0.5, v = 0.5 - at.getY(i)
    const fold = 0.055 * Math.sin(u * 40 + seed + 0.9 * Math.sin(3 * v + seed)) + 0.02 * Math.sin(u * 17 - 2 * v)
    const hem = 0.05 + 0.03 * Math.sin(u * 9 + seed) + 0.015 * Math.sin(u * 53)
    at.setXYZ(i, u * wide, top - v * (top - hem), fold * (0.75 + 0.5 * v))
  }
  shape.computeVertexNormals()
  return shape
}

export function buildDoorcloth(group: T.Group, walls: Wall[]) {
  const all = new T.Group(), { x, z, gap } = doorway
  all.name = 'doorcloth'
  for (const [wall, seed] of [[sides.north, 41], [sides.south, 67]] as const) {
    const edge = z + Math.sign(wall - z) * gap / 2, wide = Math.abs(edge - wall)
    const map = new T.CanvasTexture(canvas(seed))
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 8
    const cloth = new T.Mesh(hanging(wide, seed), litByLamp(new T.MeshLambertMaterial({ map, side: T.DoubleSide })))
    cloth.position.set(x, 0, wall)
    cloth.rotation.y = wall < z ? -Math.PI / 2 : Math.PI / 2
    all.add(cloth)
    walls.push({ x, z: (wall + edge) / 2, width: 0.2, depth: wide })
  }
  const rail = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, sides.south - sides.north, 8).rotateX(Math.PI / 2), litByLamp(new T.MeshLambertMaterial({ color: 0x4a3a2c }), true))
  rail.position.set(x, top + 0.01, (sides.north + sides.south) / 2)
  all.add(rail)
  group.add(all)
}
