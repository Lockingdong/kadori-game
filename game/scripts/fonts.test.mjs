import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const cut = name => new Set(read(`../../assets/fonts/${name}.txt`))

test('字型：遊戲用到的每個字都已裁入，改過文字要重跑 cut.py', () => {
  const has = cut('print')
  const files = ['../index.html', ...readdirSync(new URL('../src/', import.meta.url)).filter(name => name.endsWith('.ts')).map(name => `../src/${name}`)]
  // The wide space draws nothing.
  const missing = files.flatMap(file => [...read(file)].filter(char => char > '~' && char !== '\u3000' && !has.has(char)))
  assert.deepEqual([...new Set(missing)], [])
})

test('手寫招牌：每塊板上的字都在筆刷字型裡', () => {
  const has = cut('brush')
  const signs = ['entrance', 'route'].flatMap(file => [...read(`../src/${file}.ts`).matchAll(/\bname\('([^']+)'/g)].map(([, text]) => text))
  assert.ok(signs.length >= 3)
  for (const char of [...signs, '卡哆里樂園'].join('')) assert.ok(has.has(char), char)
})
