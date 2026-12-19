import { gold, iron, ivory, paving, red, stone, teal, type Greybox } from './greybox'

// park-overview.png viewed from the south. +x is right, -z runs uphill.
// Entry, the two middle rides, the front right spinner and the haunted
// facade are on different rows. Yaw zero looks north.
const east = -Math.PI / 2, west = Math.PI / 2, south = Math.PI
export const checkpoints = [
  { name: '售票亭', x: -15, z: 16, yaw: 0, pitch: -0.23, reach: 2.8 },
  { name: '排隊線', x: -15, z: 10, yaw: 0, pitch: 0, reach: 2.35 },
  { name: '旋轉木馬', x: 14, z: 0.7, yaw: -0.4, pitch: 0.1, reach: 5.3 },
  { name: '出口與長椅', x: -4, z: 14, yaw: Math.PI, pitch: -0.06, reach: 4.4 },
  { name: '月台', x: 22.5, z: -45, yaw: -1.05, pitch: 0, reach: 4 },
  { name: '鬼屋', x: 38, z: 30.5, yaw: 0, pitch: 0.16, reach: 6.5 },
  { name: '布幕前', x: 49.4, z: 15, yaw: -0.9, pitch: 0.08, reach: 2 },
  { name: '辦公室', x: 17.5, z: 17.5, yaw: 1.8, pitch: 0, reach: 2.8 },
  { name: '回程入口', x: 6.5, z: 20.5, yaw: 1.9, pitch: 0, reach: 2.6 },
]

// The only changes in playable elevation are the public ramp west of
// the platform and the red-railed stairs on its south edge.
const deck = 3, rampStart = 1, deckWest = 16, deckSouth = -42, foot = -30
export function floorHeight(x: number, z: number) {
  if (x >= deckWest && x <= 28 && z >= -52 && z <= deckSouth) return deck
  if (x >= rampStart && x < deckWest && z >= -47 && z <= -43)
    return deck * (x - rampStart) / (deckWest - rampStart)
  if (x >= 20 && x <= 25 && z > deckSouth && z <= foot)
    return deck * (foot - z) / (foot - deckSouth)
  return 0
}

function station({ box, solid, label, sign, walls }: Greybox) {
  // Railings close every exposed edge but leave both approaches flush.
  box(22, deck / 2, -47, 12, deck, 10, stone)
  const run = deckWest - rampStart
  box((deckWest + rampStart) / 2, deck / 2 - 0.05, -45,
    Math.hypot(run, deck), 0.1, 4, stone).rotation.z = Math.atan(deck / run)
  for (const z of [-47, -43]) {
    walls.push({ x: 8.5, z, width: run, depth: 0.16 })
    box(8.5, deck / 2 + 1, z, Math.hypot(run, deck), 0.12, 0.12, teal).rotation.z = Math.atan(deck / run)
    for (let x = 1; x <= 16; x += 3) {
      const h = floorHeight(x, z) + 1
      box(x, h / 2, z, 0.12, h, 0.12, iron)
    }
  }
  solid(22, -52, 12, 0.2, deck + 1, iron)
  solid(16, -49.5, 0.2, 5, deck + 1, iron)
  solid(16, -42.5, 0.2, 1, deck + 1, iron)
  solid(28, -47, 0.2, 10, deck + 1, iron)
  solid(18, deckSouth, 4, 0.2, deck + 1, iron)
  solid(26.5, deckSouth, 3, 0.2, deck + 1, iron)
  // Red train and the station's striped shelter, just below the hillside.
  for (const x of [17, 27]) for (const z of [-51, -42.2]) solid(x, z, 0.22, 0.22, 7.2, teal)
  for (let i = 0; i < 14; i++) box(14.85 + i * 1.1, 7.25, -47, 1.1, 0.25, 11, i % 3 ? teal : red)
  for (const x of [18.5, 22, 25.5]) {
    solid(x, -49, 3.25, 2.5, deck + 1.05, red)
    box(x - 1, deck + 1.32, -49, 0.45, 0.65, 2.2, iron)
    box(x, deck + 0.79, -47.72, 3.25, 0.13, 0.06, gold)
  }
  for (const z of [-46.3, -43.7]) box(15.8, 6.3, z, 0.09, 1.75, 0.09, iron)
  box(22.5, 6.45, -42.2, 0.12, 1.5, 0.12, iron)
  box(27.8, 4.2, -45, 0.12, 0.6, 0.12, iron)
  label('雲霄飛車', 15.8, 5.5, -45, east, 3.4)
  label('月 台', 22.5, 6.4, -42)
  label('鬼屋 →', 27.8, 4.8, -45, east)
  const steps = 20, length = foot - deckSouth
  for (let i = 0; i < steps; i++) {
    const z = deckSouth + (i + 0.5) * length / steps
    const h = floorHeight(22.5, z)
    box(22.5, h / 2, z, 5, h, length / steps, stone)
  }
  for (const x of [20, 25]) {
    walls.push({ x, z: -36, width: 0.16, depth: length })
    box(x, deck / 2 + 1, -36, 0.16, 0.16, Math.hypot(length, deck), red).rotation.x = Math.atan(deck / length)
    for (let z = deckSouth; z <= foot; z += 2) {
      const h = floorHeight(x, z) + 1
      box(x, h / 2, z, 0.12, h, 0.12, red)
    }
  }
  label('鬼屋 ↑', 22.5, 5.5, -42.2, south)
  sign('← 鬼屋', 21, -26, south)
}

