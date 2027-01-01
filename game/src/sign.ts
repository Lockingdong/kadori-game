import { print } from './fonts'
import { signSize, signText } from './memory'
import { dice, weather } from './signwork'

const H = 1400, W = Math.round(H * signSize.width / signSize.height)
let painted: HTMLCanvasElement | undefined

// Enamel on tin, out in the sun for twenty years. The same one hangs by the
// exit and is held up to read.
export function paintSign() {
  if (painted) return painted
  const canvas = painted = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!, random = dice(1979)
  ctx.fillStyle = '#d6cdb0'
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = '#6f8f8d'
  ctx.lineWidth = 20
  ctx.strokeRect(34, 34, W - 68, H - 68)
  ctx.lineWidth = 4
  ctx.strokeRect(58, 58, W - 116, H - 116)
  ctx.textAlign = 'center'
  signText.forEach((text, column) => {
    const size = column ? 92 : 112, step = column ? 103 : 150, x = W - [150, 335, 500, 665][column]
    ctx.font = `bold ${size}px ${print}`
    ;[...text].forEach((char, i) => {
      // Every letter has lost a little more or less than the next.
      ctx.globalAlpha = 0.72 + 0.16 * random()
      ctx.fillStyle = column ? '#3d4a4a' : '#9a4f3f'
      const y = 112 + (column ? 0 : 20) + step * (i + 0.5)
      // In a column a comma or a full stop sits up and right.
      if (/[，。]/.test(char)) {
        const box = ctx.measureText(char)
        ctx.fillText(char, x + 0.28 * size - (box.actualBoundingBoxRight - box.actualBoundingBoxLeft) / 2,
          y - 0.3 * size + (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2)
      } else ctx.fillText(char, x, y + size * 0.36)
    })
  })
  ctx.globalAlpha = 1
  // The sun has taken most of the colour.
  ctx.fillStyle = '#e4dcc433'
  ctx.fillRect(0, 0, W, H)
  weather(ctx, W, H, 612, 0.5)
  for (const x of [44, W - 44]) for (const y of [44, H - 44]) {
    ctx.fillStyle = '#4b3a2a'
    ctx.beginPath()
    ctx.arc(x, y, 11, 0, 7)
    ctx.fill()
  }
  return canvas
}
