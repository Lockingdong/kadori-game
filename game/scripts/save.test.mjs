import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { transformWithOxc } from 'vite'

async function load(name, replace = code => code) {
  const file = new URL(`../src/${name}.ts`, import.meta.url)
  const { code } = await transformWithOxc(readFileSync(file, 'utf8'), name + '.ts', { sourcemap: false })
  return 'data:text/javascript,' + encodeURIComponent(replace(code))
}
const progressUrl = await load('progress')
const { advance, clues, newProgress, recordClue, stages } = await import(progressUrl)
const { Save } = await import(await load('save', code => code.replace(/(["'])\.\/progress\1/, JSON.stringify(progressUrl))))

const main = 'kadori.save', backup = main + '.backup', broken = main + '.broken'

function disk(files = {}) {
  const data = new Map(Object.entries(files))
  return {
    data,
    full: false,
    getItem(key) { return data.get(key) ?? null },
    setItem(key, value) {
      if (this.full) throw new Error('QuotaExceededError')
      data.set(key, value)
    },
    removeItem(key) { data.delete(key) },
  }
}
const open = (storage, game = '1.0.0') => new Save(() => storage, game)

function at(stage) {
  const progress = newProgress()
  while (progress.stage !== stage) {
    if (progress.stage === 'mirror') for (const clue of clues) recordClue(progress, clue)
    else assert.ok(advance(progress, stages[stages.indexOf(progress.stage) + 1]))
  }
  return progress
}
const text = (progress, format = 1, game = '1.0.0') => JSON.stringify({ format, game, progress })

test('每個可存的進度都能原樣讀回，備份是上一份', () => {
  const storage = disk()
  const save = open(storage)
  assert.equal(save.find().kind, 'none')
  const saved = stages.filter(stage => stage !== 'farewell').map(at)
  for (const clue of clues) {
    const progress = at('mirror')
    recordClue(progress, clue)
    saved.push(progress)
  }
  saved.push({ ...at('finale'), at_exit: true, hour: '05:55' })
  let previous = null
  for (const progress of saved) {
    save.write(progress)
    assert.equal(save.failed, false)
    assert.deepEqual(open(storage).find(), { kind: 'ok', progress })
    assert.equal(storage.getItem(backup), previous)
    previous = storage.getItem(main)
  }
})

test('壞檔只提示，選擇還原後才改寫並留下原文', () => {
  const good = at('height')
  const bad = [
    '', 'null', '{', '[]', '{"format":0}', '{"format":1}', text({ ...good, stage: 'moon' }), text(at('farewell')),
    text({ ...good, clues: {} }), text({ ...good, at_exit: true }), text({ ...good, stage: 'truth' }),
    text({ ...at('truth'), stage: 'mirror' }), text({ ...good, clues: { ...good.clues, letter_read: true } }),
  ]
  for (const raw of bad) {
    const storage = disk({ [main]: raw, [backup]: text(good) })
    const before = new Map(storage.data)
    const save = open(storage)
    const found = save.find()
    assert.deepEqual(found, { kind: 'damaged', progress: good }, raw)
    assert.deepEqual(storage.data, before)
    save.write(found.progress)
    assert.equal(storage.getItem(broken), raw)
    assert.equal(storage.getItem(backup), text(good))
    assert.deepEqual(open(storage).find(), { kind: 'ok', progress: good })
  }
  assert.equal(open(disk({ [main]: '{', [backup]: '{' })).find().kind, 'lost')
  assert.equal(open(disk({ [main]: '{' })).find().kind, 'lost')
  assert.equal(open(disk({ [backup]: text(good) })).find().kind, 'missing')
})

test('新局清除主檔與備份，壞檔先留原文', () => {
  const storage = disk({ [main]: text(at('height')), [backup]: text(at('loop')), 'kadori.settings.v1': '{}' })
  const save = open(storage)
  save.find()
  save.write(newProgress(), true)
  assert.deepEqual([...storage.data.keys()], [main, 'kadori.settings.v1'])
  assert.deepEqual(open(storage).find().progress, newProgress())

  const damaged = disk({ [main]: '{', [backup]: '{' })
  const second = open(damaged)
  second.find()
  second.write(newProgress(), true)
  assert.equal(damaged.getItem(broken), '{')
  assert.equal(damaged.getItem(backup), null)
})

test('較新格式擋下，同格式的未知欄位保留', () => {
  for (const files of [
    { [main]: '{"format":2,"game":"0.2.0"}', [backup]: text(at('loop')) },
    { [main]: '{', [backup]: '{"format":2,"game":"0.2.0"}' },
    { [backup]: '{"format":2,"game":"0.2.0"}' },
  ]) assert.deepEqual(open(disk(files)).find(), { kind: 'newer', game: '0.2.0' })

  const storage = disk({ [main]: text({ ...at('loop'), token: true }) })
  const save = open(storage)
  const { progress } = save.find()
  advance(progress, 'height')
  save.write(progress)
  assert.equal(JSON.parse(storage.getItem(main)).progress.token, true)
})

test('寫入失敗保留舊檔，之後重試成功', () => {
  const old = text(at('height'))
  const storage = disk({ [main]: old, [backup]: text(at('loop')) })
  const save = open(storage)
  save.find()
  storage.full = true
  assert.equal(save.writable, false)
  save.write(newProgress(), true)
  save.write(at('ticket'))
  assert.equal(save.failed, true)
  assert.equal(storage.getItem(main), old)
  storage.full = false
  save.retry()
  assert.equal(save.failed, false)
  // The abandoned game must not come back as the new game's backup.
  assert.equal(storage.getItem(backup), null)
  assert.deepEqual(open(storage).find().progress, at('ticket'))

  const blocked = new Save(() => { throw new Error('SecurityError') }, '1.0.0')
  assert.equal(blocked.writable, false)
  assert.equal(blocked.find().kind, 'none')
  blocked.write(at('ticket'))
  assert.equal(blocked.failed, true)
  assert.equal(blocked.stale, false)
})

test('其他分頁存檔後不再寫入，清除網站資料則照常存', () => {
  const storage = disk()
  const first = open(storage), second = open(storage)
  first.find()
  second.find()
  second.write(at('height'))
  const newest = storage.getItem(main)
  first.write(at('ticket'))
  assert.equal(first.stale, true)
  assert.equal(storage.getItem(main), newest)
  storage.data.clear()
  second.write(at('mirror'))
  assert.equal(second.stale, false)
  assert.equal(open(storage).find().progress.stage, 'mirror')
})

test('試投紀錄原樣讀回，D03 前的存檔視為沒試過', () => {
  const tried = { ...at('loop'), retry_seen: true }
  assert.deepEqual(open(disk({ [main]: text(tried) })).find(), { kind: 'ok', progress: tried })
  const { retry_seen, ...older } = at('height')
  assert.equal(open(disk({ [main]: text(older) })).find().progress.retry_seen, false)
  for (const wrong of [{ ...at('deposit'), retry_seen: true }, { ...at('loop'), retry_seen: 1 }])
    assert.equal(open(disk({ [main]: text(wrong) })).find().kind, 'lost')
})

test('時段原樣讀回，舊檔取主線能確定的最早時段', () => {
  const late = { ...at('loop'), hour: '02:00' }
  assert.equal(open(disk({ [main]: text(late) })).find().progress.hour, '02:00')
  const expected = {
    awake: '23:00', ticket: '23:00', entrance: '00:00', deposit: '01:00', loop: '01:00',
    height: '02:00', mirror: '03:00', truth: '05:00', finale: '05:00',
  }
  const read = progress => open(disk({ [main]: text(progress) })).find()
  for (const [stage, hour] of Object.entries(expected)) {
    const { hour: _, ...older } = at(stage)
    assert.equal(read(older).progress.hour, hour, stage)
  }
  const { hour: _, ...older } = at('finale')
  assert.equal(read({ ...older, at_exit: true }).progress.hour, '05:55')
  const { hour: __, ...office } = at('mirror')
  assert.equal(read({ ...office, clues: { ...office.clues, letter_read: true } }).progress.hour, '04:00')
  // Played on by a build that did not know the hour.
  assert.equal(read({ ...at('height'), hour: '00:00' }).progress.hour, '02:00')
  for (const hour of ['04:52', '06:00', 3, null, '05:00']) assert.equal(read({ ...at('loop'), hour }).kind, 'lost')
})
