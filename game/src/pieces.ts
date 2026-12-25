import * as T from 'three'
import { paint } from './greybox'
import { litByLamp } from './lantern'
import { cutOf } from './paper'
import { canTake, type Piece, type Progress } from './progress'
import { sheet, sheetSize } from './sheet'

// Where the last piece lies. Greybox: simply picked up until K08 gives it its
// own way of getting at it. The rides keep their own.
type Lying = 'office'
const flat = -Math.PI / 2
const spots: Record<Lying, { x: number; y: number; z: number; turn: [number, number] }> = {
  // Far enough in that it cannot be reached through the north wall.
  office: { x: 23.2, y: 0.83, z: 18.85, turn: [flat, 0] },
}

// One torn piece, as large as it is on the finished sheet.
export function torn(piece: Piece) {
  // The last one lies face down: it must not give the name away.
  const { canvas, width, height } = cutOf(piece, piece === 'office')
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const material = litByLamp(new T.MeshBasicMaterial({ map, alphaTest: 0.5, side: T.DoubleSide }))
  material.color = paint
  const metres = sheetSize.width / sheet.width
  return new T.Mesh(new T.PlaneGeometry(width * metres, height * metres), material)
}

export type Pieces = ReturnType<typeof createPieces>
export function createPieces(group: T.Group) {
  const all = Object.entries(spots).map(([name, { x, y, z, turn: [tilt, yaw] }]) => {
    const mesh = torn(name as Lying)
    mesh.position.set(x, y, z)
    mesh.rotation.set(tilt, yaw, 0, 'YXZ')
    group.add(mesh)
    return { name: name as Lying, mesh }
  })
  return {
    all,
    show(progress: Progress) {
      for (const { name, mesh } of all) mesh.visible = canTake(progress, name)
    },
  }
}
