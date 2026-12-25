import * as T from 'three'
import { paint } from './greybox'
import { litByLamp } from './lantern'
import { cutOf } from './paper'
import type { Piece } from './progress'
import { sheet, sheetSize } from './sheet'

// One torn piece, as large as it is on the finished sheet. Each ride and the
// drawer in the office keeps its own.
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
