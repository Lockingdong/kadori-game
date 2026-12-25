import * as T from 'three'
import { cabinet } from './drawer'
import { armShape, loose } from './octopus'
import { glass, litByLamp } from './lantern'
import { weather } from './signwork'
import { climbHeight, climbZ, deck, onClimb } from './coaster'
import { blue, condemned, gold, green, iron, ivory, paving, red, stone, teal, type Greybox } from './greybox'

// park-overview.png viewed from the south. +x is right, -z runs uphill.
// Entry, the two middle rides, the front right octopus and the haunted
// facade are on different rows. Yaw zero looks north.
const east = -Math.PI / 2, west = Math.PI / 2, south = Math.PI
// Walking near one sets the pause menu's safe point. Reloading instead uses
// resumePoint() in progress.ts, which refers to these names.
// The train stands in the station, nose to the climb.
export const cars = [23.9, 27.25, 30.6]
export const checkpoints = [
  { name: '售票亭', x: -15, z: 16, yaw: 0, pitch: -0.23, reach: 2.8 },
  { name: '旋轉木馬', x: 19, z: -5, yaw: -0.4, pitch: 0.1, reach: 5.5 },
  { name: '咖啡杯', x: 52, z: -9, yaw: 0, pitch: -0.1, reach: 4 },
  { name: '八爪章魚', x: 77, z: 2, yaw: -Math.PI / 2, pitch: -0.1, reach: 4 },
  { name: '出口', x: -4, z: 14, yaw: Math.PI, pitch: -0.06, reach: 4.4 },
  { name: '月台', x: 28.5, z: -65, yaw: -1.05, pitch: 0, reach: 4 },
  { name: '鬼屋', x: 52, z: 34, yaw: 0, pitch: 0.16, reach: 6.5 },
  { name: '失物招領', x: 60, z: 18.3, yaw: 0, pitch: 0, reach: 2.2 },
  { name: '辦公室', x: 25.5, z: 20.5, yaw: 1.8, pitch: 0, reach: 2.8 },
]

// Playable elevation changes on the public ramp west of the platform, the
// red-railed stairs on its south edge and the mesh climb to the east.
const rampStart = -4, deckWest = 22, deckSouth = -62, foot = -42
export function floorHeight(x: number, z: number) {
  if (x >= deckWest && x <= 34 && z >= -72 && z <= deckSouth) return deck
  if (onClimb(x, z)) return climbHeight(x)
  if (x >= rampStart && x < deckWest && z >= -67 && z <= -63)
    return deck * (x - rampStart) / (deckWest - rampStart)
  if (x >= 26 && x <= 31 && z > deckSouth && z <= foot)
    return deck * (foot - z) / (foot - deckSouth)
  return 0
}

