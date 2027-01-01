import places from './clips.json'

// The recordings, cut by assets/audio/cut.py. Each is on its own, so that the
// park can be heard before all of them are here. Whatever is missing is made up
// for by sound.ts.
const names = ['effects', 'wind', 'fair', 'frogs', 'insects', 'leaves', 'swing', 'birds', 'laugh'] as const
export type Tape = typeof names[number]
export type Clip = Exclude<keyof typeof places, Tape>
// Where it starts and how long it is, in seconds.
export const placeOf = (name: Clip | Exclude<Tape, 'effects'>) => places[name] as [number, number]
// All of a kind: stone0, stone1 and so on.
export const kinds = (kind: string) => Object.keys(places).filter(name => name.startsWith(kind) && /^\d+$/.test(name.slice(kind.length))) as Clip[]

// Seconds before each new try.
const waits = [3, 10, 30]

// Fetched before there is anything to play them with. That needs a click.
export class Tapes {
  private raw = new Map<Tape, ArrayBuffer>()
  private ready?: (name: Tape, raw: ArrayBuffer) => void

  async load(version: string) {
    for (const name of names) {
      const raw = await this.fetch(`assets/${name}.mp3?v=${version}`)
      if (!raw) continue
      if (this.ready) this.ready(name, raw)
      else this.raw.set(name, raw)
    }
  }

  // Hands over what is here and whatever comes later. Decoding uses it up.
  play(ready: (name: Tape, raw: ArrayBuffer) => void) {
    this.ready = ready
    for (const [name, raw] of this.raw) ready(name, raw)
    this.raw.clear()
  }

  private async fetch(url: string) {
    for (const wait of [...waits, 0]) {
      try {
        const answer = await fetch(url)
        if (!answer.ok) throw new Error(String(answer.status))
        return await answer.arrayBuffer()
      } catch (error) {
        if (wait) await new Promise(done => setTimeout(done, wait * 1000))
        else console.warn(`音效 ${url} 未載入，改用合成音。`, error)
      }
    }
  }
}
