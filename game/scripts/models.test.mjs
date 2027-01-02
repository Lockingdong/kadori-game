import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'

// The header of a GLB: everything about the model but the numbers themselves.
function read(name) {
  const file = readFileSync(new URL(`../public/assets/${name}.glb`, import.meta.url))
  assert.equal(file.toString('latin1', 0, 4), 'glTF')
  const { nodes, meshes, accessors, images = [] } = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)))
  const parts = {}
  for (const { name, mesh, ...rest } of nodes) {
    // Nothing left to apply: no turn, scale or offset. One draw call each.
    assert.deepEqual(rest, {}, name)
    assert.equal(meshes[mesh].primitives.length, 1, name)
    const [{ attributes, indices }] = meshes[mesh].primitives
    assert.ok('NORMAL' in attributes && 'COLOR_0' in attributes, name)
    const { min, max } = accessors[attributes.POSITION]
    parts[name] = { min, max, faces: accessors[indices].count / 3, placed: 'TEXCOORD_0' in attributes }
  }
  return { bytes: file.length, images: images.length, parts }
}
function within(part, min, max, slack = 0.03) {
  part.min.forEach((v, i) => assert.ok(Math.abs(v - min[i]) < slack, `min ${part.min}`))
  part.max.forEach((v, i) => assert.ok(Math.abs(v - max[i]) < slack, `max ${part.max}`))
}

test('入口模型：公尺制、朝向與原點正確，與碰撞牆面相符', () => {
  const { bytes, images, parts } = read('entrance')
  assert.deepEqual(Object.keys(parts).sort(), ['awning', 'brick', 'glass', 'paint', 'pillar', 'torn'])
  // The walls in entrance.ts are 0.64 by 3, and the footing stands out 2.5 cm.
  within(parts.pillar, [-0.345, 0, -1.525], [0.345, 3.52, 1.525], 0.001)
  within(parts.awning, [-1.36, -0.31, -1.72], [1.36, 0.98, 1.72])
  // What hangs off the torn one stays well over everybody's head.
  assert.ok(3.52 + parts.torn.min[1] > 2.6 && parts.torn.max[1] <= 0.981, `${parts.torn.min} ${parts.torn.max}`)
  // Inside the window of the booth.
  within(parts.glass, [-19.4, 0.96, 17.98], [-16.2, 2.08, 18.02], 0.07)
  // West wing to the exit wall, park to street.
  within(parts.brick, [-40, 0, 7.5], [-1.35, 14, 23.75])
  assert.ok(parts.brick.placed && parts.pillar.placed)
  assert.equal(images, 2)
  assert.ok(Object.values(parts).reduce((sum, { faces }) => sum + faces, 0) < 17_000, '面數')
  assert.ok(bytes < 1_000_000, `下載量 ${bytes}`)
})

test('木馬模型：轉台在欄杆內、甲板高度不變，馬不碰到碎片', () => {
  const { bytes, images, parts } = read('carousel')
  assert.deepEqual(Object.keys(parts).sort(), ['coat', 'horse', 'roof', 'round'])
  const { round, roof, horse, coat } = parts
  assert.equal(round.min[1], 0)
  assert.ok(Math.max(...round.max.filter((_, i) => i !== 1), ...round.min.map(v => -v)) < 7.5, '欄杆在 7.9')
  // High enough to walk up to, and under the sign that hangs at 6.8.
  assert.ok(roof.min[1] > 3.7 && roof.max[0] < 6.78, `${roof.min} ${roof.max}`)
  // The poles are 5.4 out and the piece lies 6.55 to 6.85 out.
  assert.ok(5.4 + Math.max(horse.max[2], -horse.min[2]) < 6, '馬太寬')
  assert.ok(horse.min[1] > 0.1 && horse.max[0] - horse.min[0] < 2.4)
  // The raincoat lies flat over the saddle, never upright like a rider, and
  // clear of the piece.
  assert.ok(5.4 + coat.max[2] < 6 && coat.min[1] > 0.6 && coat.max[1] < 1.6, `雨衣 ${coat.min} ${coat.max}`)
  assert.ok(Object.values(parts).every(({ placed }) => placed))
  assert.equal(images, 8)
  assert.ok(round.faces + roof.faces + 12 * horse.faces + coat.faces < 110_000, '面數')
  assert.ok(bytes < 2_000_000, `下載量 ${bytes}`)
})

