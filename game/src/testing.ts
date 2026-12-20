import { climbEnd, climbZ } from './coaster'
import { clues, hoursOf, newProgress, reached, type Progress, type Stage } from './progress'
import { checkpoints } from './route'

// Test-only travel for ?test. Remove this file and its uses before release.
export const testing = new URLSearchParams(location.search).has('test')
export const testSpeed = 20

type Place = { name: string; x: number; z: number; yaw: number; pitch: number }
const places: Place[] = [...checkpoints, { name: '坡頂', x: climbEnd - 0.8, z: climbZ, yaw: 0, pitch: 0 }]

const stageNames: [Stage, string][] = [
  ['awake', '剛醒來'], ['ticket', '已拿票'], ['entrance', '已對齊入口'], ['deposit', '已投票'],
  ['loop', '已回到原點'], ['height', '已完成高處比對'], ['mirror', '已看到鏡中線索'],
  ['truth', '已知真相'], ['finale', '最後選擇'],
]

function progressAt(stage: Stage): Progress {
  const progress = { ...newProgress(), stage, at_exit: stage === 'finale' }
  for (const clue of clues) progress.clues[clue] = reached(progress, 'truth')
  progress.hour = hoursOf(progress)[0]
  return progress
}

export function bindTesting(actions: {
  open: () => void
  close: () => void
  pause: () => void
  go: (place: Place) => void
  load: (progress: Progress) => void
}) {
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
  const steps = section('跳到進度', stageNames.map(([stage, name]) =>
    button(name, () => leave(() => actions.load(progressAt(stage))))))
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
    show(stage: Stage, ended: boolean) {
      for (const spot of spots) spot.disabled = ended
      steps.forEach((step, i) => {
        if (stageNames[i][0] === stage) step.setAttribute('aria-current', 'step')
        else step.removeAttribute('aria-current')
      })
      dialog.showModal()
    },
  }
}
