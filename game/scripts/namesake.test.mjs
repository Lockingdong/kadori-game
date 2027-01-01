// What plays by itself after the last piece, in the order of docs/story-outline.md.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { transformWithOxc } from 'vite'

const read = name => readFileSync(new URL(`../src/${name}.ts`, import.meta.url), 'utf8')
const load = async name => import('data:text/javascript,' + encodeURIComponent((await transformWithOxc(read(name), name + '.ts', { sourcemap: false })).code))
const { beats, namesake, saying } = await load('namesake')
const { glyphs, nameAt } = await load('sheet')

test('先看完整啟事，再停在姓名，翻過票背才說話，最後自己收起', () => {
  const at = time => namesake(time)
  assert.deepEqual(at(0), { near: 0, ticket: 0, turn: 0, shown: 1, over: false })
  // Two seconds and more on the name alone.
  assert.equal(at(beats.ticket - 2).near, 1)
  assert.equal(at(beats.ticket).ticket, 0)
  assert.equal(at(beats.turn).ticket, 1)
  assert.equal(at(beats.turn).turn, 0)
  // Both names can be read for a moment before anything is said.
  assert.equal(at(beats.said - 1).turn, 1)
  assert.equal(saying, '……我？')
  assert.ok(beats.away - beats.said > 2)
  assert.equal(at(beats.away).shown, 1)
  assert.deepEqual(at(beats.over), { near: 1, ticket: 1, turn: 1, shown: 0, over: true })
  assert.ok(beats.over < 15, '沒有按鍵可按，不能太久')
})

test('鏡頭停在「小宇」兩個字的正中間', () => {
  const name = glyphs.filter(({ text, part }) => part === 'office' && '小宇'.includes(text))
  assert.equal(name.map(({ text }) => text).join(''), '小宇')
  assert.ok(Math.abs((name[0].x + name[1].x) / 2 - nameAt.x) < 1)
  assert.equal(name[0].y, nameAt.y)
})