function clearing({ walls, cylinder, box, label }: Greybox) {
  // A shared paved clearing, with round collision following the turntables.
  for (const [cx, cz, radius] of [[19, -11, 7.4], [38, -12, 6.9], [68, 5, 7.8]]) {
    walls.push({ x: cx, z: cz, radius })
    cylinder(cx, -0.05, cz, radius + 4.2, 0.1, paving)
    cylinder(cx, 0.22, cz, radius, 0.44, iron)
    cylinder(cx, 0.48, cz, radius - 0.15, 0.12, stone)
    cylinder(cx, 1.6, cz, 0.85, 2.2, teal)
  }
  // Carousel, teacups and the radial arms of the low spinner.
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6
    const sin = Math.sin(angle), cos = Math.cos(angle)
    const x = 19 + 5.4 * sin, z = -11 + 5.4 * cos
    box(x, 2.35, z, 0.08, 3.75, 0.08, gold)
    box(x, 1.4, z, 1.5, 0.55, 0.48, ivory).rotation.y = angle
    box(x + 0.65 * cos, 1.83, z - 0.65 * sin, 0.42, 0.78, 0.4, ivory)
    for (const offset of [-0.44, 0.44])
      box(x + offset * cos, 1, z - offset * sin, 0.16, 0.67, 0.3, ivory)
    const r = i % 2 ? 3.3 : 5.5
    const cupX = 38 + r * sin, cupZ = -12 + r * cos
    cylinder(cupX, 1, cupZ, 1.04, 1, [teal, ivory, red][i % 3])
    cylinder(cupX, 1.53, cupZ, 1.1, 0.12, gold)
    cylinder(cupX, 1.6, cupZ, 0.86, 0.05, iron)
    box(68 + 3 * sin, 1.48, 5 + 3 * cos, 0.2, 0.22, 6, teal).rotation.set(0.15, angle, 0, 'YXZ')
    box(68 + 6 * sin, 1, 5 + 6 * cos, 1.4, 1, 2.15, i % 2 ? red : gold).rotation.y = angle
  }
  cylinder(19, 4.1, -11, 6.6, 0.6, red)
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12
    box(19 + 6.5 * Math.sin(a), 4.1, -11 + 6.5 * Math.cos(a), 1.72, 0.65, 0.25,
      i % 2 ? red : ivory).rotation.y = a
  }
  for (let i = 0; i < 6; i++) cylinder(19, 4.55 + i * 0.4, -11, 6.55 - i, 0.42, i % 2 ? red : ivory)
  cylinder(19, 7, -11, 0.35, 0.8, gold)
  label('旋轉木馬', 19, 4.1, -4.2)
  label('咖啡杯', 38, 2.45, -11)
  label('飛天轉盤', 67, 2.45, 5, east)
}

