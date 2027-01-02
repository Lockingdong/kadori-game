import * as T from 'three'
import { print } from './fonts'
import { drawParts } from './paper'
import { boundsOf, sheet, sheetSize } from './sheet'
import { buildDoorcloth } from './doorcloth'
import { createGreybox, gold, iron, ivory, red, stone, teal, type Greybox } from './greybox'
import { buildLeftovers } from './leftovers'
import { buildLitter } from './litter'
import { buildRag } from './rag'
import { buildRedCloth } from './redcloth'
import { buildStandee } from './standee'
import { buildTarp } from './tarp'
import { buildRoute } from './route'
import { dice, tile, weather } from './signwork'
import { buildStreet } from './street'
import { buildHillside } from './park'

// The five characters of the name stand between the six awnings. Both faces
// read from left to right, so each board carries one on its street side and
// another on its park side.
export const nameAt = Array.from({ length: 5 }, (_, i) => -15 + i * 2.75)
function nameTiles({ box, panel, mark }: Greybox) {
  const name = [...'卡哆里樂園']
  for (const [i, x] of nameAt.entries()) {
    mark('entrance', () => {
      for (const dx of [-0.4, 0.4]) box(x + dx, 4.7, 19, 0.07, 1.1, 0.07, iron)
      box(x, 5.75, 19, 1.44, 1.44, 0.12, iron)
    })
    for (const side of [1, -1])
      panel(x, 5.75, 19 + side * 0.07, 1.36, 1.36, side > 0 ? 0 : Math.PI, 256, tile(name[side > 0 ? i : name.length - 1 - i], i + 9 * side))
  }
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

// Red, green and yellow stay recognisable after years of sun. Only the plain
// blocks are one colour each. The model has stripes, and some are more bleached.
const awningColors = [0x985a4d, 0x58806a, 0xb39a5c]
const bleached = [0xe4ded2, 0xffffff, 0xf2ead8, 0xd9d6ce, 0xfff6e4, 0xe9e6de]

// Two plain awnings span each bay, in the order seen from the street.
export const awnings = Array.from({ length: 6 }, (_, i) => ({ x: -16.375 + i * 2.75, color: awningColors[i % 3], tone: bleached[i], torn: i === 1 || i === 3 }))
// Brick on the side of the booth, plastered on both sides of the exit.
export const pillars = [-20, -12.25]
const plastered = [-6.75, -1.25]
// The top of the paving here.
export const ground = -0.02

// Where the wind leaves the torn corner, at the foot of the gate.
export const scrapAt = { x: -4.75, z: 18.4 }

// What the law asks for at a building site, a green plate ruled in white, on a
// folding stand in the street: two plates hinged at the top, one towards the road
// and one towards the exit. Close enough to be read through the bars, and out of
// the way of the gate.
function demolition({ panel, box, mark }: Greybox) {
  const x = -5.45, z = 22.3, turn = 2.9, lean = 0.16, wide = 1.6, high = 1.2
  const plates: T.Object3D[] = []
  for (const side of [0, 1]) {
    const angle = turn + side * Math.PI, out = 0.2
    const place = (part: T.Object3D, across: number, up: number, off: number) => {
      // From the middle of the plate, in its own plane.
      const forward = out - up * Math.sin(lean) + off
      part.position.set(x + Math.sin(angle) * forward + Math.cos(angle) * across, 1.04 + up * Math.cos(lean), z + Math.cos(angle) * forward - Math.sin(angle) * across)
      part.rotation.set(-lean, angle, 0, 'YXZ')
    }
    mark('notice', () => {
      place(box(0, 0, 0, wide + 0.06, high + 0.06, 0.025, iron), 0, 0, -0.02)
      for (const edge of [-1, 1]) place(box(0, 0, 0, 0.045, 1.74, 0.045, iron), edge * (wide / 2 + 0.01), -0.21, -0.03)
    })
    const plate = panel(0, 0, 0, wide, high, 0, side ? 300 : 600, (ctx, w, h) => {
      ctx.scale(h / 600, h / 600)
      sitePlate(ctx, 47 + side)
    })
    place(plate, 0, 0, 0)
    plates.push(plate)
  }
  return plates
}

// 800 by 600.
function sitePlate(ctx: CanvasRenderingContext2D, seed: number) {
  const pale = '#dcdccb', left = 18, right = 782, split = 214
  ctx.fillStyle = '#2b6249'
  ctx.fillRect(0, 0, 800, 600)
  weather(ctx, 800, 600, seed, 0.45)
  ctx.strokeStyle = ctx.fillStyle = pale
  const line = (x0: number, y0: number, x1: number, y1: number) => {
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.lineTo(x1, y1)
    ctx.stroke()
  }
  ctx.textAlign = 'center'
  ctx.font = `bold 66px ${print}`
  ctx.fillText('拆除工程告示牌', 400, 84)
  // He has no other way of knowing what year it is.
  const rows: [string, string, number, number][] = [['工程名稱', '卡哆里樂園拆除工程', 82, 54], ['施工期間', '民國九十四年', 126, 88], ['承造人', '', 56, 0], ['監造人', '', 56, 0], ['負責人', '', 56, 0]]
  const random = dice(seed)
  let y = 110
  ctx.lineWidth = 3
  for (const [label, text, tall, size] of rows) {
    line(left, y, right, y)
    ctx.font = `${tall > 60 ? 42 : 36}px ${print}`
    ctx.fillText(label, (left + split) / 2, y + tall / 2 + 14)
    if (text) {
      ctx.font = `bold ${size}px ${print}`
      ctx.fillText(text, (split + right) / 2, y + tall / 2 + size * 0.36)
    } else {
      // Rubbed away: where letters were, but not which.
      for (let at = split + 40; at < split + 250 + 90 * random(); at += 42) for (let k = 0; k < 7; k++) {
        ctx.globalAlpha = 0.1 + 0.16 * random()
        const flat = random() < 0.5
        ctx.fillRect(at + 24 * random(), y + 14 + 24 * random(), flat ? 20 * random() + 5 : 3, flat ? 3 : 14 * random() + 4)
      }
      ctx.globalAlpha = 1
    }
    y += tall
  }
  line(left, y, right, y)
  line(split, 110, split, y)
  ctx.lineWidth = 6
  ctx.strokeRect(left, 14, right - left, 572)
  ctx.fillStyle = '#9a3a2c'
  ctx.fillRect(left + 3, y + 2, right - left - 6, 584 - y)
  ctx.fillStyle = pale
  ctx.font = `bold 60px ${print}`
  ctx.fillText('施工危險　禁止進入', 400, y + 64)
  // Mud thrown up by the lorries.
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = `rgba(74,62,46,${(0.15 + 0.4 * random()).toFixed(2)})`
    ctx.beginPath()
    ctx.arc(800 * random(), 600 - 190 * random() ** 2, 1 + 6 * random() ** 3, 0, 7)
    ctx.fill()
  }
}

