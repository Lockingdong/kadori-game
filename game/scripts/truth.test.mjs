import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { transformWithOxc } from 'vite'

const file = new URL('../src/truth.ts', import.meta.url)
const { code } = await transformWithOxc(readFileSync(file, 'utf8'), 'truth.ts', { sourcemap: false })
const { Truth, beats } = await import('data:text/javascript,' + encodeURIComponent(code))

function start(again) {
  const log = []
  const truth = new Truth({
    ticket: () => log.push('ticket'), clank: () => log.push('clank'), done: again => log.push(again ? 'again' : 'done'),
  })
  truth.start(again)
  const run = seconds => { for (let i = 0; i < Math.round(seconds * 20); i++) truth.step(0.05) }
  return { truth, log, run }
}
const shown = truth => truth.lines.filter(line => line.level > 0.3).map(line => line.text)

test('依序出現時刻、年份與年齡、開場、照片與手、鏡子、家書末句，金屬聲只在最後一次', () => {
  const { truth, log, run } = start()
  run(2)
  assert.deepEqual(shown(truth), ['翌日 04:52'])
  run(4)
  assert.deepEqual(shown(truth), ['民國 79 年（1990 年）', '8 歲'])
  run(3)
  assert.deepEqual(shown(truth), ['民國 79 年（1990 年）', '8 歲', '2005 年，台中大空 · 23:00'])
  run(8)
  assert.deepEqual([truth.photo, truth.arm, truth.closer], [1, 1, 1])
  run(4)
  assert.deepEqual([truth.photo, truth.arm], [0, 1])
  run(5)
  assert.ok(truth.mirror)
  assert.deepEqual(log, [])
  run(12)
  assert.deepEqual(shown(truth), ['你可以不用再等了。'])
  assert.deepEqual(log, ['ticket'])
  run(10)
  assert.equal(truth.active, false)
  assert.equal(truth.dark, 0)
  assert.deepEqual(log, ['ticket', 'clank', 'done'])
})

test('任何時刻略過都直接到結尾，仍聽見一次金屬聲', () => {
  for (let at = 0; at < beats.end; at += 0.5) {
    const { truth, log, run } = start()
    run(at)
    const could = truth.skippable
    assert.equal(truth.skip(), could)
    if (!could) continue
    assert.deepEqual([shown(truth).length, truth.photo, truth.arm, truth.mirror], [0, 0, 0, false])
    run(3)
    assert.equal(truth.active, false)
    assert.deepEqual(log.filter(event => event !== 'ticket'), ['clank', 'done'])
  }
})

test('從物品冊重看不再開門', () => {
  const { log, run } = start(true)
  run(50)
  assert.deepEqual(log, ['ticket', 'again'])
})
