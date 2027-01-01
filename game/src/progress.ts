// Single source of truth for the main line. Doors, belongings, goals, the sky
// and the place to resume are all derived, so saved progress can never
// contradict them. Conditions follow docs/game-state.md.
export const rides = ['carousel', 'cups', 'octopus', 'climb', 'house'] as const
export type Ride = typeof rides[number]
export type Piece = Ride | 'office'

export type Entry = 'exit' | 'locked' | 'scrap' | 'search'
export type Progress = {
  entry: Entry
  // The ticket with his own name on it, shown once at the start. Nothing
  // depends on it, but whoever comes back without it is shown it then.
  ticket: boolean
  // In the order they were found. The last one tells where to resume.
  pieces: Piece[]
  // The frame of the climb has given way, once, on the way down with its piece.
  shaken: boolean
  hasLamp: boolean
  enteredHouse: boolean
  // Only for players who visited the house early in format 2.
  earlyHouse?: boolean
  // The sign by the exit has been read and his mother heard. Older saves go
  // without it, which only means that there is still something to read.
  remembered?: boolean
  // The finished notice is up and the exit is open.
  posted: boolean
}

export const newProgress = (): Progress => ({ entry: 'exit', ticket: false, pieces: [], shaken: false, hasLamp: false, enteredHouse: false, remembered: false, posted: false })

export const onBoard = ({ entry }: Progress) => entry === 'exit' || entry === 'locked'

export function startSearch(progress: Progress, action: '試門' | '取下紙角' | '再試門') {
  if (!progress.ticket) return false
  if (action === '試門' && progress.entry === 'exit') progress.entry = 'locked'
  else if (action === '取下紙角' && progress.entry === 'locked') progress.entry = 'scrap'
  else if (action === '再試門' && progress.entry === 'scrap') progress.entry = 'search'
  else return false
  return true
}

export const searched = ({ pieces }: Progress) => rides.filter(ride => pieces.includes(ride)).length
const complete = ({ pieces }: Progress) => pieces.includes('office')

export const outdoors = rides.filter(r => r !== 'house')
export const unlocked = ({ pieces }: Progress) => outdoors.every(r => pieces.includes(r))

export function takeLamp(progress: Progress) {
  if (!unlocked(progress) || progress.hasLamp) return false
  return progress.hasLamp = true
}

