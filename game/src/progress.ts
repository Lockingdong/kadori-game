// Single source of truth for the main line. Doors, belongings, goals and the
// place to resume are all derived, so saved progress can never contradict them.
// Conditions follow docs/game-state.md.
export const stages = [
  'awake', 'ticket', 'entrance', 'deposit', 'loop', 'height', 'mirror', 'truth', 'finale', 'farewell',
] as const
export type Stage = typeof stages[number]

export const clues = ['poster_confirmed', 'photo_aligned', 'letter_read'] as const
export type Clue = typeof clues[number]

// The latest hour shown, for the player only. Nothing is ever locked by it.
// 04:52 and 06:00 belong to scenes and are never saved. See clock.ts.
export const hours = ['23:00', '00:00', '01:00', '02:00', '03:00', '04:00', '05:00', '05:55'] as const
export type Hour = typeof hours[number]
export type Place = 'exit' | 'platform' | 'house' | 'office'

export type Progress = {
  stage: Stage
  hour: Hour
  clues: Record<Clue, boolean>
  // The final choice resumes by the exit once it has been reached.
  at_exit: boolean
  // The box has refused the ticket once since the loop.
  retry_seen: boolean
}

export function newProgress(): Progress {
  return {
    stage: 'awake',
    hour: '23:00',
    clues: { poster_confirmed: false, photo_aligned: false, letter_read: false },
    at_exit: false,
    retry_seen: false,
  }
}

export function reached({ stage }: Progress, target: Stage) {
  return stages.indexOf(stage) >= stages.indexOf(target)
}

const cluesLeft = (progress: Progress) => clues.filter(clue => !progress.clues[clue]).length

// The hours a stage can be in. The first is certain from the main line alone,
// the last needs a place to be reached as well.
export function hoursOf(progress: Progress): [Hour, Hour] {
  switch (progress.stage) {
    case 'awake': case 'ticket': return ['23:00', '23:00']
    case 'entrance': return ['00:00', '01:00']
    case 'deposit': return ['01:00', '01:00']
    case 'loop': return ['01:00', '02:00']
    case 'height': return ['02:00', '03:00']
    case 'mirror': return [cluesLeft(progress) < clues.length ? '04:00' : '03:00', '04:00']
    case 'truth': return ['05:00', '05:00']
    case 'finale': case 'farewell': return [progress.at_exit ? '05:55' : '05:00', '05:55']
  }
}

// Time only moves forward.
function pass(progress: Progress, hour: Hour) {
  if (hours.indexOf(hour) <= hours.indexOf(progress.hour)) return false
  progress.hour = hour
  return true
}

const visits: Partial<Record<Stage, Place>> = {
  entrance: 'exit', loop: 'platform', height: 'house', mirror: 'office', finale: 'exit',
}

// Reaching the place a stage leads to. Returns whether there is news to save.
export function visit(progress: Progress, place: Place) {
  if (visits[progress.stage] !== place) return false
  const first = progress.stage === 'finale' && !progress.at_exit
  if (first) progress.at_exit = true
  return pass(progress, hoursOf(progress)[1]) || first
}

// Only the next event can complete. Early or repeated ones change nothing.
export function advance(progress: Progress, target: Stage) {
  if (stages.indexOf(target) !== stages.indexOf(progress.stage) + 1) return false
  if (target === 'truth' && cluesLeft(progress)) return false
  progress.stage = target
  pass(progress, hoursOf(progress)[0])
  return true
}

// Any order. The third one reveals the truth in the same step.
export function recordClue(progress: Progress, clue: Clue) {
  if (progress.stage !== 'mirror' || progress.clues[clue]) return false
  progress.clues[clue] = true
  pass(progress, hoursOf(progress)[0])
  advance(progress, 'truth')
  return true
}

// Trying the closed box changes nothing else, and only counts once.
export const canRetry = ({ stage, retry_seen }: Progress) => stage === 'loop' && !retry_seen

