import { distances, lags, type Carousel } from './carousel'
import { darkness } from './daylight'
import { climbEnd, climbZ } from './coaster'
import { newProgress, outdoors, rideNames, rides, searched as countSearched, type Progress } from './progress'
import type { Models } from './models'
import { checkpoints } from './route'

// Test-only travel for ?test. Remove this file and its uses before release.
export const testing = new URLSearchParams(location.search).has('test')
export const testSpeed = 20

type Place = { name: string; x: number; z: number; yaw: number; pitch: number }
const places: Place[] = [...checkpoints, { name: '坡頂', x: climbEnd - 0.8, z: climbZ, yaw: -Math.PI / 2, pitch: 0 }]

const stages: [string, () => Progress][] = [
  ['剛開始', () => ({ ...newProgress(), ticket: true })],
  ['再試門後', () => ({ ...newProgress(), entry: 'search', ticket: true })],
  ['四片齊全', () => ({ ...newProgress(), entry: 'search', ticket: true, pieces: [...outdoors] })],
  ['拿起手電筒', () => ({ ...newProgress(), entry: 'search', ticket: true, hasLamp: true, pieces: [...outdoors] })],
  ['五片齊全', () => ({ ...newProgress(), entry: 'search', hasLamp: true, ticket: true, pieces: [...rides], shaken: false, posted: false })],
  ['啟事拼完', () => ({ ...newProgress(), entry: 'search', hasLamp: true, ticket: true, pieces: [...rides, 'office'], shaken: true, posted: false })],
  ['想起來後', () => ({ ...newProgress(), entry: 'search', hasLamp: true, ticket: true, pieces: [...rides, 'office'], shaken: true, remembered: true, posted: false })],
  ['已貼啟事', () => ({ ...newProgress(), entry: 'search', hasLamp: true, ticket: true, pieces: [...rides, 'office'], shaken: true, posted: true })],
]

export function bindTesting(actions: {
  open: () => void
  close: () => void
  pause: () => void
  go: (place: Place) => void
  load: (progress: Progress) => void
  darken: (searched: number, sight: number) => void
  models: Models
}, carousel: Carousel) {
  const style = document.createElement('style')
  style.textContent = `
    #test {position:fixed;top:var(--top);right:calc(var(--right) + 84px);padding:0 12px;touch-action:none}
    @media (min-aspect-ratio: 1/1) {.testing.touch #hud:not([hidden]) ~ #caption {max-width:calc(100% - 2 * max(var(--left),var(--right)) - 340px)}}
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
    if (act) sight = darkness[countSearched(now)].sight
    act?.()
    actions.close()
  }
  const spots = section('跳到地點（進度不變）', places.map(place =>
    button(place.name, () => leave(() => actions.go(place)))))
  section('跳到進度', stages.map(([name, make]) => button(name, () => leave(() => actions.load(make())))))
  // Any order. Putting one back also takes back whatever came after all five.
  let now = newProgress()
  const pieceKeys = section('碎片（取得或放回）', rides.map(ride => button(rideNames[ride], () => {
    const pieces = now.pieces.filter(piece => piece !== ride && piece !== 'office' && piece !== 'house')
    if (!now.pieces.includes(ride)) pieces.push(ride)
    const hasLamp = pieces.includes('house') || pieces.length === outdoors.length && now.hasLamp
    leave(() => actions.load({ ...newProgress(), entry: 'search', ticket: now.ticket, pieces, hasLamp, shaken: now.shaken && pieces.includes('climb') }))
  })))
  // A preview only. The next piece or jump puts back what progress says.
  let searched = 0
  let sight = darkness[0].sight
  const darkKeys = section('園區暗度與環境聲（找到幾片）', darkness.map((_, i) =>
    button(`${i} 片`, () => {
      searched = i
      sight = darkness[i].sight
      actions.darken(i, sight)
      mark()
    })))
  // Until the fog has been tried on real screens.
  const sights = [35, 25, 18, 12, 8]
  const sightKeys = section('霧多遠看不見地面（換暗度或跳進度會還原）', sights.map(metres =>
    button(`${metres} 公尺`, () => {
      sight = metres
      actions.darken(searched, sight)
      mark()
    })))
  // Until the feel of it is settled.
  const lagKeys = section('身後腳步慢幾拍', lags.map(lag =>
    button(`${lag} 拍`, () => { carousel.lag = lag; mark() })))
  const backKeys = section('身後腳步的距離', distances.map(metres =>
    button(`${metres} 公尺`, () => { carousel.distance = metres; mark() })))
  // The same spot with and without the models, to compare the frame rate.
  const modelKeys = section('白模與第一版模型', ['白模', '第一版模型'].map((name, i) =>
    button(name, () => leave(() => actions.models.show(!!i)))))
  function mark() {
    const set = (key: HTMLButtonElement, on: boolean) => on ? key.setAttribute('aria-current', 'true') : key.removeAttribute('aria-current')
    pieceKeys.forEach((key, i) => set(key, now.pieces.includes(rides[i])))
    pieceKeys[rides.indexOf('house')].disabled = !outdoors.every(r => now.pieces.includes(r))
    darkKeys.forEach((key, i) => set(key, i === searched))
    sightKeys.forEach((key, i) => set(key, sights[i] === sight))
    lagKeys.forEach((key, i) => set(key, lags[i] === carousel.lag))
    modelKeys.forEach((key, i) => set(key, actions.models.shown === !!i))
    backKeys.forEach((key, i) => set(key, distances[i] === carousel.distance))
  }
  const close = button('關閉', () => leave())
  close.className = 'close'
  dialog.append(close)
  dialog.oncancel = event => {
    event.preventDefault()
    actions.pause()
  }

  // For pictures from any place, taken by a script.
  Object.assign(window, { look(x: number, z: number, yaw: number, pitch = 0) {
    actions.open()
    leave(() => actions.go({ name: '', x, z, yaw, pitch }))
  } })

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
      if (searched !== countSearched(progress)) sight = darkness[countSearched(progress)].sight
      searched = countSearched(progress)
      for (const spot of spots) spot.disabled = ended
      mark()
      dialog.showModal()
    },
  }
}