function station({ box, solid, label, sign, walls, surface, mark }: Greybox) {
  // Railings close every exposed edge but leave both approaches flush.
  surface('concrete', () => box(28, deck / 2, -67, 12, deck, 10, stone))
  const run = deckWest - rampStart
  surface('concrete', () => {
    box((deckWest + rampStart) / 2, deck / 2 - 0.05, -65,
      Math.hypot(run, deck), 0.1, 4, stone).rotation.z = Math.atan(deck / run)
  })
  for (const z of [-67, -63]) {
    walls.push({ x: (deckWest + rampStart) / 2, z, width: run, depth: 0.16 })
    mark('station', () => {
      box((deckWest + rampStart) / 2, deck / 2 + 1, z,
        Math.hypot(run, deck), 0.12, 0.12, teal).rotation.z = Math.atan(deck / run)
      for (let x = rampStart; x <= deckWest; x += 3.25) {
        const h = floorHeight(x, z) + 1
        box(x, h / 2, z, 0.12, h, 0.12, iron)
      }
    })
  }
  surface('sheet', () => {
    solid(28, -72, 12, 0.2, deck + 1, 0x3f5a5c)
    solid(22, -69.5, 0.2, 5, deck + 1, 0x3f5a5c)
    solid(22, -62.5, 0.2, 1, deck + 1, 0x3f5a5c)
    // The east side opens onto the climb in front of the train.
    solid(34, climbZ - 1.9, 0.2, 2.2, deck + 1, 0x3f5a5c)
    solid(34, climbZ + 3.9, 0.2, 6.2, deck + 1, 0x3f5a5c)
    solid(24, deckSouth, 4, 0.2, deck + 1, 0x3f5a5c)
    solid(32.5, deckSouth, 3, 0.2, deck + 1, 0x3f5a5c)
  })
  // Red train and the station's striped shelter, just below the hillside.
  mark('station', () => {
    for (const x of [23, 33]) for (const z of [-71, -62.2]) solid(x, z, 0.22, 0.22, deck + 4.2, teal)
  })
  surface('sheet', () => {
    for (let i = 0; i < 14; i++) box(20.85 + i * 1.1, deck + 4.25, -67, 1.1, 0.25, 11, i % 3 ? teal : red)
  })
  mark('station', () => {
    for (const x of cars) {
      solid(x, -69, 3.25, 2.5, deck + 1.05, red)
      box(x - 1, deck + 1.32, -69, 0.45, 0.65, 2.2, iron)
      box(x, deck + 0.79, -67.72, 3.25, 0.13, 0.06, gold)
    }
    for (const z of [-66.3, -63.7]) box(21.8, deck + 3.3, z, 0.09, 1.75, 0.09, iron)
    box(28.5, deck + 3.45, -62.2, 0.12, 1.5, 0.12, iron)
    box(33.8, deck + 1.2, -65, 0.12, 0.6, 0.12, iron)
  })
  label('雲霄飛車', 21.8, deck + 2.5, -65, east, 3.4)
  label('月 台', 28.5, deck + 3.4, -62)
  label('鬼屋 →', 33.8, deck + 1.8, -65, east)
  const steps = 32, length = foot - deckSouth
  for (let i = 0; i < steps; i++) {
    const z = deckSouth + (i + 0.5) * length / steps
    const h = floorHeight(28.5, z)
    surface('concrete', () => box(28.5, h / 2, z, 5, h, length / steps, stone))
  }
  for (const x of [26, 31]) {
    walls.push({ x, z: (deckSouth + foot) / 2, width: 0.16, depth: length })
    mark('station', () => {
      box(x, deck / 2 + 1, (deckSouth + foot) / 2,
        0.16, 0.16, Math.hypot(length, deck), red).rotation.x = Math.atan(deck / length)
      for (let z = deckSouth; z <= foot; z += 2.5) {
        const h = floorHeight(x, z) + 1
        box(x, h / 2, z, 0.12, h, 0.12, red)
      }
    })
  }
  label('鬼屋 ↑', 28.5, deck + 2.5, -62.2, south)
  sign('← 鬼屋', 27, -38, south)
}

// Domed octopus on the east turntable. Eight curled arms each hold a car.
function octopus({ group, box, cylinder, ball, label, mark }: Greybox, cx: number, cz: number) {
  mark('octopus', () => {
    cylinder(cx, 2, cz, 1.15, 3, red)
    cylinder(cx, 3.8, cz, 2.06, 0.9, blue)
    ball(cx, 4.2, cz, 1.96, 1.8, ivory)
  })
  const arms = new T.InstancedMesh(armShape(),
    litByLamp(new T.MeshLambertMaterial({ color: ivory })), 8)
  arms.name = 'octopus'
  const pose = new T.Object3D()
  for (let i = 0; i < 8; i++) {
    const angle = (i + 0.5) * Math.PI / 4
    const sin = Math.sin(angle), cos = Math.cos(angle)
    pose.position.set(cx, 0, cz)
    pose.rotation.y = angle
    // octopus.ts builds the one that moves.
    pose.scale.setScalar(i === loose ? 0 : 1)
    pose.updateMatrix()
    arms.setMatrixAt(i, pose.matrix)
    if (i === loose) continue
    const color = [blue, gold, ivory, green][i % 4]
    mark('octopus', () => {
      box(cx + 5.9 * sin, 1.8, cz + 5.9 * cos, 0.12, 1.2, 0.12, iron)
      ball(cx + 5.9 * sin, 1.05, cz + 5.9 * cos, 1.05, 0.62, color)
      box(cx + 6.5 * sin, 1.6, cz + 6.5 * cos, 1.35, 0.75, 0.2, color).rotation.y = angle
    })
  }
  group.add(arms)
  label('八爪章魚', cx - 1.3, 2.35, cz, east)
}