// What it cost and when it was open: a tin board on the side the queue passes,
// and two sheets of paper on the glass. None of it is a clue.
function bookingSigns({ panel, box }: Greybox) {
  const ink = '#4a3527'
  box(-15.95, 1.62, 18.44, 0.02, 0.86, 0.66, iron)
  panel(-15.935, 1.62, 18.44, 0.62, 0.82, Math.PI / 2, 256, (ctx, w, h) => {
    ctx.fillStyle = '#c6bc9f'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#8b3a2e'
    ctx.fillRect(0, 0, w, h * 0.24)
    ctx.textAlign = 'center'
    ctx.fillStyle = '#e0d6ba'
    ctx.font = `bold 40px ${print}`
    ctx.fillText('入園券', w / 2, 45)
    ctx.fillStyle = ink
    ctx.font = `bold 32px ${print}`
    ;['成人　250', '兒童　150'].forEach((line, i) => ctx.fillText(line, w / 2, 112 + 48 * i))
    ctx.font = `19px ${print}`
    ;['身高 110 公分以下', '不用票'].forEach((line, i) => ctx.fillText(line, w / 2, 204 + 26 * i))
    weather(ctx, w, h, 311, 0.8)
  })
  // Yellowed, and curling away from the tape.
  const sheets: [number, number, number, number, string[]][] = [
    [-18.16, 1.62, 0.3, 0.4, ['開放時間', '上午九時', '至下午五時']], [-16.62, 1.44, 0.24, 0.32, ['', '', '', '']]]
  for (const [i, [x, y, wide, high, lines]] of sheets.entries()) {
    const sheet = panel(x, y, 17.955, wide, high, Math.PI, 160, (ctx, w, h) => {
      ctx.fillStyle = i ? '#a89a72' : '#b8aa82'
      ctx.fillRect(0, 0, w, h)
      ctx.textAlign = 'center'
      ctx.fillStyle = ctx.strokeStyle = ink
      ctx.globalAlpha = 0.72
      ctx.font = `bold 22px ${print}`
      // The other one has faded until no word is left.
      lines.forEach((line, n) => line ? ctx.fillText(line, w / 2, 46 + 36 * n)
        : (ctx.globalAlpha = 0.16, ctx.fillRect(w * 0.16, 36 + 28 * n, w * (0.68 - 0.1 * (n % 2)), 6)))
      ctx.globalAlpha = 1
      weather(ctx, w, h, 320 + i, 0.5)
      ctx.fillStyle = 'rgba(214,204,168,.75)'
      for (const at of [0.02, 0.8]) ctx.fillRect(w * at, 0, w * 0.18, 11)
    })
    sheet.rotation.z = i ? -0.05 : 0.025
  }
}

