import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { transformWithOxc } from 'vite'

const file = new URL('../src/clock.ts', import.meta.url)
const { code } = await transformWithOxc(readFileSync(file, 'utf8'), 'clock.ts', { sourcemap: false })
const { Clock } = await import('data:text/javascript,' + encodeURIComponent(code))

function start(hour) {
  const log = []
  const clock = new Clock({
    set: look => log.push('set ' + look), go: (look, seconds) => log.push(`${look} ${seconds}`),
  }, on => log.push(on ? 'quiet' : 'wind'))
  clock.load({ hour })
  const run = (seconds, hour, ending = '', busy = false) => {
    for (let i = 0; i < Math.round(seconds * 10); i++) clock.step(0.1, { hour }, ending, busy)
  }
  return { clock, log, run }
}

test('開場與讀檔顯示當時時段，約 4 秒後消失', () => {
  const { clock, log, run } = start('23:00')
  assert.equal(clock.text, '2005 年，台中大空 · 23:00')
  run(4.1, '23:00')
  assert.equal(clock.text, '')
  assert.deepEqual(log, ['wind', 'set night'])
  assert.equal(start('03:00').clock.text, '翌日 03:00')
  assert.deepEqual(start('05:55').log, ['wind', 'set morning'])
})

test('其他字幕結束後才顯示，期間又到新時段只顯示最新的', () => {
  const { clock, run } = start('23:00')
  run(5, '00:00', '', true)
  assert.equal(clock.text, '')
  run(5, '01:00', '', true)
  assert.equal(clock.text, '')
  run(0.1, '01:00')
  assert.equal(clock.text, '翌日 01:00')
})

test('04:52 停留 6 秒再到 05:00 並開始天亮，讀檔不重播', () => {
  const { clock, log, run } = start('04:00')
  run(5, '04:00')
  log.length = 0
  run(0.1, '05:00')
  assert.equal(clock.text, '翌日 04:52')
  assert.ok(clock.holding)
  run(5.8, '05:00')
  assert.ok(clock.holding)
  assert.deepEqual(log, ['quiet'])
  run(0.4, '05:00')
  assert.equal(clock.holding, false)
  assert.equal(clock.text, '翌日 05:00')
  assert.deepEqual(log, ['quiet', 'wind', 'dawn 20'])
  const loaded = start('05:00')
  assert.equal(loaded.clock.text, '翌日 05:00')
  assert.equal(loaded.clock.holding, false)
})

test('投票與坐下都到 06:00，只有穿門才有晨光，重載回 05:55', () => {
  for (const [endings, looks] of [[['leaving', 'left'], ['day 5', 'sunrise 5']], [['seated'], ['day 5']]]) {
    const { clock, log, run } = start('05:55')
    run(5, '05:55')
    log.length = 0
    for (const ending of endings) {
      run(0.1, '05:55', ending)
      assert.equal(clock.text, '翌日 06:00')
    }
    assert.deepEqual(log, looks)
    clock.load({ hour: '05:55' })
    assert.equal(clock.text, '翌日 05:55')
    assert.equal(log.at(-1), 'set morning')
  }
})
