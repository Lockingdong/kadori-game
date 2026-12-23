import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { transformWithOxc } from 'vite'

const file = new URL('../src/progress.ts', import.meta.url)
const { code } = await transformWithOxc(readFileSync(file, 'utf8'), 'progress.ts', { sourcemap: false })
const {
  advance, canRetry, clues, goalOf, itemsOf, newProgress, recordClue, recordRetry, resumePoint, stages, visit, worldOf,
} = await import('data:text/javascript,' + encodeURIComponent(code))

// Every stage reached in order, with the clues gathered where they belong.
function at(stage) {
  const progress = newProgress()
  while (progress.stage !== stage) {
    if (progress.stage === 'mirror') for (const clue of clues) recordClue(progress, clue)
    else assert.ok(advance(progress, stages[stages.indexOf(progress.stage) + 1]))
  }
  return progress
}

test('各階段的門、門票與續玩位置符合狀態規格', () => {
  // stage: ticket in hand, flap, exit, house, staff passage, office, resume
  const table = {
    awake: [0, 0, 0, 0, 0, 0, '售票亭'],
    ticket: [1, 0, 0, 0, 0, 0, '售票亭'],
    entrance: [1, 1, 0, 0, 0, 0, '排隊線'],
    deposit: [0, 0, 1, 0, 0, 0, '出口'],
    loop: [1, 0, 0, 0, 0, 0, '售票亭'],
    height: [1, 0, 0, 1, 0, 0, '月台'],
    mirror: [1, 0, 0, 1, 1, 0, '布幕前'],
    truth: [1, 1, 0, 1, 1, 1, '辦公室'],
    finale: [1, 1, 0, 1, 1, 1, '回程入口'],
    farewell: [0, 0, 0, 1, 1, 1, '出口'],
  }
  assert.deepEqual(Object.keys(table), [...stages])
  for (const [stage, expected] of Object.entries(table)) {
    const progress = at(stage)
    const w = worldOf(progress)
    assert.deepEqual([w.hasTicket, w.flapOpen, w.exitOpen, w.houseOpen, w.staffOpen, w.officeOpen]
      .map(Number).concat(resumePoint(progress)), expected, stage)
    assert.equal(w.ticketOnGround, stage === 'awake')
    assert.equal(!!goalOf(progress).title, stage !== 'farewell')
  }
})

test('提前或重複的事件不改變進度', () => {
  for (const stage of stages) {
    const progress = at(stage)
    const before = structuredClone(progress)
    const next = stages[stages.indexOf(stage) + 1]
    for (const target of stages) if (target !== next) assert.equal(advance(progress, target), false)
    if (stage !== 'mirror') for (const clue of clues) assert.equal(recordClue(progress, clue), false)
    assert.deepEqual(progress, before, stage)
  }
})

test('三項線索六種順序都在第三項才揭露', () => {
  for (const a of clues) for (const b of clues) for (const c of clues) {
    if (new Set([a, b, c]).size < 3) continue
    const progress = at('mirror')
    for (const clue of [a, b]) {
      assert.ok(recordClue(progress, clue))
      assert.equal(recordClue(progress, clue), false)
      assert.equal(advance(progress, 'truth'), false)
      assert.equal(progress.stage, 'mirror')
      assert.equal(worldOf(progress).officeOpen, false)
      assert.equal(resumePoint(progress), '辦公室')
    }
    assert.equal(itemsOf(progress).includes('photo'), false)
    assert.ok(recordClue(progress, c))
    assert.equal(progress.stage, 'truth')
    assert.deepEqual(itemsOf(progress), ['ticket', 'poster', 'letter'])
  }
})

test('終章投票後開門收票，到過出口則從出口續玩', () => {
  const progress = at('finale')
  progress.at_exit = true
  assert.equal(resumePoint(progress), '出口')
  const world = worldOf(progress, true)
  assert.deepEqual([world.hasTicket, world.flapOpen, world.exitOpen], [false, false, true])
  assert.equal(itemsOf(progress, true).includes('ticket'), false)
})

test('試投只在循環後算一次，不改主線與手上的門票', () => {
  for (const stage of stages) {
    const progress = at(stage)
    const before = JSON.stringify([worldOf(progress), goalOf(progress), itemsOf(progress), resumePoint(progress)])
    assert.equal(canRetry(progress), stage === 'loop')
    assert.equal(recordRetry(progress), stage === 'loop')
    assert.equal(recordRetry(progress), false)
    assert.equal(progress.stage, stage)
    assert.equal(JSON.stringify([worldOf(progress), goalOf(progress), itemsOf(progress), resumePoint(progress)]), before)
  }
})

test('時段隨首次到達前進，重訪、提前與折返都不改', () => {
  const places = ['exit', 'platform', 'house', 'office']
  const expected = {
    awake: ['23:00'], ticket: ['23:00'], entrance: ['00:00', 'exit', '01:00'], deposit: ['01:00'],
    loop: ['01:00', 'platform', '02:00'], height: ['02:00', 'house', '03:00'],
    mirror: ['03:00', 'office', '04:00'], truth: ['05:00'], finale: ['05:00', 'exit', '05:55'],
  }
  for (const [stage, [before, where, after]] of Object.entries(expected)) {
    const progress = at(stage)
    assert.equal(progress.hour, before, stage)
    for (const place of places) if (place !== where) assert.equal(visit(progress, place), false)
    assert.equal(progress.hour, before, stage)
    if (!where) continue
    assert.equal(visit(progress, where), true)
    assert.equal(progress.hour, after)
    assert.equal(visit(progress, where), false)
    assert.equal(progress.at_exit, stage === 'finale')
    assert.equal(progress.stage, stage)
  }
})