function clearing(layout: Greybox) {
  const { walls, cylinder, box, label, mark, paved } = layout
  // A shared paved clearing, with round collision following the turntables.
  for (const [cx, cz, radius] of [[25, -18, 7.4], [52, -19, 6.9], [88, 2, 7.8]]) {
    walls.push({ x: cx, z: cz, radius })
    mark('ground', () => cylinder(cx, -0.05, cz, radius + 4.4, 0.1, paving))
    paved('path', cx, cz, radius + 4.4)
    const deck = () => {
      cylinder(cx, 0.22, cz, radius, 0.44, iron)
      cylinder(cx, 0.48, cz, radius - 0.15, 0.12, stone)
      cylinder(cx, 1.6, cz, 0.85, 2.2, teal)
    }
    mark(cx === 25 ? 'carousel' : cx === 52 ? 'cups' : 'octopus', deck)
  }
  octopus(layout, 88, 2)
  // Carousel and teacups.
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6
    const sin = Math.sin(angle), cos = Math.cos(angle)
    const x = 25 + 5.4 * sin, z = -18 + 5.4 * cos
    mark('carousel', () => {
      box(x, 2.35, z, 0.08, 3.75, 0.08, gold)
      box(x, 1.4, z, 1.5, 0.55, 0.48, ivory).rotation.y = angle
      box(x + 0.65 * cos, 1.83, z - 0.65 * sin, 0.42, 0.78, 0.4, ivory)
      for (const offset of [-0.44, 0.44])
        box(x + offset * cos, 1, z - offset * sin, 0.16, 0.67, 0.3, ivory)
    })
    // cups.ts builds the one that moves.
    if (!i) continue
    const r = i % 2 ? 3.3 : 5.5
    const cupX = 52 + r * sin, cupZ = -19 + r * cos
    mark('cups', () => {
      cylinder(cupX, 1, cupZ, 1.04, 1, [teal, ivory, red][i % 3])
      cylinder(cupX, 1.53, cupZ, 1.1, 0.12, gold)
      cylinder(cupX, 1.6, cupZ, 0.86, 0.05, iron)
      const turned = i * 2.4
      box(cupX + 1.14 * Math.sin(turned), 1.05, cupZ + 1.14 * Math.cos(turned), 0.1, 0.4, 0.26, gold).rotation.y = turned
    })
  }
  // The roof goes round with the poles that hold it.
  mark('carousel', () => {
    cylinder(25, 4.1, -18, 6.6, 0.6, red)
    for (let i = 0; i < 24; i++) {
      const a = i * Math.PI / 12
      box(25 + 6.5 * Math.sin(a), 4.1, -18 + 6.5 * Math.cos(a), 1.72, 0.65, 0.25,
        i % 2 ? red : ivory).rotation.y = a
    }
    for (let i = 0; i < 6; i++) cylinder(25, 4.55 + i * 0.4, -18, 6.55 - i, 0.42, i % 2 ? red : ivory)
    cylinder(25, 7, -18, 0.35, 0.8, gold)
  })
  label('旋轉木馬', 25, 4.1, -11.2)
  label('咖啡杯', 52, 2.45, -18)
}

