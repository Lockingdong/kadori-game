import * as T from 'three'
import { drawParts } from './paper'
import { rides } from './progress'
import { sheet, sheetSize } from './sheet'
import { condemned, createGreybox, createTicket, gold, iron, ivory, red, stone, teal, type Greybox } from './greybox'
import { buildRoute } from './route'
import { buildHillside } from './park'

// Six white tiles over the six awnings. Both faces read from right to left,
// so each tile carries a different character on its street and park sides.
function nameTiles({ box, panel, mark }: Greybox, centres: number[]) {
  const name = [...'卡哆里遊樂園']
  for (const [i, x] of centres.entries()) {
    mark('entrance', () => {
      for (const dx of [-0.4, 0.4]) box(x + dx, 4.7, 19, 0.07, 1.1, 0.07, iron)
      box(x, 5.75, 19, 1.44, 1.44, 0.12, iron)
    })
    for (const side of [1, -1]) {
      const char = name[side > 0 ? name.length - 1 - i : i]
      panel(x, 5.75, 19 + side * 0.07, 1.36, 1.36, side > 0 ? 0 : Math.PI, 192, (ctx, w, h) => {
        ctx.fillStyle = '#ece6d6'
        ctx.fillRect(0, 0, w, h)
        ctx.fillStyle = '#2b57a6'
        ctx.font = 'bold 158px serif'
        ctx.textAlign = 'center'
        ctx.fillText(char, w / 2, 152)
      })
    }
  }
}

// The painted retaining wall, across the street from the exit gate.
function welcomeWall({ solid, box, panel }: Greybox) {
  const x = -11, z = 37.2, width = 19, height = 5.4
  solid(x, z, width, 0.5, height, 0x8a7a55)
  box(x, height + 0.05, z, width + 0.3, 0.18, 0.7, stone)
  panel(x, height / 2, z - 0.27, width, height, Math.PI, 512, (ctx, w, h) => {
    ctx.fillStyle = '#d9a52e'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#96342b'
    ctx.fillRect(0, h * 0.84, w, h * 0.1)
    ctx.textAlign = 'center'
    ctx.lineJoin = 'round'
    function line(text: string, y: number, size: number, color: string, span: number) {
      ctx.font = `bold ${size}px serif`
      // Spread the characters evenly, as on the painted original.
      const chars = [...text]
      for (const [i, char] of chars.entries()) {
        const cx = w / 2 + span * w * (i / (chars.length - 1) - 0.5)
        ctx.lineWidth = size * 0.07
        ctx.strokeStyle = '#4b2a1c'
        ctx.strokeText(char, cx, y)
        ctx.fillStyle = color
        ctx.fillText(char, cx, y)
      }
    }
    line('歡迎光臨', h * 0.25, 96, '#3565b5', 0.5)
    line('卡哆里遊樂園', h * 0.6, 168, '#a8352c', 0.78)
    ctx.font = 'bold 56px sans-serif'
    ctx.fillStyle = '#3565b5'
    ctx.fillText('WELCOME TO THE KADORI WORLD', w / 2, h * 0.77, w * 0.86)
  })
}

