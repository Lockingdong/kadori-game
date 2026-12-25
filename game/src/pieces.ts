import * as T from 'three'
import { climbEnd, climbHeight, climbZ } from './coaster'
import { paint } from './greybox'
import { litByLamp } from './lantern'
import { canTake, wordsOn, type Piece, type Progress } from './progress'

// Where the pieces of the notice lie. Greybox places: each is simply picked up
// until K04 to K06 give every ride its own way of getting at it.
const flat = -Math.PI / 2
const spots: Record<Piece, { x: number; y: number; z: number; turn: [number, number] }> = {
  carousel: { x: 25, y: 0.57, z: -11, turn: [flat, 0] },
  cups: { x: 52, y: 0.57, z: -12.5, turn: [flat, 0] },
  octopus: { x: 80.5, y: 0.57, z: 2, turn: [flat, -Math.PI / 2] },
  climb: { x: climbEnd - 0.03, y: climbHeight(climbEnd) + 0.8, z: climbZ, turn: [0, -Math.PI / 2] },
  house: { x: 60, y: 1.2, z: 17.03, turn: [0, 0] },
  // Far enough in that it cannot be reached through the north wall.
  office: { x: 23.2, y: 0.83, z: 18.85, turn: [flat, 0] },
}

// One torn piece of old paper with a few words on it.
export function torn(text: string) {
  const face = document.createElement('canvas')
  face.width = 288
  face.height = 224
  const ctx = face.getContext('2d')!
  ctx.fillStyle = '#d8cba8'
  ctx.beginPath()
  const edge = [[14, 30], [70, 12], [120, 26], [190, 8], [270, 24], [280, 90], [262, 140], [278, 200], [200, 214], [140, 200], [80, 216], [22, 196], [30, 120]]
  edge.forEach(([x, y]) => ctx.lineTo(x, y))
  ctx.fill()
  ctx.fillStyle = '#2b2620'
  ctx.textAlign = 'center'
  const rows = text.length > 9 ? text.split('：') : [text]
  const size = rows.length > 1 || text.length > 5 ? 34 : 64
  ctx.font = `bold ${size}px serif`
  rows.forEach((row, i) => ctx.fillText(row, 150, 118 + size * 0.3 + (i - (rows.length - 1) / 2) * size * 1.4, 220))
  const map = new T.CanvasTexture(face)
  map.colorSpace = T.SRGBColorSpace
  const material = litByLamp(new T.MeshBasicMaterial({ map, alphaTest: 0.5, side: T.DoubleSide }))
  material.color = paint
  return new T.Mesh(new T.PlaneGeometry(0.36, 0.28), material)
}

export type Pieces = ReturnType<typeof createPieces>
export function createPieces(group: T.Group) {
  const all = Object.entries(spots).map(([name, { x, y, z, turn: [tilt, yaw] }]) => {
    // The last one must not give the name away from a distance.
    const mesh = torn(name === 'office' ? '' : wordsOn(name as Piece))
    mesh.position.set(x, y, z)
    mesh.rotation.set(tilt, yaw, 0, 'YXZ')
    group.add(mesh)
    return { name: name as Piece, mesh }
  })
  return {
    all,
    show(progress: Progress, hidden = false) {
      for (const { name, mesh } of all) mesh.visible = !hidden && canTake(progress, name)
    },
  }
}
