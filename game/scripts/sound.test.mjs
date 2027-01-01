import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const places = JSON.parse(readFileSync(new URL('../src/clips.json', import.meta.url), 'utf8'))
const file = name => readFileSync(new URL(`../public/assets/${name}.mp3`, import.meta.url))
const loops = ['fair', 'frogs', 'insects', 'leaves', 'wind', 'birds', 'swing']
// Played once, from a file of its own.
const alone = ['laugh']
const clips = Object.entries(places).filter(([name]) => ![...loops, ...alone].includes(name))
// All are at one constant rate, so the size gives the length.
const seconds = (name, rate) => file(name).length * 8 / rate

test('短音：各自分開，前後都有空白，不會連帶放到隔壁的聲音', () => {
  let end = 0
  for (const [name, [from, length]] of clips) {
    assert.ok(from - end > 0.25, name)
    assert.ok(length > 0.15 && length < 2.5, name)
    end = from + length
  }
  assert.ok(end < seconds('effects', 80_000))
})

test('同類短音至少兩種，才不會連續重複', () => {
  for (const kind of ['stone', 'grass', 'mesh', 'paper', 'stuck'])
    assert.ok(clips.filter(([name]) => name.replace(/\d+$/, '') === kind).length > 1, kind)
  for (const name of ['drawer', 'gate', 'hinge', 'creak', 'bolt', 'slam', 'stop', 'knock']) assert.ok(places[name], name)
})

test('循環音：頭尾都有重複的部分，錄音共 1.5 MB 內', () => {
  for (const name of loops) {
    const [from, length] = places[name]
    assert.ok(from >= 0.2 && seconds(name, 56_000) >= from * 2 + length, name)
  }
  for (const name of alone) assert.ok(seconds(name, 48_000) >= places[name][1], name)
  assert.ok([...loops, ...alone, 'effects'].reduce((sum, name) => sum + file(name).length, 0) < 1_500_000)
})
