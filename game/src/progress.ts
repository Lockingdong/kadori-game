// Single source of truth for the main line. Doors, belongings, goals, the sky
// and the place to resume are all derived, so saved progress can never
// contradict them. Conditions follow docs/game-state.md.
export const rides = ['carousel', 'cups', 'octopus', 'climb', 'house'] as const
export type Ride = typeof rides[number]
export type Piece = Ride | 'office'

export type Progress = {
  // The ticket with his own name on it, shown once at the start. Nothing
  // depends on it, but whoever comes back without it is shown it then.
  ticket: boolean
  // In the order they were found. The last one tells where to resume.
  pieces: Piece[]
  // The frame of the climb has given way, once, on the way down with its piece.
  shaken: boolean
  // The finished notice is up and the exit is open.
  posted: boolean
}

export const newProgress = (): Progress => ({ ticket: false, pieces: [], shaken: false, posted: false })

export const searched = ({ pieces }: Progress) => rides.filter(ride => pieces.includes(ride)).length
const complete = ({ pieces }: Progress) => pieces.includes('office')

export function canTake(progress: Progress, piece: Piece) {
  if (progress.pieces.includes(piece)) return false
  return piece !== 'office' || searched(progress) === rides.length
}

// Early or repeated events change nothing.
export function takePiece(progress: Progress, piece: Piece) {
  if (!canTake(progress, piece)) return false
  progress.pieces.push(piece)
  return true
}

export function takeTicket(progress: Progress) {
  if (progress.ticket) return false
  return progress.ticket = true
}

export function shake(progress: Progress) {
  if (progress.shaken || !progress.pieces.includes('climb')) return false
  return progress.shaken = true
}

export const canPost = (progress: Progress) => complete(progress) && !progress.posted

export function post(progress: Progress) {
  if (!canPost(progress)) return false
  return progress.posted = true
}

// Whether a saved record could have come from play, whatever the order.
export function possible(saved: any): saved is Progress {
  if (typeof saved?.ticket !== 'boolean' || typeof saved.posted !== 'boolean' || !Array.isArray(saved.pieces)) return false
  // Missing in saves from before there was such a thing.
  if (![undefined, false, true].includes(saved.shaken) || saved.shaken && !saved.pieces.includes('climb')) return false
  const again = newProgress()
  for (const piece of saved.pieces) {
    if (piece !== 'office' && !rides.includes(piece)) return false
    if (!takePiece(again, piece)) return false
  }
  return !saved.posted || complete(again)
}

export function worldOf(progress: Progress) {
  return {
    // From the staff passage behind the haunted house.
    officeOpen: searched(progress) === rides.length,
    // From the office straight back to the entrance.
    sideOpen: complete(progress),
    exitOpen: progress.posted,
    look: progress.posted ? 'morning' : complete(progress) ? 'dawn' : 'night',
  } as const
}

export const resumeAt = {
  // Never in mid-air: the climb resumes at its foot.
  carousel: '旋轉木馬', cups: '咖啡杯', octopus: '八爪章魚', climb: '月台', house: '失物招領', office: '辦公室',
} as const

export function resumePoint({ pieces, posted }: Progress) {
  if (posted) return '出口'
  const last = pieces.at(-1)
  return last ? resumeAt[last] : '售票亭'
}

export type Goal = { title: string; detail: string }
export const rideNames: Record<Ride, string> = {
  carousel: '旋轉木馬', cups: '咖啡杯', octopus: '八爪章魚', climb: '雲霄飛車', house: '鬼屋',
}

// Placeholder wording. It never says what the notice still lacks.
export function goalOf(progress: Progress): Goal {
  if (progress.posted) return { title: '門開了。', detail: '穿過出口的鐵門。' }
  if (complete(progress)) return { title: '回出口去。', detail: '辦公室的側門開了。鐵門旁的公告欄，空著一塊。' }
  const found = rides.filter(ride => progress.pieces.includes(ride))
  if (found.length === rides.length)
    return { title: '去員工辦公室。', detail: '從鬼屋的失物招領處往裡走，穿過員工通道。' }
  if (!found.length) return { title: '找找園裡的遊樂設施。', detail: '啟事被撕碎了，其他部分應該還在園裡。先去哪裡都可以。' }
  return {
    title: `還有${['', '一', '兩', '三', '四'][rides.length - found.length]}座設施沒找。`,
    detail: '找過了：' + found.map(ride => rideNames[ride]).join('、') + '。',
  }
}

// In the order of the notice, not the order they were found.
const words: [Piece, string][] = [
  ['office', '姓名：小宇'], ['carousel', '年齡：8 歲'], ['cups', '身高：約 120 公分'],
  ['climb', '走失日期：民國 79 年 8 月 12 日'], ['octopus', '走失時獨自一人'], ['house', '最後出現在出口附近'],
]
export const wordsOn = (piece: Piece) => words.find(([name]) => name === piece)![1]

// What can be read so far. The torn last line only makes sense with all five.
export function noticeOf(progress: Progress) {
  const lines = ['尋人', '在本園遊玩時走失', ...words.filter(([piece]) => progress.pieces.includes(piece)).map(([, text]) => text)]
  if (searched(progress) === rides.length) lines.push('如有消息，請洽員工辦公室。')
  return lines
}

export type Item = 'notice' | 'ticket'
export function itemsOf(progress: Progress) {
  const items: Item[] = progress.posted ? [] : ['notice']
  if (progress.ticket) items.push('ticket')
  return items
}