function hauntedHouse({ box, solid, label, panel, cylinder, ball, walls, surface, mark }: Greybox) {
  // South-facing entrance. From the straight hall turn right to lost
  // property, pass the curtain, then head west behind the partition.
  const brick = 0x823e38, trim = 0x51434a
  surface('sheet', () => {
    solid(45, 21.5, 10, 11, 5.4, brick)
    solid(61, 23.5, 14, 7, 5.4, brick)
    solid(68, 19.5, 0.25, 15, 5.4, brick)
    solid(54, 12, 28, 0.25, 5.4, brick)
    box(54, 5.45, 19.5, 28.6, 0.25, 15.6, trim)
  })
  surface('boards', () => {
    solid(52, 16, 24, 0.25, 5.4, trim)
    box(54, 3.25, 19.5, 28, 0.15, 15, iron)
    box(52, 4.25, 27, 4.2, 2.3, 0.25, brick)
    for (const z of [26.8, 24, 21.2]) {
      box(52, 2.93, z, 4, 0.25, 0.24, trim)
      for (const x of [50.1, 53.9]) solid(x, z, 0.2, 0.24, 3, trim)
    }
    // The hall is lined with boards on both sides.
    for (const x of [50.02, 53.98]) box(x, 1.6, 23.4, 0.05, 3.3, 7, trim)
    // So are the rooms behind it.
    box(50.02, 1.6, 17.9, 0.05, 3.3, 3.9, trim)
    box(45, 1.6, 15.98, 10, 3.3, 0.05, trim)
    box(61, 1.6, 19.98, 14, 3.3, 0.05, trim)
    box(67.86, 1.6, 16, 0.05, 3.3, 8, trim)
    box(54, 1.6, 12.14, 28, 3.3, 0.05, trim)
  })
  surface('tiles', () => box(54, -0.03, 19.5, 28, 0.1, 15, 0x8d7a70))
  // A mask and low marquee mark the front even from the outer path.
  mark('house', () => {
    box(50.5, 4.7, 27.3, 4.8, 3.4, 0.55, ivory)
    for (const side of [-1, 1]) {
      box(50.5 + side, 4.8, 27.64, 1.1, 0.38, 0.2, iron).rotation.z = side * 0.28
      solid(52 + side * 3.4, 29.2, 0.16, 0.16, 2.85, iron)
      box(52 + side * 1.8, 3.12, 28.1, 3.8, 0.24, 3, gold).rotation.z = -side * 0.18
    }
  })
  label('鬼 屋', 52, 3, 29.65, 0, 3.2)
  label('鬼屋 →', 55.55, 2.22, 28.9, west)
  surface('boards', () => solid(59, 19.45, 3.2, 1.1, 0.85, teal))
  label('失物招領 →', 52, 1.72, 16.25)
  label('失物招領', 58.6, 2.5, 19.92, south, 2.2)
  box(58.6, 1.5, 19.96, 1.9, 1.08, 0.06, 0x5d4636)
  panel(58.6, 1.5, 19.92, 1.8, 0.98, south, 400, (ctx, w, h) => {
    ctx.fillStyle = '#e9dcbb'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#7d2a21'
    ctx.fillRect(0, 0, w, 26)
    ctx.textAlign = 'center'
    ctx.fillStyle = '#2b2620'
    ctx.font = 'bold 84px serif'
    ctx.fillText('遺失物', w / 2, 128)
    ctx.fillText('請洽員工辦公室', w / 2, 232, w * 0.92)
    ctx.font = '40px serif'
    ctx.fillText('走失兒童協尋資料由員工辦公室保管。', w / 2, 330, w * 0.92)
    weather(ctx, w, h, 71, 0.15)
  })
  // Behind the wire a dummy stands with its nose to one square, under an old
  // lampshade that has had no power for years.
  walls.push({ x: 59, z: 16.55, width: 4, depth: 0.86 })
  // The wire is cut open where it holds out a hand. dummy.ts builds the arms.
  mark('house', () => {
    const wire = (x: number, y: number, w: number, h: number) => box(x, y, 17, w, h, 0.018, iron)
    for (let i = 0; i <= 20; i++) {
      const x = 57 + i * 0.2
      if (i !== 17) wire(x, 1.1, 0.018, 2.2)
      else for (const [low, high] of [[0, 0.93], [1.66, 2.2]]) wire(x, (low + high) / 2, 0.018, high - low)
    }
    for (let i = 0; i <= 11; i++) {
      const y = 0.1 + i * 0.2
      if (i < 5 || i > 7) wire(59, y, 4, 0.018)
      else for (const [from, to] of [[57, 60.23], [60.57, 61]]) wire((from + to) / 2, y, to - from, 0.018)
    }
    for (const x of [57, 61]) box(x, 1.1, 16.56, 0.07, 2.2, 0.86, iron)
    box(59, 2.2, 16.56, 4.05, 0.07, 0.9, iron)
    box(60, 0.62, 16.62, 0.46, 1.24, 0.28, 0x77736b)
    box(60, 1.42, 16.62, 0.62, 0.62, 0.3, 0x858075)
    cylinder(60, 1.78, 16.64, 0.07, 0.16, 0xa39a86)
    ball(60, 1.96, 16.72, 0.15, 0.19, 0xb0a78f)
    box(60, 1.95, 16.9, 0.05, 0.07, 0.16, 0xb0a78f)
    box(60, 2.85, 16.9, 0.03, 0.65, 0.03, iron)
    cylinder(60, 2.46, 16.9, 0.2, 0.2, 0x8f8a78)
  })
  // A loose flat across the hall.
  surface('boards', () => solid(62.3, 19.3, 0.08, 1.45, 2.5, 0x5a4a3d))
  mark('house', () => {
    for (const x of [64.45, 67.55]) {
      solid(x, 16, 0.95, 0.24, 3, red)
      for (const fold of [-0.34, 0, 0.34]) box(x + fold, 1.48, 16.15, 0.14, 2.85, 0.09, 0xb23a36)
    }
  })
  label('員工通道', 65.6, 2.4, 12.22, 0, 1.4)
  label('← 辦公室', 65.6, 1.9, 12.22, 0, 1.4)
  // The board that used to close this off, taken down this afternoon.
  walls.push({ x: 67.05, z: 12.4, width: 1.4, depth: 0.5 })
  box(67.05, 1.08, 12.4, 1.4, 2.15, 0.06, 0x7a5f45).rotation.x = -0.12
  panel(67.05, 1.08, 12.436, 1.34, 2.1, 0, 420, (ctx, w, h) => {
    condemned(ctx, w, h, '#74593f')
    weather(ctx, w, h, 72, 0.6)
  }).rotation.x = -0.12

  // The low annex links the back passage to the office north doorway.
  surface('plaster', () => {
    solid(31.75, 12, 16.5, 0.25, 3.3, 0x7f7a6c)
    solid(33.75, 16, 12.5, 0.25, 3.3, 0x7f7a6c)
    solid(23.5, 14.5, 0.25, 5, 3.3, 0x7f7a6c)
    solid(27.5, 16.5, 0.25, 1, 3.3, 0x7f7a6c)
  })
  surface('tiles', () => box(31.75, -0.03, 14.5, 16.5, 0.1, 5, 0x8d7a70))
  surface('sheet', () => box(31.75, 3.3, 14.5, 16.5, 0.2, 5, iron))
  label('← 辦公室', 23.7, 1.8, 14, west)
}

