import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { transformWithOxc } from 'vite'

const file = new URL('../src/progress.ts', import.meta.url)
const { code } = await transformWithOxc(readFileSync(file, 'utf8'), 'progress.ts', { sourcemap: false })
const {
  canLeave, canTake, goalOf, itemsOf, leave, newProgress, noticeOf, possible, resumePoint, rides, searched, takeLamp, takePiece, takeTicket, worldOf,
} = await import('data:text/javascript,' + encodeURIComponent(code))

const orders = (left, done = []) => left.length ? left.flatMap(one => orders(left.filter(x => x !== one), [...done, one])) : [done]
const doors = progress => {
  const { officeOpen, sideOpen, exitOpen, look } = worldOf(progress)
  return [officeOpen, sideOpen, exitOpen, look]
}
const secret = /姓名|小宇|照片|名字/

test('戶外四座任意順序，拿燈才能拿鬼屋碎片，第五片才開辦公室，最後一片才開側門', () => {
  const points = { carousel: '旋轉木馬', cups: '咖啡杯', octopus: '八爪章魚', climb: '月台', house: '鬼屋鐵網前' }
  for (const order of orders(rides.slice(0, 4)).map(order => [...order, 'house'])) {
    const progress = searching()
    order.forEach((ride, i) => {
      assert.deepEqual(doors(progress), [false, false, false, 'night'])
      assert.equal(canTake(progress, 'office'), false)
      assert.equal(takePiece(progress, 'office'), false)
      assert.equal(noticeOf(progress).some(line => line.includes('辦公室')), false)
      assert.equal(takePiece(progress, 'house'), false)
      assert.equal(takeLamp(progress), i === 4)
      assert.equal(takeLamp(progress), false)
      assert.ok(takePiece(progress, ride))
      assert.equal(takePiece(progress, ride), false)
      assert.equal(searched(progress), i + 1)
      assert.equal(resumePoint(progress), points[ride])
      assert.ok(possible(structuredClone(progress)))
      // Nothing gives away what is still missing.
      assert.doesNotMatch(JSON.stringify([goalOf(progress), noticeOf(progress)]), secret)
    })
    assert.deepEqual(doors(progress), [true, false, false, 'night'])
    assert.ok(noticeOf(progress).includes('如有消息，請洽員工辦公室。'))
    assert.equal(leave(progress), false)
    assert.ok(takePiece(progress, 'office'))
    assert.deepEqual(doors(progress), [true, true, false, 'dawn'])
    assert.equal(resumePoint(progress), '辦公室')
    assert.ok(noticeOf(progress).includes('姓名：小宇'))
    assert.ok(possible(structuredClone(progress)))
    assert.ok(canLeave(progress))
    assert.ok(leave(progress))
    assert.equal(leave(progress), false)
    assert.deepEqual(doors(progress), [true, true, true, 'morning'])
    assert.equal(resumePoint(progress), '出口')
    assert.deepEqual(itemsOf(progress), ['notice'])
    assert.ok(possible(structuredClone(progress)))
  }
})

test('門票只收一次，不影響門、目標與續玩位置', () => {
  for (let count = 0; count <= 6; count++) {
    const progress = searching()
    for (const piece of [...rides, 'office'].slice(0, count)) {
      if (piece === 'house') takeLamp(progress)
      assert.ok(takePiece(progress, piece))
    }
    const before = JSON.stringify([doors(progress), goalOf(progress), resumePoint(progress)])
    assert.ok(takeTicket(progress))
    assert.equal(takeTicket(progress), false)
    assert.deepEqual(itemsOf(progress), ['notice', 'ticket'])
    assert.equal(JSON.stringify([doors(progress), goalOf(progress), resumePoint(progress)]), before)
  }
})

test('目標說出還剩幾座與找過哪些', () => {
  const progress = searching()
  assert.equal(resumePoint(progress), '售票亭')
  assert.equal(goalOf(progress).title, '尋找散落在園區內的尋人啟事。')
  const titles = ['還有三座戶外設施沒找。', '還有兩座戶外設施沒找。', '還有一座戶外設施沒找。', '去鬼屋看看。', '去員工辦公室。']
  for (const [i, ride] of ['climb', 'octopus', 'cups', 'carousel', 'house'].entries()) {
    if (ride === 'house') takeLamp(progress)
    takePiece(progress, ride)
    assert.equal(goalOf(progress).title, titles[i])
    if (i === 1) assert.equal(goalOf(progress).detail, '找過了：八爪章魚、雲霄飛車。')
  }
})

function searching() { return { ...newProgress(), entry: 'search' } }

test('開場報導依正式大綱逐字呈現，不提前揭露身分', () => {
  const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
  const draft = read('../../docs/story-outline.md').split('### 民國九十四年｜地方新聞')[1].split('---')[0]
  const printed = read('../index.html').split('<div id="report"')[1].split('</section>\n        </div>')[0]
  const paragraphs = [...printed.matchAll(/<(?:h2|p|blockquote|strong|div id="headline")>(.*?)<\/(?:h2|p|blockquote|strong|div)>/g)]
    .map(match => match[1].replace('<wbr>', ''))
  assert.deepEqual(paragraphs, draft.trim().split(/\n+/).map(line => line.replace(/^(#### |>|\*\*)|\*\*$/g, '').trim()))
  assert.doesNotMatch(printed, /小宇|死亡|死因|portrait/)
})

test('讀過或沒讀過告示牌的舊檔：拼完的直接回出口開門，已貼回的門照樣開著', () => {
  const whole = { ...newProgress(), entry: 'search', ticket: true, hasLamp: true, pieces: [...rides, 'office'] }
  for (const older of [{}, { remembered: false }, { remembered: true }]) {
    const saved = { ...whole, ...older }
    assert.ok(possible(structuredClone(saved)))
    assert.ok(canLeave(saved))
    assert.equal(goalOf(saved).title, '回出口去。')
    const opened = { ...saved, posted: true }
    assert.ok(possible(structuredClone(opened)))
    assert.equal(canLeave(opened), false)
    assert.equal(worldOf(opened).exitOpen, true)
  }
  assert.equal(possible({ ...whole, pieces: [...rides], posted: true }), false)
})
