// What a summer night in the park sounds like, and what is left of it. Each
// piece takes one layer away, whichever ride it came from: first what is alive,
// then what is far away, then what only the wind moves. The wind stays until
// the sixth and last piece stops everything.
// No audio here, so tests can check the order.
export const layers = [
  { name: 'frogs', gone: '［蛙鳴停了］' },
  { name: 'insects', gone: '［蟲聲停了］' },
  { name: 'road', gone: '［遠處的車聲停了］' },
  { name: 'cord', gone: '［旗繩不再敲打旗桿］' },
  { name: 'leaves', gone: '［樹葉不再沙沙作響］' },
] as const
export type Layer = typeof layers[number]['name']

export const allGone = '［所有聲音都停了］'
export const heardAfter = (found: number): Layer[] => layers.slice(found).map(({ name }) => name)
// Weaker each time, but never gone while the notice is still torn.
export const windAfter = (found: number) => found > layers.length ? 0 : 1 - 0.09 * found

// How much gets through where the listener stands. The top of the climb is
// above everything but the wind. Walls dull both.
export function openAt(x: number, z: number, height: number) {
  const house = x > 50 && x < 68 && z > 12 && z < 27 && (z < 20.1 || x < 54)
  const annex = x > 23.5 && x < 50.1 && z > 12 && z < 16
  const office = x > 20 && x < 29 && z > 17 && z < 25
  if (house || annex || office) return { life: 0.3, wind: 0.5 }
  const up = Math.max(0, Math.min(1, (height - 5.5) / 8))
  return { life: 1 - up, wind: 1 + 0.5 * up }
}

// Loops drawn sample by sample. Every sound in them fades out before the end,
// so the seam cannot be heard.
export const loopSeconds = 9
type Voice = { at: number; length: number; sample: (t: number) => number }
export type Loop = 'frogs' | 'insects' | 'cord' | 'birds'
function voices(name: Loop): Voice[] {
  const wave = (hz: number, t: number) => Math.sin(2 * Math.PI * hz * t)
  const list: Voice[] = []
  if (name === 'insects') {
    // Two of them, never quite together.
    for (const [hz, every, first, level] of [[4150, 0.82, 0.1, 1], [4720, 1.13, 0.45, 0.6]])
      for (let at = first; at < loopSeconds - 0.6; at += every)
        list.push({ at, length: 0.42, sample: t => level * wave(hz, t) * (0.5 + 0.5 * wave(31, t)) * Math.sin(Math.PI * t / 0.42) })
  } else if (name === 'frogs') {
    for (const [at, hz, level] of [[0.4, 215, 1], [1.1, 215, 0.9], [1.5, 290, 0.5], [3.2, 215, 1], [3.9, 215, 0.8], [5.3, 290, 0.6], [5.8, 290, 0.5], [7.1, 215, 0.9]])
      list.push({ at, length: 0.3, sample: t =>
        level * (wave(hz, t) + 0.5 * wave(hz * 3.1, t)) * (0.5 + 0.5 * wave(38, t)) * Math.sin(Math.PI * t / 0.3) })
  } else if (name === 'birds') {
    // Two that answer each other, each note sliding a little.
    for (const [at, hz, slide, level] of [
      [0.5, 3100, 2600, 1], [0.72, 3400, -2400, 0.9], [0.95, 3000, 2200, 0.8], [2.6, 2300, 900, 0.5], [2.95, 2500, -900, 0.5],
      [4.4, 3100, 2600, 1], [4.62, 3400, -2400, 0.8], [6, 2300, 900, 0.5], [6.35, 2500, -900, 0.45], [6.7, 2350, 700, 0.4], [7.9, 3200, 2000, 0.6],
    ]) list.push({ at, length: 0.17, sample: t => level * wave(hz + slide * t / 2, t) * Math.sin(Math.PI * t / 0.17) ** 2 })
  } else {
    for (const [at, level] of [[0.7, 1], [1.05, 0.5], [3.6, 0.8], [5.9, 0.9], [6.15, 0.6], [6.55, 0.3]])
      list.push({ at, length: 0.9, sample: t =>
        level * Math.min(1, t / 0.002) * Math.exp(-t * 7) * (wave(940, t) + 0.6 * wave(2390, t) + 0.3 * wave(3870, t)) * (1 - t / 0.9) })
  }
  return list
}
export function drawLoop(name: Loop, out: Float32Array, rate: number) {
  for (const { at, length, sample } of voices(name)) {
    const from = Math.round(at * rate), count = Math.floor(length * rate)
    for (let i = 0; i < count && from + i < out.length; i++) out[from + i] += sample(i / rate)
  }
}