function hauntedHouse({ box, solid, label }: Greybox) {
  // South-facing entrance. From the straight hall turn right to lost
  // property, pass the curtain, then head west behind the partition.
  const brick = 0x823e38, trim = 0x51434a
  solid(31, 18.5, 10, 11, 5.4, brick)
  solid(47, 20.5, 14, 7, 5.4, brick)
  solid(54, 16.5, 0.25, 15, 5.4, brick)
  solid(40, 9, 28, 0.25, 5.4, brick)
  solid(38, 13, 24, 0.25, 5.4, trim)
  box(40, -0.03, 16.5, 28, 0.1, 15, 0x735f5a)
  box(40, 5.45, 16.5, 28.6, 0.25, 15.6, trim)
  box(40, 3.25, 16.5, 28, 0.15, 15, iron)
  box(38, 4.25, 24, 4.2, 2.3, 0.25, brick)
  for (const z of [23.8, 21, 18.2]) {
    box(38, 2.93, z, 4, 0.25, 0.24, trim)
    for (const x of [36.1, 39.9]) solid(x, z, 0.2, 0.24, 3, trim)
  }
  // A mask and low marquee mark the front even from the outer path.
  box(36.5, 4.7, 24.3, 4.8, 3.4, 0.55, ivory)
  for (const side of [-1, 1]) {
    box(36.5 + side, 4.8, 24.64, 1.1, 0.38, 0.2, iron).rotation.z = side * 0.28
    solid(38 + side * 3.4, 26.2, 0.16, 0.16, 2.85, iron)
    box(38 + side * 1.8, 3.12, 25.1, 3.8, 0.24, 3, gold).rotation.z = -side * 0.18
  }
  label('鬼 屋', 38, 3, 26.65, 0, 3.2)
  label('鬼屋 →', 41.55, 2.22, 25.9, west)
  solid(45, 16.45, 3.2, 1.1, 0.85, teal)
  label('失物招領 →', 38, 1.72, 13.25)
  label('失物招領', 45, 1.85, 16.92, south)
  box(53.8, 1.5, 15.15, 0.12, 2.45, 2.8, 0x8da5a7)
  for (const x of [50.45, 53.55]) {
    solid(x, 13, 0.95, 0.24, 3, red)
    for (const fold of [-0.34, 0, 0.34]) box(x + fold, 1.48, 13.15, 0.14, 2.85, 0.09, 0xb23a36)
  }
  label('員工通道', 52, 2.72, 13)
  label('← 辦公室', 52, 1.8, 9.22)

  // The low annex links the back passage to the hut in the reference.
  solid(20.75, 9, 10.5, 0.25, 3.3, trim)
  solid(22.75, 13, 6.5, 0.25, 3.3, trim)
  solid(15.5, 11.5, 0.25, 5, 3.3, trim)
  solid(19.5, 13.5, 0.25, 1, 3.3, trim)
  box(20.75, -0.03, 11.5, 10.5, 0.1, 5, 0x735f5a)
  box(20.75, 3.3, 11.5, 10.5, 0.2, 5, iron)
  label('← 辦公室', 15.7, 1.8, 11, west)
}

function office({ box, solid, label }: Greybox) {
  box(16.5, -0.03, 18, 9, 0.1, 8, 0x98775b)
  solid(13.75, 14, 3.5, 0.2, 3.5, stone)
  solid(20.25, 14, 1.5, 0.2, 3.5, stone)
  solid(21, 18, 0.2, 8, 3.5, stone)
  solid(16.5, 22, 9, 0.2, 3.5, stone)
  // Child-height west window, separate from the walkable side door.
  solid(12, 16.75, 0.2, 5.5, 0.77, stone)
  box(12, 2.85, 16.75, 0.2, 1.3, 5.5, stone)
  for (const z of [14.25, 19.25, 21.75]) solid(12, z, 0.2, 0.5, 3.5, stone)
  box(12, 3, 20.5, 0.2, 1, 2, stone)
  box(16.5, 3.55, 18, 9.6, 0.2, 8.6, iron)
  solid(14.7, 15.4, 2.4, 1.1, 0.8, gold)
  box(19.75, 1.5, 21.83, 1.4, 1.8, 0.05, ivory)
  label('員工辦公室', 17.5, 2.62, 13.85, south)
  label('回入口', 12.2, 2.87, 20.5, west)
}