function office({ box, solid, label, walls, surface, mark }: Greybox) {
  const wall = 0xa89f88
  surface('tiles', () => box(24.5, -0.03, 21, 9, 0.1, 8, 0x9a8b70))
  surface('plaster', () => {
    solid(22.25, 17, 4.5, 0.2, 3.5, wall)
    solid(28.25, 17, 1.5, 0.2, 3.5, wall)
    solid(29, 21, 0.2, 8, 3.5, wall)
    solid(24.5, 25, 9, 0.2, 3.5, wall)
    // Child-height west window facing the entrance, separate from the side door.
    solid(20, 19.75, 0.2, 5.5, 0.77, wall)
    box(20, 2.85, 19.75, 0.2, 1.3, 5.5, wall)
    for (const z of [17.25, 22.25, 24.75]) solid(20, z, 0.2, 0.5, 3.5, wall)
    box(20, 3, 23.5, 0.2, 1, 2, wall)
    // Green up to the waist, as offices were painted.
    const low = 0x6c8272
    box(24.5, 0.5, 24.894, 8.8, 1.1, 0.012, low)
    box(28.894, 0.5, 21, 0.012, 1.1, 7.8, low)
    box(22.3, 0.5, 17.106, 4.4, 1.1, 0.012, low)
    box(28.25, 0.5, 17.106, 1.3, 1.1, 0.012, low)
  })
  surface('sheet', () => box(24.5, 3.55, 21, 9.6, 0.2, 8.6, iron))
  mark('office', () => solid(22.7, 18.4, 2.4, 1.1, 0.8, gold))
  // Its chair, and a rack along the far wall.
  walls.push({ x: 22.8, z: 17.65, width: 0.5, depth: 0.5 }, { x: 28.67, z: 20.1, width: 0.42, depth: 2.5 })
  // The frame of the mirror. Keeps faces off the glass and feet off the sheet.
  walls.push({ x: glass.x, z: 24.6, width: glass.width + 0.2, depth: 0.6 })
  mark('office', () => {
    for (const dx of [-1, 1]) box(glass.x + dx * (glass.width / 2 + 0.04), glass.y, glass.z, 0.09, glass.height + 0.17, 0.1, gold)
    for (const dy of [-1, 1]) box(glass.x, glass.y + dy * (glass.height / 2 + 0.04), glass.z, glass.width + 0.17, 0.09, 0.1, gold)
    // Filing cabinet with room left in front for the drawer. drawer.ts builds that.
    const { x, z, width, height, depth } = cabinet, steel = 0x5d6862
    walls.push({ x, z: z - 0.17, width, depth: depth + 0.34 })
    box(x, 0.31, z, width, 0.62, depth, steel)
    box(x, height - 0.02, z, width, 0.05, depth, steel)
    box(x, 0.78, z + depth / 2 - 0.02, width, 0.36, 0.04, steel)
    for (const side of [-1, 1]) box(x + side * (width / 2 - 0.012), 0.78, z, 0.024, 0.36, depth, steel)
    box(x, 0.46, z - depth / 2 - 0.01, 0.5, 0.27, 0.02, 0x6f7a74)
    box(x, 0.17, z - depth / 2 - 0.01, 0.5, 0.27, 0.02, 0x6f7a74)
    for (const y of [0.49, 0.2]) box(x, y, z - depth / 2 - 0.035, 0.16, 0.025, 0.035, iron)
  })
  label('員工辦公室', 25.5, 2.62, 16.85, south)
  label('回入口', 20.2, 2.87, 23.5, west)
}

