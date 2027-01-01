import * as T from 'three'
import { print } from './fonts'
import { drawParts } from './paper'
import { rides } from './progress'
import { sheet, sheetSize } from './sheet'
import { buildDoorcloth } from './doorcloth'
import { createGreybox, gold, iron, ivory, red, stone, teal, type Greybox } from './greybox'
import { buildLeftovers } from './leftovers'
import { buildLitter } from './litter'
import { buildRag } from './rag'
import { buildRedCloth } from './redcloth'
import { buildStandee } from './standee'
import { buildTarp } from './tarp'
import { buildRoute } from './route'
import { paintSign } from './sign'
import { signAt, signSize } from './memory'
import { tile } from './signwork'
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

// Red, green and yellow stay recognisable after years of sun.
const awningColors = [0x985a4d, 0x58806a, 0xb39a5c]

// Two plain awnings span each bay, in the order seen from the street.
export const awnings = Array.from({ length: 6 }, (_, i) => ({ x: -16.375 + i * 2.75, color: awningColors[i % 3] }))
// Brick on the side of the booth, plastered on both sides of the exit.
export const pillars = [-20, -12.25]
const plastered = [-6.75, -1.25]
// The top of the paving here.
export const ground = -0.02

// The empty place on the notice board. It hangs on the side of the gate post,
// so it can be seen from the park and, once the gate is open, from the street.
export const boardAt = { x: -6.14, y: 1.65, z: 18.05 }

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
    for (const x of [-6.3, -1.7]) solid(x, 18.8, 0.24, 3.5, 1.05, teal)
  })
  // Demolition notice on the closed bay between the booth and the exit.
  panel(-9.4, 1.52, 18.72, 1.44, 1.02, Math.PI, 540, (ctx, w, h) => {
    ctx.fillStyle = '#e1d7b8'
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = ctx.fillStyle = '#832e24'
    ctx.lineWidth = 6
    ctx.strokeRect(20, 20, w - 40, h - 40)
    ctx.textAlign = 'center'
    ctx.font = `bold 84px ${print}`
    ctx.fillText('拆除工程公告', w / 2, 122)
    ctx.fillStyle = '#221b15'
    ctx.font = `52px ${print}`
    ;['本園區將於明日上午', '進行拆除作業。', '為維護安全，禁止擅自進入。'].forEach((line, i) =>
      ctx.fillText(line, w / 2, 208 + 76 * i, w - 76))
    // He has no other way of knowing what year it is.
    ctx.font = `bold 60px ${print}`
    ctx.fillText('中華民國九十四年', w / 2, 462)
  })
  // The only way out, seen from inside the park. High enough that its back
  // stays out of the last view from the street.
  name('出口', -4, 3.62, 17.16, Math.PI, 2.4)
  // The notice board. Four corners of old tape are all that is left of what
  // hung in the middle.
  const { x: bx, y: by, z: bz } = boardAt
  box(bx - 0.05, by, bz, 0.08, 1.25, 1.3, 0x6d5138)
  panel(bx, by, bz, 1.2, 1.15, Math.PI / 2, 420, (ctx, w, h) => {
    ctx.fillStyle = '#8a6a48'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 36; i++) {
      const x = i % 2 ? 28 + i * 7 % 45 : w - 28 - i * 11 % 45
      const y = 20 + i * 83 % 380
      ctx.fillStyle = i % 3 ? '#543523' : '#b4a17b'
      ctx.fillRect(x, y, i % 3 ? 5 : 22, i % 3 ? 5 : 15)
    }
    ctx.fillStyle = '#ab885e'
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
  const corner = panel(bx + 0.012, by, bz, sheetSize.width, sheetSize.height, Math.PI / 2, 768, (ctx, w) => {
    ctx.scale(w / sheet.width, w / sheet.width)
    drawParts(ctx, ['first'])
  })
  const notice = panel(bx + 0.012, by, bz, sheetSize.width, sheetSize.height, Math.PI / 2, 1024, (ctx, w) => {
    ctx.scale(w / sheet.width, w / sheet.width)
    drawParts(ctx, ['first', ...rides, 'office'])
  })
  // Hinge the torn paper at the top tape, with its loose edge toward the gate.
  corner.geometry.translate(0, -sheetSize.height / 2, 0)
  corner.position.y += sheetSize.height / 2
  corner.rotation.order = 'YXZ'
  corner.material.alphaTest = 0.5
  notice.material.alphaTest = 0.5
  notice.visible = false
  // Held at the top. The rest of it lifts off the board a little in the wind.
  const { width, height } = sheetSize, paper = new T.PlaneGeometry(width, height, 6, 16), flat = paper.attributes.position
  notice.geometry.dispose()
  notice.geometry = paper
  let blown = 0
  function breeze(seconds: number, seen: T.Vector3) {
    if (!notice.visible || notice.position.distanceTo(seen) > 14) return false
    blown += seconds
    const gust = 0.55 + 0.45 * Math.sin(blown * 0.53)
    for (let i = 0; i < flat.count; i++) {
      const down = 0.5 - flat.getY(i) / height, across = flat.getX(i) / width
      flat.setZ(i, 0.055 * gust * down ** 1.6 * (1 + Math.sin(blown * 2.3 - 3.4 * down + 1.1 * across)))
    }
    flat.needsUpdate = true
    return true
  }
  // For children who have lost their parents.
  box(signAt.x, signAt.y, signAt.z + 0.03, signSize.width + 0.03, signSize.height + 0.03, 0.05, iron)
  panel(signAt.x, signAt.y, signAt.z, signSize.width, signSize.height, Math.PI, 1024, (ctx, w, h) => ctx.drawImage(paintSign(), 0, 0, w, h))
  exitWall(layout)
  surface('concrete', () => solid(-1.25, 28.5, 0.2, 19, 0.65, stone))
  for (let z = 20; z <= 38; z++) box(-1.25, 1, z, 0.08, 1, 0.08, iron)
  box(-1.25, 1.46, 29, 0.09, 0.09, 18, iron)
  return { notice, corner, breeze }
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
  const { notice, corner, breeze } = ticketPlaza(layout)
  buildRoute(layout)
  const span = buildHillside(layout)
  buildLeftovers(group, layout.walls)
  const flutter = buildLitter(group, layout.walls)
  buildStandee(group, layout.walls)
  buildTarp(group, layout.walls)
  buildRedCloth(group, layout.walls)
  buildDoorcloth(group, layout.walls)
  const sway = buildRag(group)

  return { ...layout.finish(), notice, corner, breeze, beam, ambient, flutter, sway, span }
}
