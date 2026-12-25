import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { transformWithOxc } from 'vite'

async function load(name) {
  const { code } = await transformWithOxc(readFileSync(new URL(`../src/${name}.ts`, import.meta.url), 'utf8'), name + '.ts', { sourcemap: false })
  return import('data:text/javascript,' + encodeURIComponent(code))
}
const { Turntable, half } = await load('turntable')
const { Steps } = await load('steps')
const dt = 1 / 60
const run = (table, seconds) => { for (let t = 0; t < seconds; t += dt) table.step(dt) }

test('按住推半圈才拿得到，中途放開不倒退', () => {
  const table = new Turntable()
  table.pressed = true
  run(table, 3)
  table.pressed = false
  run(table, 3)
  const kept = table.angle
  assert.ok(kept > 0 && kept < half && table.speed === 0)
  assert.equal(table.take(), false)
  run(table, 3)
  assert.equal(table.angle, kept)
  table.pressed = true
  run(table, 10)
  assert.equal(table.state, 'ready')
  assert.equal(table.angle, half)
  run(table, 5)
  assert.equal(table.angle, half)
})

test('拿走碎片後停一下，自己再轉剛好一圈，只發生一次', () => {
  const table = new Turntable()
  table.pressed = true
  run(table, 12)
  assert.equal(table.take(), true)
  run(table, 1)
  assert.equal(table.angle, half)
  let before = table.angle
  for (let t = 0; t < 25; t += dt) {
    table.step(dt)
    assert.ok(table.angle >= before - 1e-9)
    assert.ok(table.angle - before < 0.6 * dt)
    before = table.angle
  }
  assert.equal(table.state, 'still')
  assert.ok(Math.abs(table.angle - 3 * half) < 1e-9)
  assert.equal(table.take(), false)
})

test('腳步跟著實際走的距離，停下時補一步，之後安靜', () => {
  const steps = new Steps()
  const count = (seconds, speed, running = false) => {
    const beats = []
    for (let i = 0; i < Math.round(seconds / dt); i++) {
      const beat = steps.step(speed * dt, dt, running)
      if (beat) beats.push(beat)
    }
    return beats
  }
  const walk = count(10, 1.6)
  assert.ok(walk.length >= 23 && walk.length <= 25, String(walk.length))
  assert.ok(Math.abs(walk.at(-1) - 0.425) < 0.01)
  assert.ok(count(1, 0).length <= 1)
  assert.equal(count(5, 0).length, 0)
  assert.ok(count(10, 2.7, true).length > walk.length)
})