// Low planted islands frame the paths and break direct cross-park views, while
// keeping the office-window-to-entrance and exit-to-wheel corridors clear.
export const islands = [
  [-1, 2, 7.2], [2, -32, 5.5], [16, -35, 5.2], [30, 5, 4.8], [52, 4, 4.2],
  [65, -26, 4.5], [80, -28, 6.5], [98, -28, 5.5], [84, 20, 4], [16, 29.5, 3],
  [34, 28, 2.5], [-22, -8, 6.5], [-27, -26, 7.5], [-26, 6, 5.2],
  [98, 28, 7.5], [108, 12, 6.5], [108, -8, 6],
].map(([x, z, r]) => ({ x, z, r, tall: r > 4.5 && (x < -18 || x > 95) }))
// A continuous fence steps back around the station. The wheel, raceway and
// coaster beyond it are silhouettes, not walkable parts of C01.
export const fences = [
  [38, 38, 148, 0], [-36, -1, 0, 78], [112, -1, 0, 78], [-24, -40, 24, 0], [75, -40, 74, 0], [-12, -57, 0, 34],
  // Meet both platform corners, so nobody walks under the climb.
  [38, -51, 0, 22], [36, -62, 4, 0], [34, -73, 0, 2], [11, -74, 46, 0],
].map(([x, z, wide, deep]) => ({ x, z, wide, deep }))

