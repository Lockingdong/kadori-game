import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { transformWithOxc } from 'vite'

async function load(name) {
  const { code } = await transformWithOxc(readFileSync(new URL(`../src/${name}.ts`, import.meta.url), 'utf8'), name + '.ts', { sourcemap: false })
  return import('data:text/javascript,' + encodeURIComponent(code))
}
const { drawLoop, heardAfter, loopSeconds, openAt, windAfter } = await load('ambience')
const { Steps, Straggler } = await load('steps')
const dt = 1 / 60

test('每片剛好少一層環境聲，五片後只剩變弱的風', () => {
  for (let found = 1; found <= 5; found++) {
    assert.equal(heardAfter(found).length, heardAfter(found - 1).length - 1)
    assert.ok(heardAfter(found).every(name => heardAfter(found - 1).includes(name)))
    assert.ok(windAfter(found) < windAfter(found - 1))
  }
  assert.equal(heardAfter(5).length, 0)
  assert.ok(windAfter(5) > 0.4)
  assert.equal(heardAfter(6).length + windAfter(6), 0)
  assert.equal(openAt(55.6, -69, 16.2).life, 0)
  assert.equal(openAt(-15, 16, 1.18).life, 1)
})

test('循環音頭尾安靜，不會爆音', () => {
  for (const name of ['frogs', 'insects', 'cord', 'birds']) {
    const out = new Float32Array(8000 * loopSeconds)
    drawLoop(name, out, 8000)
    assert.equal(out[0], 0)
    assert.equal(out.at(-1), 0)
    assert.ok(out.some(v => Math.abs(v) > 0.1) && out.every(v => Math.abs(v) < 2))
  }
})

test('第五座之後第一次停下多一步，只有一次', () => {
  const steps = new Steps(), extra = new Straggler()
  const run = (seconds, speed) => {
    let times = 0
    for (let t = 0; t < seconds; t += dt) times += Number(extra.step(steps.step(speed * dt, dt, false), steps.still, 0.5))
    return times
  }
  assert.equal(run(5, 1.6) + run(3, 0), 0)
  extra.arm()
  // Not while standing where the piece was, on the move, or in a short break.
  assert.equal(run(3, 0), 0)
  assert.equal(run(5, 1.6), 0)
  assert.equal(run(0.4, 0), 0)
  assert.equal(run(2, 1.6), 0)
  assert.equal(run(0.6, 0), 0)
  assert.equal(run(2, 0), 1)
  assert.equal(run(5, 1.6) + run(5, 0), 0)
})
