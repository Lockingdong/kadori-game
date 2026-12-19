import { reached, type Progress } from './progress'

// Placeholder wording until I01 settles the script.
const closing = '各位遊客您好，本園即將結束今日營業。'
const platform = '……搭乘雲霄飛車的小朋友，請到月台。'
export const fragment = '……雲霄飛車……月台……'
export const chimeTime = 3

// The latest announcement. Both begin with exactly the same sentence.
export function broadcastOf(progress: Progress) {
  return reached(progress, 'loop') ? [closing, platform] : [closing]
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
export function schedule(lines: string[], chime = true) {
  let end = chime ? chimeTime : 0
  const starts = lines.map(text => {
    const at = end
    end += spoken(text).length + 0.6
    return at
  })
  return { starts, end }
}
