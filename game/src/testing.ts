import { distances, lags, type Carousel } from './carousel'
import { darkness } from './daylight'
import { climbEnd, climbZ } from './coaster'
import { newProgress, rideNames, rides, type Progress } from './progress'
import { checkpoints } from './route'

// Test-only travel for ?test. Remove this file and its uses before release.
export const testing = new URLSearchParams(location.search).has('test')
export const testSpeed = 20

type Place = { name: string; x: number; z: number; yaw: number; pitch: number }
const places: Place[] = [...checkpoints, { name: '坡頂', x: climbEnd - 0.8, z: climbZ, yaw: -Math.PI / 2, pitch: 0 }]

const stages: [string, () => Progress][] = [
  ['剛開始', newProgress],
  ['五片齊全', () => ({ ticket: true, pieces: [...rides], posted: false })],
  ['啟事拼完', () => ({ ticket: true, pieces: [...rides, 'office'], posted: false })],
  ['已貼啟事', () => ({ ticket: true, pieces: [...rides, 'office'], posted: true })],
]

export function bindTesting(actions: {
  open: () => void
  close: () => void
  pause: () => void
  go: (place: Place) => void
  load: (progress: Progress) => void
  darken: (searched: number) => void
  trial: () => void
  end: () => void
}, carousel: Carousel) {
  const style = document.createElement('style')
  style.textContent = `
    #test {position:fixed;top:var(--top);right:calc(var(--right) + 84px);padding:0 12px;touch-action:none}
    .testing.touch #hud:not([hidden]) ~ #caption {max-width:calc(100% - 2 * max(var(--left),var(--right)) - 340px)}
    #travel {width:min(560px,100% - 24px);max-height:calc(100% - 16px);box-sizing:border-box;padding:12px 16px;color:inherit;background:#13232c;border:1px solid #bc9a68;overflow:auto}
    #travel::backdrop {background:#070f19cc}
    #travel h2 {font:bold 15px sans-serif;margin:10px 0 6px;color:#ffda99}
    #travel div {display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:6px}
    #travel button {padding:0 6px;min-height:44px;letter-spacing:.04em;font-size:14px}
    #travel [aria-current] {border-color:#ffce69;box-shadow:inset 0 0 0 2px #ffce69}
    #travel button:disabled {opacity:.45;cursor:default}
    #travel .close {width:100%;margin-top:12px}`
  document.head.append(style)
  document.body.classList.add('testing')

  const dialog = document.createElement('dialog')
  dialog.id = 'travel'
  dialog.setAttribute('aria-label', '測試選單')
  function section(title: string, buttons: HTMLButtonElement[]) {
    const heading = document.createElement('h2')
    heading.textContent = title
    const grid = document.createElement('div')
    grid.append(...buttons)
    dialog.append(heading, grid)
    return buttons
  }
  function button(text: string, act: () => void) {
    const element = document.createElement('button')
    element.textContent = text
    element.onclick = act
    return element
  }
  function leave(act?: () => void) {
    dialog.close()
    act?.()
    actions.close()
  }
  const spots = section('跳到地點（進度不變）', places.map(place =>
    button(place.name, () => leave(() => actions.go(place)))))
  section('跳到進度', stages.map(([name, make]) => button(name, () => leave(() => actions.load(make())))))
  // Any order. Putting one back also takes back whatever came after all five.
  let now = newProgress()
  const pieceKeys = section('碎片（取得或放回）', rides.map(ride => button(rideNames[ride], () => {
    const pieces = now.pieces.filter(piece => piece !== ride && piece !== 'office')
    if (!now.pieces.includes(ride)) pieces.push(ride)
    leave(() => actions.load({ ticket: now.ticket, pieces, posted: false }))
  })))
  // K02. What K07 will do as pieces are found.
  let searched = 0
  const darkKeys = section('園區暗度（找到幾片）', darkness.map((_, i) =>
    button(`${i} 片`, () => {
      searched = i
      actions.darken(i)
      mark()
    })))
  // K01. Starting it again puts everything back.
  const trial = section('K01 木馬碎片（不影響進度）', [
    button('開始試做', () => leave(actions.trial)), button('結束試做', () => leave(actions.end)),
  ])
  const lagKeys = section('身後腳步慢幾拍', lags.map(lag =>
    button(`${lag} 拍`, () => { carousel.lag = lag; mark() })))
  const backKeys = section('身後腳步的距離', distances.map(metres =>
    button(`${metres} 公尺`, () => { carousel.distance = metres; mark() })))
  function mark() {
    const set = (key: HTMLButtonElement, on: boolean) => on ? key.setAttribute('aria-current', 'true') : key.removeAttribute('aria-current')
    pieceKeys.forEach((key, i) => set(key, now.pieces.includes(rides[i])))
    darkKeys.forEach((key, i) => set(key, i === searched))
    lagKeys.forEach((key, i) => set(key, lags[i] === carousel.lag))
    backKeys.forEach((key, i) => set(key, distances[i] === carousel.distance))
    trial[1].disabled = !carousel.active
  }
  const close = button('關閉', () => leave())
  close.className = 'close'
  dialog.append(close)
  dialog.oncancel = event => {
    event.preventDefault()
    actions.pause()
  }

  const opener = button('測試', actions.open)
  opener.id = 'test'
  opener.hidden = true
  opener.onpointerdown = event => {
    if (event.pointerType === 'touch' && !event.isPrimary) actions.open()
  }
  document.body.append(opener, dialog)

  return {
    dialog,
    opener,
    leave,
    // Nothing is left to walk through once an ending has played.
    show(progress: Progress, ended: boolean) {
      now = progress
      for (const spot of [...spots, trial[0]]) spot.disabled = ended
      mark()
      dialog.showModal()
    },
  }
}