// One low wall runs through the east gate post, on both sides of the gate.
function exitWall({ box, solid, mark }: Greybox) {
  const x = -1.65, inside = 16.2, outside = 22.15
  for (const [z, length] of [[inside, 2.4], [outside, 3.2]]) {
    mark('entrance', () => {
      solid(x, z, 0.6, length, 0.42, red)
      box(x, 0.46, z, 0.68, 0.08, length + 0.06, stone)
    })
  }
  // Tall bars behind the street side, so the wall is no way around the gate.
  for (let z = 20.6; z < 23.8; z += 0.23) box(-1.25, 1.4, z, 0.05, 1.5, 0.05, iron)
  box(-1.25, 2.15, 22.15, 0.09, 0.09, 3.3, iron)

  // Years of fallen leaves on the street side.
  let seed = 41
  function random() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  function leaf(lx: number, y: number, lz: number) {
    const size = 0.1 + 0.09 * random()
    const part = box(lx, y, lz, size, 0.012, size * 0.65, [0x9a5a2c, 0x7a4424, 0xb07a35, 0x5f3b26][Math.floor(random() * 4)])
    part.rotation.set(0.5 * random() - 0.25, 6.28 * random(), 0.5 * random() - 0.25)
  }
  for (let i = 0; i < 620; i++) {
    const lz = outside + 3.2 * (random() - 0.5)
    const lx = x + 0.66 * (random() - 0.5)
    leaf(lx, 0.51 + 0.13 * random(), lz)
  }
  for (let i = 0; i < 340; i++) {
    const lz = outside + 3.4 * (random() - 0.5)
    const lx = x - 0.32 - 0.9 * random() ** 2
    leaf(lx, 0.02 + 0.05 * random(), lz)
  }
}

// Red, green and yellow stay recognisable after years of sun.
const awningColors = [0x985a4d, 0x58806a, 0xb39a5c]

// Two plain awnings span each bay, in the order seen from the street.
export const awnings = Array.from({ length: 6 }, (_, i) => ({ x: -16.375 + i * 2.75, color: awningColors[i % 3] }))
export const pillars = [-20, -12.25, -6.75, -1.25]
// The top of the paving here.
export const ground = -0.02

// The empty place on the notice board. It hangs on the side of the gate post,
// so it can be seen from the park and, once the gate is open, from the street.
export const boardAt = { x: -6.14, y: 1.65, z: 18.05 }