export function canTake(progress: Progress, piece: Piece) {
  if (progress.entry !== 'search' || progress.pieces.includes(piece)) return false
  if (piece === 'house') return unlocked(progress) && progress.hasLamp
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

// On the way back, before the notice can go up.
export const canRecall = (progress: Progress) => complete(progress) && !progress.remembered && !progress.posted
export function recall(progress: Progress) {
  if (!canRecall(progress)) return false
  return progress.remembered = true
}

export const canPost = (progress: Progress) => complete(progress) && !!progress.remembered && !progress.posted

export function post(progress: Progress) {
  if (!canPost(progress)) return false
  return progress.posted = true
}

// Validate old files before applying the new order. Never discard a found piece.
export function migrate(saved: any): Progress | undefined {
  if (!Array.isArray(saved?.pieces)) return
  const house = saved.pieces.indexOf('house')
  const progress = { ...newProgress(), ...saved, entry: 'search', hasLamp: house >= 0, enteredHouse: false }
  delete progress.earlyHouse
  if (house >= 0 && house < outdoors.length) progress.earlyHouse = true
  if (possible(progress)) return progress
}

export function possible(saved: any): saved is Progress {
  if (!Array.isArray(saved?.pieces)) return false
  for (const field of ['ticket', 'posted', 'shaken', 'hasLamp', 'enteredHouse'])
    if (typeof saved[field] !== 'boolean') return false
  if (!['exit', 'locked', 'scrap', 'search'].includes(saved.entry)) return false
  if (typeof (saved.remembered ?? false) !== 'boolean') return false
  if (saved.entry !== 'search' && (saved.pieces.length || (!saved.ticket && saved.entry !== 'exit'))) return false
  if (saved.shaken && !saved.pieces.includes('climb')) return false
  const early = saved.pieces.indexOf('house')
  if ((saved.earlyHouse ?? false) !== (early >= 0 && early < outdoors.length)) return false
  if (saved.hasLamp && !saved.earlyHouse && !unlocked(saved)) return false
  if (saved.enteredHouse && !(saved.hasLamp && unlocked(saved))) return false
  const again = newProgress()
  again.entry = saved.entry
  again.hasLamp = saved.hasLamp
  for (const piece of saved.pieces) {
    if (piece !== 'office' && !rides.includes(piece)) return false
    if (piece === 'house' && saved.earlyHouse && saved.hasLamp && !again.pieces.includes(piece))
      again.pieces.push(piece)
    else if (!takePiece(again, piece)) return false
  }
  return !(saved.posted || saved.remembered) || complete(again)
}

export function worldOf(progress: Progress) {
  return {
    houseOpen: unlocked(progress) && !progress.enteredHouse,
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

export function resumePoint(progress: Progress) {
  const { pieces, posted } = progress
  if (posted || progress.remembered || progress.entry === 'locked' || progress.entry === 'scrap') return '出口'
  if (!complete(progress) && unlocked(progress) && progress.hasLamp)
    return pieces.includes('house') ? '失物招領' : '鬼屋門內'
  const last = pieces.filter(p => p !== 'house').at(-1)
  return last ? resumeAt[last] : '售票亭'
}

export type Goal = { title: string; detail: string }
export const rideNames: Record<Ride, string> = {
  carousel: '旋轉木馬', cups: '咖啡杯', octopus: '八爪章魚', climb: '雲霄飛車', house: '鬼屋',
}

// Placeholder wording. It never says what the notice still lacks.
export function goalOf(progress: Progress): Goal {
  if (progress.entry === 'exit') return { title: '離開樂園。', detail: '去出口試試鐵門。' }
  if (progress.entry === 'locked') return { title: '看看公告欄。', detail: '出口旁有紙張拍打木板的聲音。' }
  if (progress.entry === 'scrap') return { title: '再試一次鐵門。', detail: '取下紙角時，門鎖響了一聲。' }
  if (progress.posted) return { title: '門開了。', detail: '穿過出口的鐵門。' }
  if (canRecall(progress)) return { title: '回出口去。', detail: '辦公室的側門開了。出口旁的柱子上，有一塊告示牌。' }
  if (complete(progress)) return { title: '把啟事貼回去。', detail: '鐵門旁的公告欄，空著一塊。' }
  const found = rides.filter(ride => progress.pieces.includes(ride))
  if (found.length === rides.length)
    return { title: '去員工辦公室。', detail: '從鬼屋的失物招領處往裡走，穿過員工通道。' }
  if (unlocked(progress)) return progress.hasLamp
    ? { title: '進鬼屋找找。', detail: '往失物招領處走。' }
    : { title: '去鬼屋看看。', detail: '門口有一支亮著的手電筒。' }
  const left = outdoors.filter(r => !progress.pieces.includes(r)).length
  if (!found.length) return { title: '尋找散落在園區內的尋人啟事。', detail: '啟事被撕碎了，其他部分應該還在園裡。先找戶外的四座設施。' }
  return {
    title: `還有${['', '一', '兩', '三', '四'][left]}座戶外設施沒找。`,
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
  if (onBoard(progress)) return []
  const lines = ['尋人', '在本園遊玩時走失', ...words.filter(([piece]) => progress.pieces.includes(piece)).map(([, text]) => text)]
  if (searched(progress) === rides.length) lines.push('如有消息，請洽員工辦公室。')
  return lines
}

export type Item = 'notice' | 'ticket'
export function itemsOf(progress: Progress) {
  const items: Item[] = progress.posted || onBoard(progress) ? [] : ['notice']
  if (progress.ticket) items.push('ticket')
  return items
}