function ticketPlaza(layout: Greybox) {
  const { box, solid, name, awning, panel, mark, paved, surface } = layout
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
  surface('concrete', () => box(-15, -0.01, 17, 4, 0.04, 14, 0x8a7970))
  for (let z = 11; z < 24; z += 2) box(-15, 0.012, z, 4, 0.004, 0.025, iron)
  for (const x of [-16.84, -13.16]) box(x, 0.014, 17, 0.055, 0.008, 14, gold)

  // Low window on the left of the queue.
  mark('entrance', () => {
    solid(-17.8, 19, 3.6, 2, 2.65, red)
    solid(-17.8, 17.88, 3.45, 0.4, 0.88, red)
    box(-17.8, 1.48, 18, 3.25, 1.15, 0.05, iron)
    box(-17.8, 0.88, 17.88, 3.45, 0.09, 0.4, ivory)
    for (const x of [-19.4, -18.8, -16.8, -16.2]) box(x, 1.48, 17.95, 0.06, 1.16, 0.08, ivory)
    box(-17.8, 2.44, 17.62, 3.65, 0.11, 1, iron).rotation.x = -0.34
  })
  // Blue below and white above, a little proud of the brick, round the window
  // of the model. Behind the glass there is a room.
  const blue = 0x688693, white = 0xd3c9b0, sill = 0.92
  surface('plaster', () => {
    box(-17.8, 0.45, 17.87, 3.49, 0.86, 0.42, blue)
    for (const [low, high, color] of [[0.06, sill, blue], [sill, 2.65, white]]) {
      const y = (low + high) / 2, h = high - low
      for (const x of [-19.6, -16]) box(x, y, 19, 0.08, h, 2.08, color)
      box(-17.8, y, 20, 3.52, h, 0.08, color)
    }
    for (const x of [-19.51, -16.09]) box(x, (sill + 2.1) / 2, 18, 0.1, 2.1 - sill, 0.08, white)
    box(-17.8, 2.375, 18, 3.52, 0.55, 0.08, white)
  })
  bookingSigns(layout)
  name('售票亭', -17.8, 2.98, 17.9, Math.PI)
  mark('entrance', () => {
    for (const x of pillars) solid(x, 19, 0.64, 3, 3.5, red)
    for (const { x, color } of awnings) {
      box(x, 3.42, 19, 2.72, 0.16, 3.4, ivory)
      awning(x, 3.5, 19, 1.36, 0.98, 3.4, color)
      box(x, 3.36, 17.28, 2.72, 0.34, 0.06, color)
      box(x, 3.36, 20.72, 2.72, 0.34, 0.06, color)
    }
  })
  surface('plaster', () => {
    for (const x of plastered) {
      solid(x, 19, 0.64, 3, 3.5, 0xcfc4a8)
      box(x, 0.16, 19, 0.7, 0.36, 3.06, 0x8f8776)
    }
  })
  nameTiles(layout)
  buildStreet(layout)
  // The street ends at the canopy. The centre bay is a closed shutter.
  mark('entrance', () => {
    solid(-9.5, 19, 5.5, 0.35, 3.4, teal)
    for (let y = 0.2; y < 3.4; y += 0.3) box(-9.5, y, 19.2, 5.1, 0.05, 0.06, iron)
  })
  // The only way out, seen from inside the park. High enough that its back
  // stays out of the last view from the street.
  name('出口', -4, 3.62, 17.16, Math.PI, 2.4)
  // The first corner of the notice, loose on the ground and curling at the edges.
  const torn = boundsOf(['first']), metre = sheetSize.width / sheet.width
  const loose = panel(0, 0, 0, torn.width * metre, torn.height * metre, 0, 512, (ctx, w) => {
    ctx.scale(w / torn.width, w / torn.width)
    ctx.translate(-torn.x, -torn.y)
    drawParts(ctx, ['first'])
  })
  const curled = new T.PlaneGeometry(torn.width * metre, torn.height * metre, 8, 8), bent = curled.attributes.position
  for (let i = 0; i < bent.count; i++) bent.setZ(i, 1.1 * bent.getX(i) ** 2 + 0.5 * bent.getY(i) ** 2)
  loose.geometry.dispose()
  loose.geometry = curled
  loose.material.alphaTest = 0.5
  loose.material.side = T.DoubleSide
  const scrap = {
    loose,
    // From the street to his feet, from 0 to 1. Down again before the gate, which it slides under.
    blow(share: number) {
      const up = Math.sin(Math.PI * Math.min(1, share / 0.7))
      loose.position.set(T.MathUtils.lerp(-4.2, scrapAt.x, share), 0.01 + 0.22 * up, T.MathUtils.lerp(21.6, scrapAt.z, share))
      loose.rotation.set(-Math.PI / 2 + 0.5 * up, 0, Math.PI + 0.3 - 2.6 * (1 - share))
    },
  }
  const plates = demolition(layout)
  exitWall(layout)
  surface('concrete', () => solid(-1.25, 28.5, 0.2, 19, 0.65, stone))
  for (let z = 20; z <= 38; z++) box(-1.25, 1, z, 0.08, 1, 0.08, iron)
  box(-1.25, 1.46, 29, 0.09, 0.09, 18, iron)
  return { scrap, plates }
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
  const { scrap, plates } = ticketPlaza(layout)
  buildRoute(layout)
  const span = buildHillside(layout)
  buildLeftovers(group, layout.walls)
  const flutter = buildLitter(group, layout.walls)
  buildStandee(group, layout.walls)
  buildTarp(group, layout.walls)
  buildRedCloth(group, layout.walls)
  buildDoorcloth(group, layout.walls)
  const sway = buildRag(group)

  const built = layout.finish(), stand = built.marks.filter(({ name }) => name === 'notice')
  const gone = new T.Matrix4().makeScale(0, 0, 0)
  // Gone once he has walked out: the last view of the gate is of the gate alone.
  function notice(on: boolean) {
    for (const plate of plates) plate.visible = on
    for (const part of stand) {
      part.hidden = !on
      part.mesh.setMatrixAt(part.index, on ? part.matrix : gone)
      part.mesh.instanceMatrix.needsUpdate = true
    }
  }

  return { ...built, notice, scrap, beam, ambient, flutter, sway, span }
}
export type Scrap = ReturnType<typeof createEntrance>['scrap']