function paths({ path, sign, box, walls, foliage, mark, surface }: Greybox) {
  // Left fork past the entrance. Continue uphill for the platform,
  // or turn into the clearing and follow its nearer branch to the exit.
  path(4.6, [-15, 12], [-15, 4], [-11, -9], [-8, -20], [-7, -38], [-7, -56], [-6, -65], [-4, -65])
  path(4.8, [-9, -18], [3, -18], [13, -15], [17, -7], [25, -4], [39, -5], [58, -5], [75, -8], [98, -14])
  path(4.8, [19, -7], [13, 1], [6, 9], [0, 13], [-4, 14], [-4, 18])
  path(4, [20, 23.5], [12, 23.5], [7, 21.5], [4, 17], [-3, 14])
  sign('木馬 →', -5.5, -21.5)
  sign('月台 ↑', -10.8, -21)
  sign('月台 →', -8, -68)
  sign('出口 ↑', 11.5, -0.5, south - 0.65)
  sign('出口 →', 8, 17.5, south)
  sign('月台 →', 3, -21, west)
  // Stairs come out behind the carousel, then pass between the rides.
  // Follow the east side of the haunted house to its front porch.
  path(4.6, [28.5, -42], [35, -35], [38.5, -24], [38.5, -12], [39, -5])
  path(4.8, [60, -5], [68, 2], [72, 13], [72.5, 26], [67, 33], [52, 33.5], [36, 33],
    [21, 34], [9, 33], [6, 28], [6.5, 21.5])
  path(4, [52, 34], [52, 27])
  sign('鬼屋 ↑', 41.5, -25, south)
  sign('← 鬼屋', 39, -1.5, south)
  sign('鬼屋 →', 64, -6.6, east)
  sign('鬼屋 ↑', 69.5, 16, south)
  sign('鬼屋 →', 72.5, 30.5, south)
  // Optional east wander past the octopus, bounded by overgrown edges.
  path(4, [66, 32], [86, 28], [100, 18], [102, 2], [96, -13])
  path(4, [72, 13], [82, 16], [92, 15])

  mark('garden', () => {
    for (const { x, z, r, tall } of islands) {
      walls.push({ x, z, radius: r })
      foliage(x, 0, z, r, 1.35, 0x394c3b)
      if (tall) foliage(x, 2, z, r * 0.85, 5.2, 0x31463a)
      for (let i = 0; i < 7; i++) {
        const a = i * 2 * Math.PI / 7
        foliage(x + r * 0.67 * Math.cos(a), 0.18, z + r * 0.67 * Math.sin(a), r * 0.38,
          0.74 + i % 3 * 0.16, [0x546041, 0x495b41, 0x5c6948][i % 3])
      }
    }
    for (const { x, z, wide, deep } of fences) box(x, 0.7, z, wide || 0.12, 0.6, deep || 0.12, iron)
  })
  surface('concrete', () => {
    for (const { x, z, wide, deep } of fences) {
      walls.push({ x, z, width: wide || 0.25, depth: deep || 0.25 })
      box(x, 0.17, z, wide || 0.25, 0.5, deep || 0.25, stone)
    }
  })
}

export function buildRoute(layout: Greybox) {
  paths(layout)
  clearing(layout)
  station(layout)
  hauntedHouse(layout)
  office(layout)
}
