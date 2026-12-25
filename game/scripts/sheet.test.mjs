import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { transformWithOxc } from 'vite'

const { code } = await transformWithOxc(readFileSync(new URL('../src/sheet.ts', import.meta.url), 'utf8'), 'sheet.ts', { sourcemap: false })
const { footer, glyphs, outlines, photo, sheet } = await import('data:text/javascript,' + encodeURIComponent(code))
const area = points => Math.abs(points.reduce((sum, [x, y], i) => {
  const [nx, ny] = points[(i + 1) % points.length]
  return sum + x * ny - nx * y
}, 0)) / 2
const inside = ([x, y], points) => points.reduce((hit, [ax, ay], i) => {
  const [bx, by] = points[(i + 1) % points.length]
  return (ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax ? !hit : hit
}, false)
const corners = (x, y, half) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => [x + sx * half, y + sy * half])

test('七片剛好拼滿整張，不重疊也沒有縫', () => {
  assert.equal(Object.keys(outlines).length, 7)
  const total = Object.values(outlines).reduce((sum, points) => sum + area(points), 0)
  assert.ok(Math.abs(total - sheet.width * sheet.height) < 1e-3, String(total))
  for (let x = 7; x < sheet.width; x += 23) for (let y = 7; y < sheet.height; y += 23)
    assert.equal(Object.values(outlines).filter(points => inside([x, y], points)).length, 1)
})

test('每個字都完整落在自己那一片，姓名與照片只在最後一片', () => {
  for (const { text, x, y, size, part } of glyphs) {
    if (!part) continue
    for (const corner of corners(x, y, size * 0.45)) assert.ok(inside(corner, outlines[part]), `${text} ${part}`)
  }
  const { x, y, width, height } = photo
  for (const corner of [[x, y], [x + width, y], [x, y + height], [x + width, y + height]]) assert.ok(inside(corner, outlines.office))
  const words = part => glyphs.filter(glyph => glyph.part === part).map(({ text }) => text).join('')
  assert.equal(words('office'), '姓名：小宇')
  assert.equal(words('first'), '尋人在本園遊玩時走失，')
  assert.equal(words('climb'), '走失日期：民國79年8月12日')
  assert.equal(words('carousel'), '年齡：8歲')
  assert.equal(words('cups'), '身高：約120公分')
  assert.equal(words('octopus') + words('house'), '走失時獨自一人，最後出現在出口附近。')
})

test('底部那行字分散在五座設施的碎片上', () => {
  const line = glyphs.filter(({ part }) => !part)
  assert.equal(line.map(({ text }) => text).join(''), footer)
  const parts = new Set(line.map(({ x, y }) => Object.keys(outlines).find(part => inside([x, y], outlines[part]))))
  assert.deepEqual([...parts].sort(), ['carousel', 'climb', 'cups', 'house', 'octopus'])
})
