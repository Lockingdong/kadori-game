// The sign by the exit and what follows, as worded in docs/story-outline.md.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { transformWithOxc } from 'vite'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const { code } = await transformWithOxc(read('../src/memory.ts'), 'memory.ts', { sourcemap: false })
const { known, lines, memory, moments, signText, wordsAt } = await import('data:text/javascript,' + encodeURIComponent(code))
const outline = read('../../docs/story-outline.md').replace(/[\s>*]|<br>/g, '')

test('告示與媽媽三句話和大綱一字不差', () => {
  assert.ok(outline.includes(signText.join('')))
  assert.ok(outline.includes(lines.map(({ text }) => text.replace('\n', '')).join('')))
})

test('先讀牌，再聽見笑聲與三句話，最後才低頭看票背', () => {
  assert.equal(wordsAt(0), '')
  assert.ok(moments.laugh > 4 && moments.laugh < lines[0].at, '先有時間讀牌')
  for (const [i, { at, text }] of lines.entries()) {
    assert.equal(wordsAt(at), text)
    const next = lines[i + 1]?.at ?? moments.gone
    assert.ok(next - at >= 3.5, text)
    assert.equal(wordsAt(next - 0.1), text)
    assert.ok(memory(at).sign > 0.3, '牌子還看得見')
  }
  assert.equal(wordsAt(moments.gone), '')
  assert.deepEqual(memory(moments.ticket), { sign: 0, ticket: 0 })
  assert.equal(memory(moments.known).ticket, 1)
  assert.equal(wordsAt(moments.known), known)
  assert.ok(moments.known < moments.end && moments.end < 25)
})
