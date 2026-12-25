import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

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
