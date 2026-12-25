import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { transformWithOxc } from 'vite'

const file = new URL('../src/objective.ts', import.meta.url)
const { code } = await transformWithOxc(readFileSync(file, 'utf8'), 'objective.ts', { sourcemap: false })
const { bindObjective } = await import('data:text/javascript,' + encodeURIComponent(code))

function playing() {
  const element = { textContent: '', shown: false, classList: { toggle(_, on) { element.shown = on } } }
  globalThis.document = { querySelector: () => element }
  const show = bindObjective()
  let nudges = 0
  const run = (title, seconds) => {
    for (let i = 0; i < seconds * 10; i++) show({ title, detail: '' }, 0.1, () => `提示${++nudges}`)
    return element.shown && element.textContent
  }
  return run
}

test('目標：出現 6 秒，60 秒沒進展再提醒一次', () => {
  const run = playing()
  assert.equal(run('找', 5), '找')
  assert.equal(run('找', 10), false)
  assert.equal(run('找', 48), '找')
  assert.equal(run('找', 10), false)
})

test('卡關：3 分鐘沒進展才給明確提示，之後每 3 分鐘重算一次，有進展就重來', () => {
  const run = playing()
  assert.equal(run('找', 179), false)
  assert.equal(run('找', 3), '提示1')
  assert.equal(run('找', 10), false)
  assert.equal(run('找', 170), '提示2')
  assert.equal(run('下一個', 1), '下一個')
  assert.equal(run('下一個', 100), false)
})
