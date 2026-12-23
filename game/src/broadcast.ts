import { reached, type Progress } from './progress'

// Placeholder wording until I01 settles the script.
const closing = '各位遊客您好，本園即將結束今日營業。'
const platform = '……搭乘雲霄飛車的小朋友，請到月台。'
const lost = '走失的小朋友……請到……鬼屋旁……失物招領處……'
// `doubled` is remembered rather than heard: two broken calls over each other.
export type Broadcast = { lines: string[]; chime: boolean; doubled?: boolean }
export const fragment: Broadcast = { lines: ['……雲霄飛車……月台……'], chime: false }
export const chimeTime = 3

// The latest announcement. The first two begin with exactly the same sentence.
export function broadcastOf(progress: Progress): Broadcast {
  if (reached(progress, 'height')) return { lines: [lost], chime: false, doubled: true }
  return { lines: reached(progress, 'loop') ? [closing, platform] : [closing], chime: true }
}

// One syllable for each character, so a sentence always sounds the same.
export function spoken(text: string) {
  let length = 0
  const syllables: { at: number; code: number }[] = []
  for (const char of text) {
    if ('，。…'.includes(char)) length += 0.35
    else {
      syllables.push({ at: length, code: char.codePointAt(0)! })
      length += 0.22
    }
  }
  return { syllables, length }
}

// When each sentence starts, and when the whole announcement is over.
export function schedule({ lines, chime }: Broadcast) {
  let end = chime ? chimeTime : 0
  const starts = lines.map(text => {
    const at = end
    end += spoken(text).length + 0.6
    return at
  })
  return { starts, end }
}
