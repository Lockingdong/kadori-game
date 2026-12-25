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
  assert.deepEqual(Object.keys(parts).sort(), ['awning', 'brick', 'paint', 'pillar'])
  // The walls in entrance.ts are 0.64 by 3, and the footing stands out 2.5 cm.
  within(parts.pillar, [-0.345, 0, -1.525], [0.345, 3.52, 1.525], 0.001)
  within(parts.awning, [-1.36, -0.31, -1.72], [1.36, 0.98, 1.72])
  // West wing to the exit wall, park to street.
  within(parts.brick, [-40, 0, 7.5], [-1.35, 14, 23.75])
  assert.ok(parts.brick.placed && parts.pillar.placed)
  assert.equal(images, 2)
  assert.ok(Object.values(parts).reduce((sum, { faces }) => sum + faces, 0) < 12_000, '面數')
  assert.ok(bytes < 650_000, `下載量 ${bytes}`)
})

test('木馬模型：轉台在欄杆內、甲板高度不變，馬不碰到碎片', () => {
  const { bytes, images, parts } = read('carousel')
  assert.deepEqual(Object.keys(parts).sort(), ['horse', 'roof', 'round'])
  const { round, roof, horse } = parts
  assert.equal(round.min[1], 0)
  assert.ok(Math.max(...round.max.filter((_, i) => i !== 1), ...round.min.map(v => -v)) < 7.5, '欄杆在 7.9')
  // High enough to walk up to, and under the sign that hangs at 6.8.
  assert.ok(roof.min[1] > 3.7 && roof.max[0] < 6.78, `${roof.min} ${roof.max}`)
  // The poles are 5.4 out and the piece lies 6.55 to 6.85 out.
  assert.ok(5.4 + Math.max(horse.max[2], -horse.min[2]) < 6, '馬太寬')
  assert.ok(horse.min[1] > 0.1 && horse.max[0] - horse.min[0] < 2.4)
  assert.ok(Object.values(parts).every(({ placed }) => placed))
  assert.equal(images, 6)
  assert.ok(round.faces + roof.faces + 12 * horse.faces < 110_000, '面數')
  assert.ok(bytes < 1_700_000, `下載量 ${bytes}`)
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

test('共用表面：六種各一張資料圖與法線', () => {
  const { bytes, images, parts } = read('surfaces')
  assert.deepEqual(Object.keys(parts).sort(), ['boards', 'concrete', 'leaves', 'plaster', 'sheet', 'tiles'])
  assert.equal(images, 12)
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

test('鬼屋模型：人偶在鐵網後面，手臂長度與 dummy.ts 相符', () => {
  const { bytes, images, parts } = read('house')
  assert.deepEqual(Object.keys(parts).sort(), ['blank', 'body', 'cloth', 'fingers', 'iron', 'lower', 'mask', 'shroud', 'upper'])
  // It stands at 16.62, the wire hangs at 17 and the wall is at 16.12.
  assert.ok(16.62 + parts.body.max[2] < 16.95 && 16.62 + parts.body.min[2] > 16.12, `${parts.body.min} ${parts.body.max}`)
  assert.ok(parts.body.max[1] < 2.17)
  // From one joint to the next: 0.3, then 0.27 and the palm.
  assert.ok(parts.upper.min[1] < -0.3 && parts.upper.min[1] > -0.36)
  assert.ok(parts.lower.min[1] < -0.315 && parts.lower.min[1] > -0.35)
  assert.ok(parts.fingers.min[1] > -0.1)
  // Sunk into the ground beside the door, clear of the posts and of the path.
  assert.ok(parts.mask.min[1] < -0.2 && parts.mask.min[0] > 55.6 && parts.mask.max[2] < 29.7, `${parts.mask.min} ${parts.mask.max}`)
  // Fits on the neck of the others, under the ceiling.
  assert.ok(1.78 + parts.blank.max[1] < 2.2 && parts.shroud.min[1] > 0.2 && parts.shroud.max[1] < 2.2)
  // The way through the curtain stays open.
  assert.equal(images, 4)
  assert.ok(Object.values(parts).reduce((sum, { faces }) => sum + faces, 0) < 32_000, '面數')
  assert.ok(bytes < 1_500_000, `下載量 ${bytes}`)
})

test('辦公室模型：抽屜放得進櫃子，鏡框不蓋住鏡面也不碰到布', () => {
  const { bytes, images, parts } = read('office')
  assert.deepEqual(Object.keys(parts).sort(), ['cabinet', 'desk', 'drawer', 'frame', 'iron'])
  const { cabinet, drawer, frame, desk } = parts
  assert.ok(cabinet.max[0] <= 0.286 && cabinet.max[1] < 1 && cabinet.min[1] > -0.01, `${cabinet.max}`)
  // Its middle is at 0.78 and its front at the front of the cabinet.
  assert.ok(drawer.max[0] < 0.257 && 0.78 + drawer.max[1] < 0.935 && -0.28 + drawer.max[2] < 0.25, `${drawer.max}`)
  assert.ok(frame.max[0] > 0.7 && frame.max[0] < 0.73 && frame.max[1] < 1.08, `${frame.max}`)
  // The sheet hangs 8 cm out.
  assert.ok(frame.min[2] > -0.07, `${frame.min}`)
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

test('手與手電筒：鏡片前沒有東西，兩者共用一張圖', () => {
  const { bytes, images, parts } = read('hand')
  assert.deepEqual(Object.keys(parts).sort(), ['hand', 'torch'])
  // flashlight.ts puts the glass at -0.232.
  assert.ok(parts.torch.min[2] > -0.235 && parts.torch.max[2] < 0.23, `${parts.torch.min}`)
  assert.ok(parts.hand.min[2] > -0.06, '手指不碰燈頭')
  assert.equal(images, 2)
  assert.ok(bytes < 550_000, `下載量 ${bytes}`)
})

test('下載量：入口一批 5 MB 內，全部 20 MB 內', () => {
  const size = name => readFileSync(new URL(`../public/assets/${name}`, import.meta.url)).length
  const first = ['ground.glb', 'surfaces.glb', 'entrance.glb', 'garden.glb', 'hand.glb', 'portrait.jpg', 'print.woff2', 'brush.woff2'].reduce((sum, name) => sum + size(name), 0)
  // The script itself is under one.
  assert.ok(first < 4_000_000, `${first}`)
  const all = readdirSync(new URL('../public/assets/', import.meta.url)).reduce((sum, name) => sum + size(name), 0)
  assert.ok(all < 19_000_000, `${all}`)
})
