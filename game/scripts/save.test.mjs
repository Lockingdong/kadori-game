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
const { leave, newProgress, rides, takeLamp, takePiece, takeTicket } = await import(progressUrl)
const { Save } = await import(await load('save', code => code.replace(/(["'])\.\/progress\1/, JSON.stringify(progressUrl))))

const main = 'kadori.save', backup = main + '.backup', broken = main + '.broken', old = main + '.v1'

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

// A game with this many pieces found, in the usual order.
function at(count, posted = false) {
  const progress = { ...newProgress(), entry: 'search' }
  for (const piece of [...rides, 'office'].slice(0, count)) {
    if (piece === 'house') assert.ok(takeLamp(progress))
    assert.ok(takePiece(progress, piece))
  }
  if (posted) assert.ok(leave(progress))
  return progress
}
const text = (progress, format = 4, game = '1.0.0') => JSON.stringify({ format, game, progress })
const first = JSON.stringify({ format: 1, game: '0.1.0-alpha.27', progress: {
  stage: 'loop', hour: '02:00', clues: { poster_confirmed: false, photo_aligned: false, letter_read: false }, at_exit: false, retry_seen: false,
} })

test('每個可存的進度都能原樣讀回，備份是上一份', () => {
  const storage = disk()
  const save = open(storage)
  assert.equal(save.find().kind, 'none')
  const holding = newProgress()
  takeTicket(holding)
  const backwards = { ...newProgress(), entry: 'search' }
  for (const ride of [...rides].reverse()) takePiece(backwards, ride)
  let previous = null
  for (const progress of [newProgress(), holding, ...[1, 2, 3, 4, 5, 6].map(count => at(count)), backwards, at(6, true)]) {
    save.write(progress)
    assert.equal(save.failed, false)
    assert.deepEqual(open(storage).find(), { kind: 'ok', progress })
    assert.equal(storage.getItem(backup), previous)
    previous = storage.getItem(main)
  }
})

test('壞檔只提示，選擇還原後才改寫並留下原文', () => {
  const good = at(2)
  const bad = [
    '', 'null', '{', '[]', '{"format":0}', '{"format":2}', text({ ...good, pieces: ['moon'] }), text({ ...good, pieces: 'climb' }),
    text({ ...good, pieces: ['climb', 'climb'] }), text({ ...good, pieces: ['climb', 'office'] }),
    text({ ...at(5), posted: true }), text({ ...good, posted: 1 }), text({ ...good, ticket: null }),
    text({ ...good, shaken: 1 }), text({ ...good, shaken: true }),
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

test('舊故事的存檔不轉換，開新局前不動，之後留下原文', () => {
  for (const files of [{ [main]: first }, { [main]: first, [backup]: first }, { [backup]: first }, { [main]: '{', [backup]: first }]) {
    const storage = disk(files)
    const save = open(storage)
    assert.deepEqual(save.find(), { kind: 'old' })
    assert.deepEqual(Object.fromEntries(storage.data), files)
    save.write(newProgress(), true)
    assert.equal(storage.getItem(old), first)
    assert.equal(storage.getItem(backup), null)
    assert.deepEqual(open(storage).find(), { kind: 'ok', progress: newProgress() })
    save.write(at(1))
    assert.equal(storage.getItem(old), first)
  }
  // The newer of two old files is the one worth keeping.
  const storage = disk({ [main]: first, [backup]: first.replace('02:00', '01:00') })
  const save = open(storage)
  save.find()
  save.write(newProgress(), true)
  assert.equal(storage.getItem(old), first)
})

test('新局清除主檔與備份，壞檔先留原文', () => {
  const storage = disk({ [main]: text(at(3)), [backup]: text(at(2)), 'kadori.settings.v1': '{}' })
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
  const newer = '{"format":5,"game":"0.2.0"}'
  for (const files of [{ [main]: newer, [backup]: text(at(2)) }, { [main]: '{', [backup]: newer }, { [backup]: newer }])
    assert.deepEqual(open(disk(files)).find(), { kind: 'newer', game: '0.2.0' })

  const storage = disk({ [main]: text({ ...at(1), token: true }) })
  const save = open(storage)
  const { progress } = save.find()
  assert.ok(takePiece(progress, 'cups'))
  save.write(progress)
  assert.equal(JSON.parse(storage.getItem(main)).progress.token, true)
})

test('寫入失敗保留舊檔，之後重試成功', () => {
  const before = text(at(3))
  const storage = disk({ [main]: before, [backup]: text(at(2)) })
  const save = open(storage)
  save.find()
  storage.full = true
  assert.equal(save.writable, false)
  save.write(newProgress(), true)
  save.write(at(1))
  assert.equal(save.failed, true)
  assert.equal(storage.getItem(main), before)
  storage.full = false
  save.retry()
  assert.equal(save.failed, false)
  // The abandoned game must not come back as the new game's backup.
  assert.equal(storage.getItem(backup), null)
  assert.deepEqual(open(storage).find().progress, at(1))

  const blocked = new Save(() => { throw new Error('SecurityError') }, '1.0.0')
  assert.equal(blocked.writable, false)
  assert.equal(blocked.find().kind, 'none')
  blocked.write(at(1))
  assert.equal(blocked.failed, true)
  assert.equal(blocked.stale, false)
})

test('其他分頁存檔後不再寫入，清除網站資料則照常存', () => {
  const storage = disk()
  const one = open(storage), two = open(storage)
  one.find()
  two.find()
  two.write(at(3))
  const newest = storage.getItem(main)
  one.write(at(1))
  assert.equal(one.stale, true)
  assert.equal(storage.getItem(main), newest)
  storage.data.clear()
  two.write(at(4))
  assert.equal(two.stale, false)
  assert.deepEqual(open(storage).find().progress, at(4))
})

test('格式 2 的 120 種順序與每個中途存檔都保留，格式 4 擋下跳關', () => {
  const orders = left => left.length ? left.flatMap(r => orders(left.filter(x => x !== r)).map(rest => [r, ...rest])) : [[]]
  for (const order of orders(rides)) for (let i = 0; i <= 6; i++) {
    const pieces = [...order, 'office'].slice(0, i)
    const old = text({ ticket: true, pieces, posted: i === 6, shaken: pieces.includes('climb') }, 2)
    const storage = disk({ [main]: old }), save = open(storage)
    const { progress } = save.find()
    assert.deepEqual(progress.pieces, pieces)
    assert.equal(progress.hasLamp, pieces.includes('house'))
    save.write(progress)
    assert.equal(storage.getItem(main + '.v2'), old)
    assert.deepEqual(open(storage).find().progress, progress)
    for (const r of rides.slice(0, 4)) if (!pieces.includes(r)) assert.ok(takePiece(progress, r))
    if (!progress.hasLamp) assert.ok(takeLamp(progress))
    if (!pieces.includes('house')) assert.ok(takePiece(progress, 'house'))
    if (i < 6) assert.ok(takePiece(progress, 'office'))
  }
  for (const bad of [{ hasLamp: true }, { enteredHouse: true }, { pieces: ['house'], hasLamp: true }])
    assert.equal(open(disk({ [main]: text({ ...newProgress(), ...bad }) })).find().kind, 'lost')
})

test('格式 3 已有紙角，保留收票、持燈、落門、震動及通關', () => {
  for (const progress of [at(0), at(1), at(4), { ...at(4), hasLamp: true }, at(5), at(6), at(6, true)]) {
    for (const ticket of [false, true]) {
      const { entry, ...old } = progress
      old.ticket = ticket
      old.enteredHouse = old.pieces.includes('house')
      old.shaken = old.pieces.includes('climb')
      const storage = disk({ [main]: text(old, 3) })
      const save = open(storage), read = save.find()
      assert.deepEqual(read, { kind: 'ok', progress: { ...old, entry: 'search' } })
      save.write(read.progress)
      assert.deepEqual(open(storage).find(), read)
    }
  }
})

test('alpha.96 以前取下紙角、還沒再試門的存檔，直接接到搜尋', () => {
  const old = { ...newProgress(), entry: 'scrap', ticket: true }
  assert.deepEqual(open(disk({ [main]: text(old) })).find(), { kind: 'ok', progress: { ...old, entry: 'search' } })
})

test('格式 4 不接受跳過開門的碎片、無票取紙或未知階段', () => {
  for (const bad of [{ ...at(1), entry: 'scrap', ticket: true }, { ...newProgress(), entry: 'scrap' }, { ...newProgress(), entry: 'locked' },
    { ...newProgress(), entry: 'unknown' }, { ...newProgress(), entry: undefined }])
    assert.equal(open(disk({ [main]: text(bad) })).find().kind, 'lost')
})
