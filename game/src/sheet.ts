import type { Piece } from './progress'

// The notice as it was printed, and how it is torn. No drawing here, so tests
// can check that the parts fit and that nothing shows on the wrong one.
export type Part = Piece | 'first'
export type Point = [number, number]
export const sheet = { width: 900, height: 1256 }
// The gap on the board by the exit, in metres.
export const sheetSize = { width: 0.68, height: 0.95 }

// Columns read from the right, as notices did then. The last line runs across
// the foot of all five, so it takes all five to read it.
const columns: { part: Piece; from: number; to: number; rows: string[][] }[] = [
  { part: 'climb', from: 0, to: 240, rows: [[...'走失日期：'], ['民', '國', '79', '年', '8', '月', '12', '日']] },
  { part: 'cups', from: 240, to: 405, rows: [['身', '高', '：', '約', '120', '公', '分']] },
  { part: 'carousel', from: 405, to: 570, rows: [['年', '齡', '：', '8', '歲']] },
  { part: 'house', from: 570, to: 735, rows: [[...'最後出現在出口附近。']] },
  { part: 'octopus', from: 735, to: 900, rows: [[...'走失時獨自一人，']] },
]
const cell = 56, columnTop = 542, tearAt = 480, split = 450

export type Glyph = { text: string; x: number; y: number; size: number; upright: boolean; part?: Part }
const across = (text: string, centre: number, y: number, size: number, gap: number, part?: Part): Glyph[] =>
  [...text].map((char, i) => ({ text: char, x: centre + (i - (text.length - 1) / 2) * gap, y, size, upright: true, part }))

export const footer = '如有消息，請洽員工辦公室。'
export const glyphs: Glyph[] = [
  ...across('尋人', 680, 150, 128, 170, 'first'),
  ...across('在本園遊玩時走失，', 682, 340, 42, 44, 'first'),
  ...across('姓名：小宇', 222, 414, 50, 52, 'office'),
  ...columns.flatMap(({ part, from, to, rows }) => rows.flatMap((row, r) => row.map((text, i): Glyph => ({
    text, x: to - (to - from) / rows.length * (r + 0.5), y: columnTop + i * cell, size: 50, upright: false, part,
  })))),
  ...across(footer, 450, 1172, 56, 62),
]
// The middle of the two characters of the name itself.
export const nameAt = { x: 300, y: 414 }
// The middle of the day he went missing, which runs down the page.
export const dateAt = { x: 60, y: 738 }
export const photo = { x: 102, y: 42, width: 240, height: 312 }

function dice(seed: number) {
  return () => {
    seed = seed + 0x6d2b79f5 | 0
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}

// A ragged line from a to b, both included. Never strays more than 16.
function tear(a: Point, b: Point, seed: number): Point[] {
  const random = dice(seed)
  const dx = b[0] - a[0], dy = b[1] - a[1], length = Math.hypot(dx, dy)
  const count = Math.max(2, Math.round(length / 15)), every = 5
  const waves = Array.from({ length: Math.ceil(count / every) + 2 }, () => (random() - 0.5) * 24)
  return Array.from({ length: count + 1 }, (_, i): Point => {
    if (!i) return a
    if (i === count) return b
    const at = i / every, from = Math.floor(at)
    const ends = Math.min(1, i / 3, (count - i) / 3)
    const off = (waves[from] + (waves[from + 1] - waves[from]) * (at - from) + (random() - 0.5) * 8) * ends
    return [a[0] + dx * i / count - dy / length * off, a[1] + dy * i / count + dx / length * off]
  })
}

const { width, height } = sheet
// Every tear is made once and shared by the two sides of it.
const stops: Point[] = [0, 240, 405, split, 570, 735, 900].map((x, i) => [x, tearAt + [6, -8, 9, 2, -7, 8, -4][i]])
const level = stops.slice(1).map((to, i) => tear(stops[i], to, 11 + i))
const top = tear([split + 12, 0], stops[3], 31)
const falls = columns.slice(1).map(({ from }, i) => tear(stops.find(([x]) => x === from)!, [from + [14, -12, 10, -9][i], height], 41 + i))
const run = (from: number, to: number) => level.slice(from, to).flat()
const back = (line: Point[]) => [...line].reverse()

export const outlines = {
  office: [[0, 0], ...top, ...back(run(0, 3))],
  first: [[width, 0], ...back(run(3, 6)), ...back(top)],
} as Record<Part, Point[]>
columns.forEach(({ part, from, to }, i) => {
  const edge = run(stops.findIndex(([x]) => x === from), stops.findIndex(([x]) => x === to))
  outlines[part] = [
    ...edge,
    ...(i < 4 ? falls[i] : [[width, height] as Point]),
    ...(i ? back(falls[i - 1]) : [[0, height] as Point]),
  ]
})

export function boundsOf(parts: Part[]) {
  const points = parts.flatMap(part => outlines[part])
  const xs = points.map(([x]) => x), ys = points.map(([, y]) => y)
  const x = Math.min(...xs), y = Math.min(...ys)
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }
}