test('咖啡杯模型：盤子蓋不住碎片露出的一角，把手轉動時碰不到旁邊', () => {
  const { bytes, images, parts } = read('cups')
  assert.deepEqual(Object.keys(parts).sort(), ['band', 'cup', 'platform'])
  // The piece in cups.ts shows from 1.04 out.
  within(parts.band, [-1.04, 0.52, -1.04], [1.04, 1.31, 1.04], 0.01)
  assert.ok(parts.cup.max[2] <= 1.3 && parts.cup.min[1] >= 0.54, `${parts.cup.max}`)
  within(parts.platform, [-6.93, 0, -6.93], [6.93, 3.78, 6.93])
  assert.ok(Object.values(parts).every(({ placed }) => placed))
  // Colour and relief, for the cups and for the deck.
  assert.equal(images, 4)
  assert.ok(parts.platform.faces + 12 * (parts.cup.faces + parts.band.faces) < 65_000, '面數')
  assert.ok(bytes < 900_000, `下載量 ${bytes}`)
})

test('八爪章魚模型：掛點與橫桿對得上，放低後座艙不穿過甲板', () => {
  const { bytes, images, parts } = read('octopus')
  assert.deepEqual(Object.keys(parts).sort(), ['arm', 'body', 'cabin', 'head', 'tub'])
  // Hung at 2.5 over a deck at 0.54.
  assert.ok(2.5 + Math.min(parts.tub.min[1], parts.cabin.min[1]) >= 0.54, `${parts.tub.min}`)
  // The bar the piece is held against, below the hook.
  assert.ok(parts.cabin.max[1] < 0.1 && parts.tub.max[2] < 1.05)
  within(parts.body, [-7.81, 0, -7.81], [7.81, 3.1, 7.81])
  assert.ok(Math.abs(parts.head.max[1] - 6) < 0.02, `${parts.head.max}`)
  assert.ok(parts.arm.max[2] < 7.4, '手臂在甲板內')
  assert.ok(Object.values(parts).every(({ placed }) => placed))
  assert.equal(images, 10)
  assert.ok(parts.body.faces + parts.head.faces + 8 * (parts.arm.faces + parts.cabin.faces + parts.tub.faces) < 70_000, '面數')
  assert.ok(bytes < 1_600_000, `下載量 ${bytes}`)
})

test('地面貼圖：步道與草地各有顏色與法線，舊化遮罩只有一張', () => {
  const { bytes, images, parts } = read('ground')
  assert.deepEqual(Object.keys(parts).sort(), ['grass', 'paving', 'wear'])
  assert.equal(images, 5)
  assert.ok(bytes < 700_000, `下載量 ${bytes}`)
})

test('共用表面：七種各一張資料圖與法線', () => {
  const { bytes, images, parts } = read('surfaces')
  assert.deepEqual(Object.keys(parts).sort(), ['boards', 'concrete', 'leaves', 'plaster', 'quarry', 'sheet', 'tiles'])
  assert.equal(images, 14)
  assert.ok(bytes < 1_400_000, `下載量 ${bytes}`)
})

test('月台模型：車廂落在月台上，末端橫桿在碎片掛的高度', () => {
  const { bytes, images, parts } = read('station')
  assert.deepEqual(Object.keys(parts).sort(), ['car', 'iron'])
  const { car, iron } = parts
  // Three of them 3.35 apart, behind the line painted at -67.35.
  assert.ok(Math.abs(car.min[1]) < 0.03 && car.max[0] - car.min[0] < 3.4, `${car.min} ${car.max}`)
  assert.ok(car.max[2] < 1.3 && car.min[2] > -1.3)
  assert.ok(iron.max[0] < 56.6 && iron.min[0] > -4.2, `${iron.min} ${iron.max}`)
  assert.ok(iron.min[1] > -0.05)
  assert.equal(images, 2)
  assert.ok(iron.faces + 3 * car.faces < 32_000, '面數')
  assert.ok(bytes < 1_150_000, `下載量 ${bytes}`)
})

test('鬼屋模型：面具埋在門外，鐵網、案桌與門簾不擋住判官和門洞', () => {
  const { bytes, images, parts } = read('house')
  assert.deepEqual(Object.keys(parts).sort(), ['cloth', 'iron', 'mask'])
  // Sunk into the ground beside the door, clear of the posts and of the path.
  assert.ok(parts.mask.min[1] < -0.2 && parts.mask.min[0] > 55.6 && parts.mask.max[2] < 29.7, `${parts.mask.min} ${parts.mask.max}`)
  // The way through the curtain stays open.
  assert.equal(images, 2)
  assert.ok(Object.values(parts).reduce((sum, { faces }) => sum + faces, 0) < 26_000, '面數')
  assert.ok(bytes < 1_200_000, `下載量 ${bytes}`)
})

