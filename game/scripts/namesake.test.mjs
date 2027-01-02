// What plays by itself after the last piece, in the order of docs/story-outline.md.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { transformWithOxc } from 'vite'

const read = name => readFileSync(new URL(`../src/${name}.ts`, import.meta.url), 'utf8')
const load = async name => import('data:text/javascript,' + encodeURIComponent((await transformWithOxc(read(name), name + '.ts', { sourcemap: false })).code))
const { beats, namesake, wordsIn } = await load('namesake')
const { dateAt, glyphs, nameAt } = await load('sheet')

test('先看完整啟事，再對姓名、對日期，最後停在照片與年齡，自己收起', () => {
  const at = time => namesake(time)
  assert.deepEqual(at(0), { near: 0, ticket: 0, turn: 0, date: 0, age: 0, shown: 1, over: false })
  // Two seconds and more on the name alone.
  assert.equal(at(beats.ticket - 2).near, 1)
  assert.equal(at(beats.turn).ticket, 1)
  // Both names can be read for a moment before anything is said.
  assert.equal(at(beats.said - 1).turn, 1)
  assert.ok(beats.date - beats.said > 2)
  // Then both dates, for as long.
  assert.equal(at(beats.date).date, 0)
  assert.equal(at(beats.age - 2).date, 1)
  assert.equal(at(beats.age).age, 0)
  assert.equal(at(beats.still).age, 1)
  assert.ok(beats.away - beats.still > 3)
  assert.equal(at(beats.away).shown, 1)
  assert.deepEqual(at(beats.over), { near: 1, ticket: 1, turn: 1, date: 1, age: 1, shown: 0, over: true })
  assert.ok(beats.over < 22, '沒有按鍵可按，不能太久')
})

test('兩句話分開說，對日期時不說話', () => {
  const said = [0, beats.ticket, beats.said, beats.date, beats.still, beats.over].map(time => wordsIn(time, '姓名：小宇'))
  assert.deepEqual(said, ['姓名：小宇', '', '……我？', '', '可是……\n我還是八歲。', '可是……\n我還是八歲。'])
})

test('走失日期就是票上的日期，年份寫在門內看得到的公告上', () => {
  const day = glyphs.filter(({ part, x }) => part === 'climb' && x === dateAt.x)
  assert.equal(day.map(({ text }) => text).join(''), '民國79年8月12日')
  assert.ok(Math.abs((day[0].y + day.at(-1).y) / 2 - dateAt.y) < 1)
  assert.match(read('ticket'), /fillText\('79\.8\.12'/)
  assert.match(read('entrance'), /'施工期間', '民國九十四年'/)
})

test('鏡頭停在「小宇」兩個字的正中間', () => {
  const name = glyphs.filter(({ text, part }) => part === 'office' && '小宇'.includes(text))
  assert.equal(name.map(({ text }) => text).join(''), '小宇')
  assert.ok(Math.abs((name[0].x + name[1].x) / 2 - nameAt.x) < 1)
  assert.equal(name[0].y, nameAt.y)
})