function ticketPlaza(layout: Greybox) {
  const { box, solid, label, awning, panel, mark, paved } = layout
  // Everything marked is drawn as in assets/models once models.ts has it. The
  // walls are always these.
  // The tall west wing and three covered bays share the front of the park.
  mark('entrance', () => {
    solid(-25, 15, 10, 8, 15, red)
    solid(-35, 14, 10, 7, 6, red)
    box(-24.5, 9.5, 19, 7, 8.8, 0.15, ivory)
    box(-35, 3.7, 17.5, 8, 2, 0.12, iron)
  })
  mark('ground', () => box(-10, -0.07, 21, 29, 0.1, 18, stone))
  paved('plaza', -10, 21, 29, 18)
  box(-15, -0.01, 17, 4, 0.04, 14, 0x8a7970)
  for (let z = 11; z < 24; z += 2) box(-15, 0.012, z, 4, 0.004, 0.025, iron)
  for (const x of [-16.84, -13.16]) box(x, 0.014, 17, 0.055, 0.008, 14, gold)

  // Put up today: tomorrow it all comes down.
  box(-19.96, 1.7, 13, 0.06, 1.9, 1.5, iron)
  layout.panel(-19.92, 1.7, 13, 1.4, 1.8, Math.PI / 2, 360, (ctx, w, h) => condemned(ctx, w, h, '#d9ceb4'))

  // Low window on the left of the queue.
  mark('entrance', () => {
    solid(-17.8, 19, 3.6, 2, 2.65, red)
    solid(-17.8, 17.88, 3.45, 0.4, 0.88, red)
    box(-17.8, 1.48, 18, 3.25, 1.15, 0.05, iron)
    box(-17.8, 0.88, 17.88, 3.45, 0.09, 0.4, ivory)
    for (const x of [-19.4, -18.8, -16.8, -16.2]) box(x, 1.48, 17.95, 0.06, 1.16, 0.08, ivory)
    box(-17.8, 2.44, 17.62, 3.65, 0.11, 1, iron).rotation.x = -0.34
  })
  label('售 票 亭', -17.8, 2.98, 17.9, Math.PI)
  mark('entrance', () => {
    for (const x of pillars) solid(x, 19, 0.64, 3, 3.5, red)
    for (const { x, color } of awnings) {
      box(x, 3.42, 19, 2.72, 0.16, 3.4, ivory)
      awning(x, 3.5, 19, 1.36, 0.98, 3.4, color)
      box(x, 3.36, 17.28, 2.72, 0.34, 0.06, color)
      box(x, 3.36, 20.72, 2.72, 0.34, 0.06, color)
    }
  })
  nameTiles(layout, awnings.map(({ x }) => x))
  welcomeWall(layout)
  // The street ends at the canopy. The centre bay is a closed shutter.
  mark('entrance', () => {
    solid(-9.5, 19, 5.5, 0.35, 3.4, teal)
    for (let y = 0.2; y < 3.4; y += 0.3) box(-9.5, y, 19.2, 5.1, 0.05, 0.06, iron)
    for (const x of [-6.3, -1.7]) solid(x, 18.8, 0.24, 3.5, 1.05, teal)
  })
  label('入口 ↑', -14.2, 2.8, 21.2)
  label('禁止逆行', -14.2, 2.65, 17.2, Math.PI)
  // Both are also seen from behind: on the way out, and in the last view.
  for (const angle of [0, Math.PI]) {
    label('出 口', -4, 3.1, 16.65, angle, 3)
    label('出 口', -4, 3.1, 21.16, angle)
  }
  label('出 口', -0.91, 2.1, 19, Math.PI / 2, 2.2)
  // The notice board. Four corners of old tape are all that is left of what
  // hung in the middle.
  const { x: bx, y: by, z: bz } = boardAt
  box(bx - 0.05, by, bz, 0.08, 1.25, 1.3, 0x6d5138)
  panel(bx, by, bz, 1.2, 1.15, Math.PI / 2, 420, (ctx, w, h) => {
    ctx.fillStyle = '#8a6a48'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#977852'
    ctx.fillRect(w / 2 - 125, h / 2 - 175, 250, 350)
    ctx.fillStyle = '#cdbf94'
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      ctx.save()
      ctx.translate(w / 2 + sx * 122, h / 2 + sy * 172)
      ctx.rotate(sx * sy * -Math.PI / 4)
      ctx.fillRect(-34, -12, 68, 24)
      ctx.restore()
    }
  })
  const notice = panel(bx + 0.012, by, bz, sheetSize.width, sheetSize.height, Math.PI / 2, 1024, (ctx, w) => {
    ctx.scale(w / sheet.width, w / sheet.width)
    drawParts(ctx, ['first', ...rides, 'office'])
  })
  notice.visible = false
  exitWall(layout)
  solid(-1.25, 28.5, 0.2, 19, 0.65, stone)
  for (let z = 20; z <= 38; z++) box(-1.25, 1, z, 0.08, 1, 0.08, iron)
  box(-1.25, 1.46, 29, 0.09, 0.09, 18, iron)
  mark('ground', () => box(-16.5, -0.042, 30, 30, 0.08, 8, 0x555458))
  paved('road', -16.5, 30, 30, 8)
  for (let x = -30; x < -2; x += 4) box(x, 0.002, 30, 2.4, 0.008, 0.11, ivory)
  return notice
}

export function createEntrance() {
  const layout = createGreybox()
  const { group, box } = layout
  // Coloured by daylight.ts.
  const beam = new T.DirectionalLight()
  beam.position.set(4, 5, -2)
  const ambient = new T.HemisphereLight()
  group.add(beam, ambient)
  box(58, -0.13, -58, 236, 0.1, 196, 0x465744)
  const notice = ticketPlaza(layout)
  buildRoute(layout)
  buildHillside(layout)

  function ticket(x: number, y: number, z: number) {
    const paper = createTicket()
    paper.position.set(x, y, z)
    paper.rotation.y = -0.22
    group.add(paper)
    return paper
  }
  const tickets = [ticket(-15, 0.03, 14.32), ticket(-17.8, 0.99, 17.8)]
  tickets[1].rotation.x = -0.7
  return { ...layout.finish(), tickets, notice, beam, ambient }
}