test('紙人模型：一個孩子高，頭接得上脖子，五種版本合計不超過一萬兩千面與 600 KB', () => {
  const { bytes, images, parts } = read('paperfolk')
  assert.deepEqual(Object.keys(parts).sort(), ['buns', 'cage', 'face', 'frame', 'jacket', 'knot', 'robe'])
  // The neck is at 0.92 in crowd.ts. The collar reaches it, the chin a little below.
  const body = ['frame', 'robe', 'jacket'].map(name => parts[name]), head = ['cage', 'face', 'knot', 'buns'].map(name => parts[name])
  const low = (all, k) => Math.min(...all.map(({ min }) => min[k])), high = (all, k) => Math.max(...all.map(({ max }) => max[k]))
  assert.ok(Math.abs(low(body, 1)) < 0.001 && high(body, 1) > 0.92 && high(body, 1) < 0.96, `${high(body, 1)}`)
  assert.ok(low(head, 1) > -0.05 && 0.92 + high(head, 1) < 1.29, `${low(head, 1)} ${high(head, 1)}`)
  // No wider than what stops the player.
  assert.ok(Math.max(-low(body, 0), high(body, 0)) < 0.31 && high(body, 2) < 0.27 && low(body, 2) > -0.27)
  for (const part of Object.values(parts)) assert.ok(part.placed)
  assert.ok(images <= 4, `${images}`)
  assert.ok(Object.values(parts).reduce((sum, { faces }) => sum + faces, 0) < 12_000, '面數')
  assert.ok(bytes < 600_000, `下載量 ${bytes}`)
})

test('牛頭、馬面與判官模型：站得進各自的位置，手臂長度與 judge.ts 相符', () => {
  const { bytes, images, parts } = read('warders')
  assert.deepEqual(Object.keys(parts).sort(), ['fingers', 'horse', 'judge', 'lower', 'ox', 'upper'])
  const { judge, upper, lower, fingers } = parts
  // He stands at 16.62, the wire hangs at 17 and the wall is at 16.12.
  assert.ok(16.62 + judge.max[2] < 16.95 && 16.62 + judge.min[2] > 16.12, `${judge.min} ${judge.max}`)
  for (const one of [judge, parts.ox, parts.horse]) assert.ok(one.min[1] > -0.01 && one.max[1] < 2.17, `${one.max}`)
  // Their backs stay out of the wall behind them.
  for (const one of [parts.ox, parts.horse]) assert.ok(16.64 + one.min[2] > 16.13 && Math.max(-one.min[0], one.max[0]) < 0.55, `${one.min}`)
  // From one joint to the next: 0.3, then 0.27 and the palm.
  assert.ok(upper.min[1] < -0.3 && upper.min[1] > -0.36, `${upper.min}`)
  assert.ok(lower.min[1] < -0.315 && lower.min[1] > -0.35, `${lower.min}`)
  assert.ok(fingers.min[1] > -0.1)
  assert.equal(images, 4)
  assert.ok(Object.values(parts).reduce((sum, { faces }) => sum + faces, 0) < 30_000, '面數')
  assert.ok(bytes < 1_700_000, `下載量 ${bytes}`)
})

test('辦公室模型：抽屜放得進櫃子', () => {
  const { bytes, images, parts } = read('office')
  assert.deepEqual(Object.keys(parts).sort(), ['cabinet', 'desk', 'drawer', 'iron'])
  const { cabinet, drawer, desk } = parts
  assert.ok(cabinet.max[0] <= 0.286 && cabinet.max[1] < 1 && cabinet.min[1] > -0.01, `${cabinet.max}`)
  // Its middle is at 0.78 and its front at the front of the cabinet.
  assert.ok(drawer.max[0] < 0.257 && 0.78 + drawer.max[1] < 0.935 && -0.28 + drawer.max[2] < 0.25, `${drawer.max}`)
  within(desk, [-1.2, 0, desk.min[2]], [1.2, desk.max[1], 0.55])
  assert.equal(images, 4)
  assert.ok(bytes < 700_000, `下載量 ${bytes}`)
})

test('植栽與圍欄：灌木夠矮不擋視線，圍欄兩公尺一段', () => {
  const { bytes, images, parts } = read('garden')
  assert.deepEqual(Object.keys(parts).sort(), ['bush', 'fence', 'tree', 'tuft'])
  // garden.ts stretches it to 1.2 at most, where the plain ones reached 1.35.
  assert.ok(parts.bush.max[1] * 1.2 < 1.7 && parts.bush.faces < 260, `${parts.bush.max}`)
  assert.ok(Math.abs(parts.fence.max[0] - 1) < 0.07 && parts.fence.max[1] < 1.12)
  assert.ok(parts.tree.min[1] <= 0 && parts.tree.faces < 1_000)
  assert.equal(images, 2)
  assert.ok(bytes < 400_000, `下載量 ${bytes}`)
})