function paths({ path, sign, solid, walls, foliage }: Greybox) {
  // Left fork by the photo booth. Continue uphill for the platform,
  // or turn into the clearing and follow its nearer branch to the exit.
  path(4.6, [-15, 12], [-15, 5], [-11, -6], [-8, -13], [-6, -26], [-5, -40], [-2, -45], [1, -45])
  path(4.8, [-9, -13], [1, -13], [8, -11], [12, -4], [19, -1], [30, -2], [46, -2], [58, -5], [82, -14])
  path(4.8, [14, -4], [10, 2], [4, 10], [0, 13], [-4, 14], [-4, 18])
  path(4, [12, 20.5], [6.5, 20.5], [1.5, 20.5], [1, 16], [-3, 14])
  sign('木馬 →', -6, -16)
  sign('月台 ↑', -10.7, -15.5)
  sign('月台 →', -5, -47.5)
  sign('出口 ↑', 8.2, 0.6, south - 0.65)
  sign('出口 →', 4.9, 16, south)
  sign('月台 →', 2, -15.7, west)
  // Stairs come out behind the carousel, then pass between the rides.
  // Follow the east side of the haunted house to its front porch.
  path(4.6, [22.5, -30], [27, -26], [28.8, -19], [28.6, -9], [29.5, -2])
  path(4.8, [48, -2], [54, 2], [57, 11], [57.5, 22], [53, 28], [38, 28.5], [26, 28],
    [14, 30.5], [5, 30], [0.5, 27], [0.5, 20])
  path(4, [38, 29], [38, 24])
  sign('鬼屋 ↑', 31.4, -19.5, south)
  sign('← 鬼屋', 29, 1.1, south)
  sign('鬼屋 →', 51, -3.6, east)
  sign('鬼屋 ↑', 54.8, 14, south)
  sign('鬼屋 →', 58, 26, south)
  // Outer loop past the spinner and the small east kiosk.
  path(4, [49, 28.5], [70, 25], [85, 18], [89, 4], [82, -14], [98, -15], [109, -19], [111, -25])
  path(4, [74, 0], [83, 3], [91, 5], [103, 0], [104, -12], [106, -17])
  path(4, [66, 13], [72, 19], [81, 21])
  solid(110, -9, 5, 5, 4, stone)

  // Low planted islands frame the paths without making the open ground
  // between attractions an invisible barrier.
  for (const [x, z, r] of [
    [-1, 1, 7], [0, -24, 4], [11, -27, 4.8], [23, 5, 3.4], [39, 5.4, 3.1],
    [49, -16, 3], [61, -16, 6], [76, -21, 4.5], [98, -7, 5], [81, 12, 4.8],
    [64, 19, 4.2], [9, 25.7, 3.2], [25, 24, 2], [-20, -6, 5.5],
    [-25, -18, 6.8], [-25, 4, 4.8], [95, 24, 8], [105, 11, 7], [75, 32, 4],
  ]) {
    walls.push({ x, z, radius: r })
    foliage(x, 0, z, r, 1.3, 0x394c3b)
    if (r > 4 && (x < -16 || x > 90)) foliage(x, 2, z, r * 0.85, 5, 0x31463a)
    for (let i = 0; i < 7; i++) {
      const a = i * 2 * Math.PI / 7
      foliage(x + r * 0.67 * Math.cos(a), 0.18, z + r * 0.67 * Math.sin(a), r * 0.38,
        0.74 + i % 3 * 0.16, [0x546041, 0x495b41, 0x5c6948][i % 3])
    }
  }
  // A continuous fence steps back around the station. The wheel, raceway
  // and coaster beyond it are silhouettes, not walkable parts of C01.
  solid(41, 34, 146, 0.25, 1, iron)
  solid(-32, 4, 0.25, 60, 1, iron)
  solid(114, 4, 0.25, 60, 1, iron)
  solid(-21, -26, 22, 0.25, 1, iron)
  solid(72.5, -26, 83, 0.25, 1, iron)
  for (const x of [-10, 31]) solid(x, -39, 0.25, 26, 1, iron)
  solid(10.5, -52, 41, 0.25, 1, iron)
}

export function buildRoute(layout: Greybox) {
  paths(layout)
  clearing(layout)
  station(layout)
  hauntedHouse(layout)
  office(layout)
}