export function recordRetry(progress: Progress) {
  if (!canRetry(progress)) return false
  return progress.retry_seen = true
}

// `leaving` covers the final deposit until the gate is crossed. It is never
// part of progress, because an interrupted ending returns to the choice.
export function worldOf(progress: Progress, leaving = false) {
  const { stage } = progress
  const farewell = stage === 'farewell'
  return {
    ticketOnGround: stage === 'awake',
    hasTicket: !['awake', 'deposit', 'farewell'].includes(stage) && !leaving,
    flapOpen: stage === 'entrance' || (reached(progress, 'truth') && !farewell && !leaving),
    exitOpen: stage === 'deposit' || leaving,
    exitLit: reached(progress, 'entrance'),
    // The platform's side gate and the house itself.
    houseOpen: reached(progress, 'height'),
    staffOpen: reached(progress, 'mirror'),
    officeOpen: reached(progress, 'truth'),
  }
}

export function resumePoint(progress: Progress) {
  switch (progress.stage) {
    case 'awake': case 'ticket': case 'loop': return '售票亭'
    case 'entrance': return '排隊線'
    case 'deposit': case 'farewell': return '出口'
    case 'height': return '月台'
    case 'mirror': return cluesLeft(progress) < clues.length ? '辦公室' : '布幕前'
    case 'truth': return '辦公室'
    case 'finale': return progress.at_exit ? '出口' : '回程入口'
  }
}

export type Goal = { title: string; detail: string }

// Placeholder wording until I01 settles the script.
export function goalOf(progress: Progress, leaving = false): Goal {
  if (leaving) return { title: '門開了。', detail: '穿過出口的鐵門。' }
  switch (progress.stage) {
    case 'awake': return { title: '腳邊好像有一張票。', detail: '低頭看看腳邊，或到售票窗口拿一張門票。' }
    case 'ticket': return { title: '到排隊線那邊，看看彩棚。', detail: '沿著地上的排隊線往園內走幾步，回頭舉起門票，和售票窗、彩棚對在一起。' }
    case 'entrance': return { title: '去出口的鐵門邊。', detail: '沿木馬旁的步道走到出口，把門票投入票箱。' }
    case 'deposit': return { title: '門開了，走出去吧。', detail: '穿過出口的鐵門。' }
    case 'loop': return { title: '去月台，從高處看看。', detail: '沿步道上月台，從紅色車頭旁踏上鋼網。走到盡頭往左看，舉起門票比對。' }
    case 'height': return { title: '去鬼屋找失物招領處。', detail: '回月台，走紅扶手階梯下去，再繞到鬼屋正面。' }
    case 'mirror': {
      const left = cluesLeft(progress)
      if (left === clues.length) return { title: '去員工辦公室。', detail: '繞到布幕後面，沿員工通道走。' }
      return { title: `還有${left === 2 ? '兩' : '一'}樣東西沒看。`, detail: '看看辦公室的布告欄、辦公桌和窗邊。' }
    }
    case 'truth': return { title: '側門開了，回出口去。', detail: '從辦公室側門走回入口。' }
    case 'finale': return progress.at_exit
      ? { title: '準備好了，就把門票投進去。', detail: '票箱在鐵門旁。投票之前，還可以回園區走走。' }
      : { title: '回出口去。', detail: '沿步道走到出口的鐵門邊。' }
    case 'farewell': return { title: '', detail: '' }
  }
}

export type Item = 'ticket' | 'poster' | 'photo' | 'letter'

// The family photo is only carried for a while, so `Player` adds it.
export function itemsOf(progress: Progress, leaving = false) {
  const items: Item[] = []
  if (worldOf(progress, leaving).hasTicket) items.push('ticket')
  if (progress.clues.poster_confirmed) items.push('poster')
  if (progress.clues.letter_read) items.push('letter')
  return items
}