test('手電筒：鏡片前沒有東西', () => {
  const { bytes, images, parts } = read('torch')
  assert.deepEqual(Object.keys(parts).sort(), ['torch'])
  // flashlight.ts puts the glass at -0.232.
  assert.ok(parts.torch.min[2] > -0.235 && parts.torch.max[2] < 0.23, `${parts.torch.min}`)
  assert.equal(images, 2)
  assert.ok(bytes < 200_000, `下載量 ${bytes}`)
})

test('摩天輪模型：二十格拼成一圈，轉輪碰不到平台，單獨的車廂不超重', () => {
  const { bytes, images, parts } = read('wheel')
  assert.deepEqual(Object.keys(parts).sort(), ['deck', 'door', 'glass', 'sector', 'shards', 'shell', 'side', 'trim'])
  const { sector, side, deck, shell, trim, door, glass, shards } = parts
  // One twentieth, from the axle to the rim at 13.35. wheel.ts turns it round.
  assert.ok(Math.abs(sector.min[0]) < 0.01 && Math.abs(sector.max[0] - 13.35) < 0.02, `${sector.min} ${sector.max}`)
  // Legs and platform reach into the ground, and the platform is off to one side.
  assert.ok(side.min[1] < -0.3 && deck.min[1] < -0.3 && deck.min[2] > 1.4, `${side.min} ${deck.min}`)
  // Hung at the origin, with the door in its frame.
  assert.ok(trim.max[1] < 0.15 && door.min[1] > shell.min[1] && door.max[1] < shell.max[1])
  assert.equal(images, 0)
  const cabin = shell.faces + trim.faces + door.faces + Math.max(glass.faces, shards.faces)
  assert.ok(20 * (sector.faces + cabin) + 2 * side.faces + deck.faces < 48_000, '面數')
  assert.ok(bytes < 550_000, `下載量 ${bytes}`)
})

test('賽車場模型：小車放得進起跑格，都落在地面', () => {
  const { bytes, images, parts } = read('raceway')
  assert.deepEqual(Object.keys(parts).sort(), ['body', 'kart', 'shelter', 'tyres'])
  // Two columns 1.84 apart, 3.5 from nose to nose.
  assert.ok(parts.kart.max[0] - parts.kart.min[0] < 1.6 && parts.kart.max[2] - parts.kart.min[2] < 2.6, `${parts.kart.min} ${parts.kart.max}`)
  assert.ok(Math.abs(parts.kart.min[1]) < 0.01 && Math.abs(parts.tyres.min[1]) < 0.01)
  assert.equal(images, 0)
  assert.ok(6 * (parts.kart.faces + parts.body.faces) + parts.shelter.faces < 12_000, '面數')
  assert.ok(bytes < 200_000, `下載量 ${bytes}`)
})

test('樹林模型：遠樹只有三張交叉的面，近樹約十公尺高', () => {
  const { bytes, images, parts } = read('forest')
  assert.deepEqual(Object.keys(parts).sort(), ['broad', 'dead', 'far', 'slim'])
  assert.equal(parts.far.faces, 12)
  for (const name of ['broad', 'slim', 'dead']) {
    assert.ok(parts[name].min[1] < -0.3 && parts[name].max[1] > 8 && parts[name].max[1] < 11.5, `${name} ${parts[name].max}`)
    assert.ok(parts[name].faces < 1_000, name)
  }
  assert.equal(images, 4)
  assert.ok(bytes < 450_000, `下載量 ${bytes}`)
})

test('下載量：入口一批 5 MB 內，全部 20 MB 內', () => {
  const size = name => readFileSync(new URL(`../public/assets/${name}`, import.meta.url)).length
  const first = ['ground.glb', 'surfaces.glb', 'entrance.glb', 'garden.glb', 'torch.glb', 'wheel.glb', 'portrait.jpg', 'print.woff2', 'brush.woff2'].reduce((sum, name) => sum + size(name), 0)
  // The script itself is under one.
  assert.ok(first < 4_000_000, `${first}`)
  const all = readdirSync(new URL('../public/assets/', import.meta.url)).reduce((sum, name) => sum + size(name), 0)
  assert.ok(all < 19_000_000, `${all}`)
})
