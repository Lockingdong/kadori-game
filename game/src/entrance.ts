import * as T from 'three'
import { condemned, createGreybox, createTicket, gold, iron, ivory, red, stone, teal, type Greybox } from './greybox'
import { buildRoute } from './route'
import type { Spot } from './compare'
import { climbHeight } from './coaster'
import { lampMarkSpot, mirrorSpot } from './house'
import { photoSpot } from './photo'
import { buildHillside, summitSpot } from './park'

// Six white tiles over the six awnings. Both faces read from right to left,
// so each tile carries a different character on its street and park sides.
function nameTiles({ box, panel }: Greybox, centres: number[]) {
  const name = [...'卡哆里遊樂園']
  for (const [i, x] of centres.entries()) {
    for (const dx of [-0.4, 0.4]) box(x + dx, 4.7, 19, 0.07, 1.1, 0.07, iron)
    box(x, 5.75, 19, 1.44, 1.44, 0.12, iron)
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
function welcomeWall({ solid, box, panel, mark }: Greybox) {
  const x = -11, z = 37.2, width = 19, height = 5.4
  mark('welcome', () => {
    solid(x, z, width, 0.5, height, 0x8a7a55)
    box(x, height + 0.05, z, width + 0.3, 0.18, 0.7, stone)
  })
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

// One low wall runs through the east gate post. The child was told to wait
// on the park side, the family sits on the street side. The gate and fence keep them apart.
function exitWall({ box, solid }: Greybox) {
  const x = -1.65, inside = 16.2, outside = 22.15
  for (const [z, length] of [[inside, 2.4], [outside, 3.2]]) {
    solid(x, z, 0.6, length, 0.42, red)
    box(x, 0.46, z, 0.68, 0.08, length + 0.06, stone)
  }
  // Tall bars behind the street side, so the wall is no way around the gate.
  for (let z = 20.6; z < 23.8; z += 0.23) box(-1.25, 1.4, z, 0.05, 1.5, 0.05, iron)
  box(-1.25, 2.15, 22.15, 0.09, 0.09, 3.3, iron)

  // Fallen leaves cover the street side, except where somebody has been sitting.
  let seed = 41
  function random() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const seat = outside, gap = 0.45
  box(x, 0.503, seat, 0.68, 0.01, gap * 2, 0xb9ab9c)
  function leaf(lx: number, y: number, lz: number) {
    const size = 0.1 + 0.09 * random()
    const part = box(lx, y, lz, size, 0.012, size * 0.65, [0x9a5a2c, 0x7a4424, 0xb07a35, 0x5f3b26][Math.floor(random() * 4)])
    part.rotation.set(0.5 * random() - 0.25, 6.28 * random(), 0.5 * random() - 0.25)
  }
  for (let i = 0; i < 620; i++) {
    const lz = outside + 3.2 * (random() - 0.5)
    const lx = x + 0.66 * (random() - 0.5)
    if (Math.abs(lz - seat) > gap) leaf(lx, 0.51 + 0.13 * random(), lz)
  }
  for (let i = 0; i < 340; i++) {
    const lz = outside + 3.4 * (random() - 0.5)
    const lx = x - 0.32 - 0.9 * random() ** 2
    if (Math.abs(lz - seat) > gap) leaf(lx, 0.02 + 0.05 * random(), lz)
  }
}

// Red, green and yellow stay recognisable after years of sun. The old colours
// come back only while the promise is remembered.
const awningColors = [
  { faded: 0x985a4d, bright: 0xd03a28 },
  { faded: 0x58806a, bright: 0x2f9a4c },
  { faded: 0xb39a5c, bright: 0xf7b02e },
]

// On the queue, looking back at the ticket window and the awnings.
export const queueSpot = { x: -15, y: 1.18, z: 10, yaw: Math.PI, pitch: 0.1 }

// Two small footprints in a ring, shown only on request. `slope` is the rise
// of the ground towards the east.
function createMarker(spot: Spot, slope = 0) {
  const marker = new T.Group()
  const material = new T.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.75, depthWrite: false })
  marker.add(new T.Mesh(new T.RingGeometry(0.42, 0.5, 48), material))
  for (const side of [-1, 1]) {
    const sole = new T.Mesh(new T.CircleGeometry(0.085, 20), material)
    sole.position.set(side * 0.13, 0.08, 0)
    sole.scale.y = 1.6
    const heel = new T.Mesh(new T.CircleGeometry(0.065, 20), material)
    heel.position.set(side * 0.13, -0.15, 0)
    marker.add(sole, heel)
  }
  marker.rotation.set(-Math.PI / 2, 0, spot.yaw)
  const ground = new T.Group()
  ground.add(marker)
  ground.position.set(spot.x, spot.y - 1.18 + 0.03, spot.z)
  ground.rotation.z = Math.atan(slope)
  ground.visible = false
  return ground
}

function ticketPlaza(layout: Greybox) {
  const { box, solid, label, awning, mark } = layout
  // The tall west wing and three covered bays share the front of the park.
  mark('tower', () => solid(-25, 15, 10, 8, 15, red))
  solid(-35, 14, 10, 7, 6, red)
  box(-24.5, 9.5, 19, 7, 8.8, 0.15, ivory)
  box(-35, 3.7, 17.5, 8, 2, 0.12, iron)
  box(-10, -0.07, 21, 29, 0.1, 18, stone)
  box(-15, -0.01, 17, 4, 0.04, 14, 0x8a7970)
  for (let z = 11; z < 24; z += 2) box(-15, 0.012, z, 4, 0.004, 0.025, iron)
  for (const x of [-16.84, -13.16]) box(x, 0.014, 17, 0.055, 0.008, 14, gold)

  // Put up today, clear of the view back to the awnings.
  box(-19.96, 1.7, 13, 0.06, 1.9, 1.5, iron)
  const notice = layout.panel(-19.92, 1.7, 13, 1.4, 1.8, Math.PI / 2, 360, (ctx, w, h) => condemned(ctx, w, h, '#d9ceb4'))

  // Low window on the left of the queue.
  solid(-17.8, 19, 3.6, 2, 2.65, red)
  solid(-17.8, 17.88, 3.45, 0.4, 0.88, red)
  mark('window', () => {
    box(-17.8, 1.48, 18, 3.25, 1.15, 0.05, iron)
    box(-17.8, 0.88, 17.88, 3.45, 0.09, 0.4, ivory)
    for (const x of [-19.4, -18.8, -16.8, -16.2]) box(x, 1.48, 17.95, 0.06, 1.16, 0.08, ivory)
    box(-17.8, 2.44, 17.62, 3.65, 0.11, 1, iron).rotation.x = -0.34
  })
  label('售 票 亭', -17.8, 2.98, 17.9, Math.PI)
  mark('pillars', () => {
    for (const x of [-20, -12.25, -6.75, -1.25]) solid(x, 19, 0.64, 3, 3.5, red)
  })
  // Two plain awnings span each bay, in the order seen from the street.
  const centres = Array.from({ length: 6 }, (_, i) => -16.375 + i * 2.75)
  for (const [i, x] of centres.entries()) {
    const color = awningColors[i % 3].faded
    box(x, 3.42, 19, 2.72, 0.16, 3.4, ivory)
    mark('awnings', () => {
      awning(x, 3.5, 19, 1.36, 0.98, 3.4, color)
      box(x, 3.36, 17.28, 2.72, 0.34, 0.06, color)
    })
    // Recoloured with the rest, but its slivers would only clutter the drawing.
    mark('street valance', () => { box(x, 3.36, 20.72, 2.72, 0.34, 0.06, color) })
  }
  nameTiles(layout, centres)
  welcomeWall(layout)
  // The street ends at the canopy. The centre bay is a closed shutter.
  solid(-9.5, 19, 5.5, 0.35, 3.4, teal)
  for (let y = 0.2; y < 3.4; y += 0.3) box(-9.5, y, 19.2, 5.1, 0.05, 0.06, iron)
  label('入口 ↑', -14.2, 2.8, 21.2)
  label('禁止逆行', -14.2, 2.65, 17.2, Math.PI)
  const exitSign = label('出 口', -4, 3.1, 16.65, Math.PI, 3)
  const exitSignLit = label('出 口', -4, 3.1, 16.65, Math.PI, 3, true)
  label('出 口', -4, 3.1, 21.16)
  label('出 口', -0.91, 2.1, 19, Math.PI / 2, 2.2)
  for (const x of [-6.3, -1.7]) solid(x, 18.8, 0.24, 3.5, 1.05, teal)
  solid(-6, 16.2, 0.72, 0.72, 1.08, teal)
  label('回收票箱', -6, 0.65, 15.82, Math.PI, 0.7)
  box(-6, 0.93, 15.82, 0.48, 0.07, 0.03, iron)
  exitWall(layout)
  solid(-1.25, 28.5, 0.2, 19, 0.65, stone)
  for (let z = 20; z <= 38; z++) box(-1.25, 1, z, 0.08, 1, 0.08, iron)
  box(-1.25, 1.46, 29, 0.09, 0.09, 18, iron)
  box(-16.5, -0.042, 30, 30, 0.08, 8, 0x555458)
  for (let x = -30; x < -2; x += 4) box(x, 0.002, 30, 2.4, 0.008, 0.11, ivory)

  solid(-11.3, 5.6, 3.4, 3.2, 2.65, teal)
  box(-13.02, 1.34, 5.6, 0.06, 2.4, 2.7, iron)
  for (const z of [4.7, 6.5]) box(-13.08, 1.34, z, 0.1, 2.2, 0.85, red)
  label('即拍即取', -13.12, 2.7, 5.6, -Math.PI / 2)
  return {
    notice,
    exitSign(lit: boolean) {
      exitSign.visible = !lit
      exitSignLit.visible = lit
    },
  }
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
  const { exitSign, notice } = ticketPlaza(layout)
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
  // The family photo, leaning in the office window whenever it is not in the hand.
  const photo = layout.panel(20.06, 0.87, photoSpot.z, 0.26, 0.2, Math.PI / 2, 160, (ctx, w, h) => {
    for (const [color, left, top, width, height] of [
      ['#eee3cc', 0, 0, 1, 1], ['#b9c0b4', 0.05, 0.06, 0.9, 0.7], ['#a89a74', 0.05, 0.5, 0.9, 0.26],
      ['#5b5c42', 0.05, 0.12, 0.2, 0.64], ['#241d1a', 0.41, 0.36, 0.14, 0.12], ['#d8aa49', 0.37, 0.56, 0.22, 0.2],
    ] as const) {
      ctx.fillStyle = color
      ctx.fillRect(left * w, top * h, width * w, height * h)
    }
  })
  photo.rotation.set(-0.3, Math.PI / 2, 0, 'YXZ')
  const { x } = summitSpot
  const markers = {
    queue: createMarker(queueSpot),
    summit: createMarker(summitSpot, (climbHeight(x + 0.4) - climbHeight(x - 0.4)) / 0.8),
    lamp: createMarker(lampMarkSpot),
    mirror: createMarker(mirrorSpot),
    photo: createMarker(photoSpot),
  }
  group.add(...Object.values(markers))
  const finished = layout.finish()
  const awnings = finished.marks.filter(mark => ['awnings', 'street valance'].includes(mark.name)).map(mark => ({
    ...mark, bright: new T.Color(awningColors.find(c => c.faded === mark.color)!.bright), faded: new T.Color(mark.color),
  }))
  const mixed = new T.Color()
  // 0 as found, 1 as remembered.
  function restoreAwnings(amount: number) {
    for (const { mesh, index, faded, bright } of awnings) {
      mesh.setColorAt(index, mixed.lerpColors(faded, bright, amount))
      mesh.instanceColor!.needsUpdate = true
    }
  }
  return { ...finished, tickets, photo, notice, exitSign, markers, restoreAwnings, beam, ambient }
}
