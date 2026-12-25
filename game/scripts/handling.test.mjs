import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { transformWithOxc } from 'vite'

const { code } = await transformWithOxc(readFileSync(new URL('../src/handling.ts', import.meta.url), 'utf8'), 'handling.ts', { sourcemap: false })
const { Effort, Fall, Swing, swingPeriod } = await import('data:text/javascript,' + encodeURIComponent(code))
const dt = 1 / 60
const run = (thing, seconds) => { let ends = 0; for (let t = 0; t < seconds; t += dt) ends += Number(!!thing.step(dt)); return ends }

test('按住才動，放開停住不倒退，到底就固定', () => {
  const work = new Effort(3)
  run(work, 2)
  assert.equal(work.share, 0)
  work.pressed = true
  run(work, 1.2)
  work.pressed = false
  run(work, 1)
  const kept = work.share
  assert.ok(kept > 0.1 && kept < 0.8 && work.speed === 0)
  run(work, 5)
  assert.equal(work.share, kept)
  work.pressed = true
  run(work, 5)
  assert.ok(work.done && !work.pressed && work.speed === 0)
  assert.equal(work.step(dt), false)
})

test('座艙在碰到之前一直晃，碰到後很快停住，不再晃', () => {
  const swing = new Swing()
  assert.ok(Math.abs(run(swing, swingPeriod * 10) - 20) <= 1)
  assert.equal(swing.touched, false)
  swing.touch()
  assert.equal(run(swing, 1), 0)
  assert.equal(swing.angle, 0)
  assert.equal(run(swing, 60), 0)
  assert.equal(swing.angle, 0)
  const taken = new Swing()
  taken.rest()
  assert.equal(run(taken, 20), 0)
  assert.equal(taken.angle, 0)
})

test('手先鬆開才垂下，只碰一次，之後不再動', () => {
  const fall = new Fall()
  run(fall, 0.3)
  assert.ok(fall.grip < 1 && fall.lift === 1)
  assert.equal(run(fall, 6), 1)
  assert.ok(fall.resting && fall.lift === 0)
  assert.equal(run(fall, 20), 0)
  assert.equal(fall.lift, 0)
  const taken = new Fall()
  taken.rest()
  assert.equal(run(taken, 5), 0)
  assert.equal(taken.lift, 0)
})
