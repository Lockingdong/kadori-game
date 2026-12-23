import { createGates, deposit } from './gates'
import { bindBook } from './book'
import { bindFps } from './fps'
import { bindObjective, stuckAfter } from './objective'
import { Comparison, viewFov } from './compare'
import { Recall, murmur, promise } from './recall'
import { broadcastOf, fragment, schedule, type Broadcast } from './broadcast'
import { Clock } from './clock'
import { Cues } from './cues'
import { Daylight } from './daylight'
import { Hand, handTime } from './hand'
import { House, flickerTime } from './house'
import { newProgress, reached, resumePoint } from './progress'
import { Save } from './save'
import { bindSettings } from './settings'
import { bindTesting, testing, testSpeed } from './testing'
import { bindTouch } from './touch'
import { createEntrance, queueSpot } from './entrance'
import { Player, arrivalTime } from './player'
import { ParkSound } from './sound'
import { photoFov, photoSpot, takePhoto } from './photo'
import { Truth } from './truth'
import { Vision } from './vision'
import { lantern } from './lantern'
import * as THREE from 'three'
import { version } from '../package.json'
import { createPark, summitSpot } from './park'

const canvas = document.querySelector('canvas')!
const status = document.querySelector('footer span')!
const retry = document.querySelector<HTMLButtonElement>('#retry')!
const enter = document.querySelector<HTMLButtonElement>('#enter')!
const fresh = document.querySelector<HTMLButtonElement>('#fresh')!
const confirm = document.querySelector<HTMLDialogElement>('#confirm')!
const saveNote = document.querySelector('#saveNote')!
const unsaved = document.querySelector('#unsaved')!
const resume = document.querySelector<HTMLButtonElement>('#resume')!
const menu = document.querySelector<HTMLElement>('#menu')!
const header = document.querySelector('header')!
const footer = document.querySelector('footer')!
const notice = document.querySelector('#notice')!
const caption = document.querySelector('#caption')!
const hour = document.querySelector<HTMLElement>('#hour')!
const hint = document.querySelector('#hint')!
// The thunder that wakes the child, then the announcement.
const thunderAt = 1, announceAt = 5
// Time to take in the height before any directions appear.
const quietFor = 8
const takenOver = '另一個分頁已更新進度，請重新整理後再繼續。'
const notSaved = '進度無法儲存，關閉頁面會遺失。'
function fail(message: string) {
  header.hidden = menu.hidden = true
  footer.hidden = retry.hidden = false
  status.textContent = message
}

function start() {
  const { volume, speed, subtitles } = bindSettings()
  const context = canvas.getContext('webgl2', { antialias: true })
  if (!context) {
    fail('無法啟用 WebGL 2，請檢查硬體加速或改用其他裝置。')
    return
  }
  const renderer = new THREE.WebGLRenderer({ canvas, context })
  const sky = new Daylight()
  const { scene, enterPark, restoreWheel, outlines } = createPark(sky.uniforms, sky.fog)
  const save = new Save(() => testing ? sessionStorage : localStorage, version)
  const found = save.find()
  const { writable } = save
  // A new game replaces the old files only once the park is actually entered.
  let next = { progress: newProgress(), fresh: true }
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 320)

  const entrance = createEntrance()
  entrance.group.visible = false
  sky.bind(entrance)
  scene.add(entrance.group)
  const touch = matchMedia('(pointer: coarse)').matches
  const views = [...entrance.outlines, ...outlines]
  const lift = touch ? '點「舉票」' : '按右鍵或 Q 舉起門票'
  // One drawing for each stage that has a comparison.
  const puzzles = {
    ticket: {
      comparison: new Comparison(queueSpot, ['window', 'awnings', 'pillars'], views, touch),
      marker: entrance.markers.queue,
      words: '……走散了……鐵門……',
      tip: `站到排隊線上，回頭找售票窗和三色彩棚，再${lift}。`,
    },
    loop: {
      comparison: new Comparison(summitSpot, ['wheel', 'raceway'], views, touch),
      marker: entrance.markers.summit,
      words: '……小朋友……鬼屋旁……',
      tip: `走到鋼網盡頭，往左看，讓摩天輪在左、賽車場在右，再${lift}。`,
    },
    photo: {
      comparison: new Comparison(photoSpot, ['welcome', 'awnings', 'tower'], views, touch, photoFov),
      marker: entrance.markers.photo,
      words: '',
      tip: `站到窗邊往外看，找歡迎牆、彩棚和後面的高樓，再${lift.replace('票」', '照片」').replace('門票', '照片')}。`,
    },
  }
  // The house has hints too, but nothing to hold the ticket up to.
  const searches = {
    lamp: { marker: entrance.markers.lamp, words: '', tip: '剛才轉彎的地方，好像有一盞燈。' },
    mirror: { marker: entrance.markers.mirror, words: '', tip: '對著鏡子，搖搖看手上的燈。' },
  }
  const puzzle = () => {
    const { stage } = player.progress
    if (stage === 'height') return player.hasLamp ? searches.mirror : searches.lamp
    if (player.hasPhoto) return puzzles.photo
    return stage === 'ticket' || stage === 'loop' ? puzzles[stage] : undefined
  }
  const house = new House(entrance.group, entrance.walls)
  house.watch(camera)
  const gates = Object.assign(createGates(entrance.group, entrance.walls), {
    sign: entrance.exitSign, dark: house.dark, staff: house.staff,
  })
  const player = new Player(camera, entrance.walls, entrance.tickets, gates, {
    ticket: puzzles.ticket.comparison, loop: puzzles.loop.comparison, mirror: puzzles.photo.comparison,
  })
  // Taken the first time it is needed, with the awnings as they were that day
  // and nothing of tonight in it.
  const vision = new Vision(() => {
    const level = lantern.lampLevel.value
    const hidden = [...Object.values(entrance.markers), entrance.photo, entrance.notice].filter(item => item.visible)
    for (const item of hidden) item.visible = false
    lantern.lampLevel.value = 0
    entrance.restoreAwnings(1)
    let canvas!: HTMLCanvasElement
    sky.during('sunrise', () => { canvas = takePhoto(renderer, scene) })
    entrance.restoreAwnings(0)
    lantern.lampLevel.value = level
    for (const item of hidden) item.visible = true
    return canvas
  })
  house.watch(vision.eye)
  const truth = new Truth({
    ticket() {
      hand.raise()
      effects.start([{ at: 0.6, text: promise, run: () => sound?.promise() }, { at: 6, text: '' }], 6)
    },
    clank: () => effects.start([{ at: 0, text: '（出口方向）喀。', run: () => sound?.flap() }], 3.2),
    done(again) {
      if (again) sound?.still(false)
      clock.dawn()
    },
  })
  // Whether the photo itself is being remembered over the window.
  let pictured = false
  const remembering = () => pictured && recall.active
  const recall = new Recall()
  const hand = new Hand()
  // What the child thinks shows even with sound captions off.
  const thoughts = new Cues()
  // Passing remarks on the way up. Unlike thoughts they never hold back the goal.
  const remarks = new Cues()
  const effects = new Cues()
  const air = new Cues()
  const clock = new Clock(sky, on => sound?.still(on))
  if (testing) player.testSpeed = testSpeed
  const hud = document.querySelector<HTMLElement>('#hud')!
  const prompt = document.querySelector('#prompt')!
  const showGoal = bindObjective()
  document.body.classList.toggle('touch', touch)
  const stick = document.querySelector<HTMLElement>('#stick')!
  stick.hidden = !touch
  const action = document.querySelector<HTMLElement>(touch ? '#take' : '#action')!
  const raise = document.querySelector<HTMLElement>('#raise')!
  const tip = document.querySelector<HTMLElement>('#tip')!
  const veil = document.querySelector<HTMLElement>('#veil')!
  const reset = document.querySelector<HTMLButtonElement>('#reset')!
  let animation = 0
  let dirty = false
  let previous = 0
  const measure = bindFps()
  const calm = matchMedia('(prefers-reduced-motion: reduce)')

  // Whatever gets its old colour back during the memory.
  let restore = entrance.restoreAwnings
  player.aligned = () => {
    note.left = 0
    pictured = player.progress.clues.photo_aligned
    if (pictured) {
      restore = entrance.restoreAwnings
      recall.start('', 4.5)
      return
    }
    if (player.progress.stage === 'height') {
      // Two broken calls at once, then the way down opens far below.
      remarks.stop()
      const end = broadcast(broadcastOf(player.progress))
      restore = restoreWheel
      recall.start('', end)
      effects.start([
        { at: end + 0.4, text: '［下方月台傳來鐵門打開的聲音］', run: () => sound?.sideGate() },
      ], end + 3.4)
      return
    }
    restore = entrance.restoreAwnings
    recall.start(promise)
    air.stop()
    sound?.promise()
  }

  function broadcast(message: Broadcast) {
    const { lines, chime } = message
    const { starts, end } = schedule(message)
    const captions = lines.map((text, i) => ({ at: starts[i], text: '廣播：' + text }))
    air.start([...(chime ? [{ at: 0, text: '［園區廣播響起三聲提示音］' }] : []), ...captions], end)
    sound?.announce(message)
    return end
  }

  // Waking up. The broadcast replaces these cues once it starts.
  const wake = () => air.start([
    { at: thunderAt, text: '［遠處悶雷，窗框輕震］', run: () => sound?.thunder() },
    { at: announceAt, text: '', run: () => broadcast(broadcastOf(player.progress)) },
  ], announceAt)

  player.took = () => hand.raise()
  player.deposited = () => {
    effects.start([
      { at: deposit.shut, text: '［擋板合上］' }, { at: deposit.gate + 0.3, text: '［鐵門打開］' },
    ], deposit.end + 1.2)
    sound?.deposit()
  }
  // The same ticket and the same time, then the same announcement with one
  // more line. The next goal waits for all of it.
  player.looped = () => thoughts.start([
    { at: arrivalTime, run: () => hand.raise() },
    { at: arrivalTime + 0.4, text: '……票怎麼又在我手上？' },
    { at: arrivalTime + handTime, text: '', run: () => broadcast(broadcastOf(player.progress)) },
  ], arrivalTime + handTime)
  player.refused = () => {
    air.stop()
    sound?.hush()
    sound?.refuse()
    thoughts.start([
      { at: 0.9, text: '……剛才明明還可以。' }, { at: 3.6, text: '', run: () => broadcast(fragment) },
    ], 3.6)
  }
  player.tookLamp = () => {
    // Whatever was said about the dark no longer holds.
    remarks.stop()
    note.left = 0
  }
  player.found = () => {
    note.left = 0
    house.part()
    sound?.cloth()
    effects.start([{ at: 0, text: '［左側的布幕被風掀開］' }], 3)
  }
  // Goals wait until what leads to them has been seen or heard.
  // At the top the goal to get there is already met.
  const telling = () => gates.opening || remembering() || clock.holding || truth.active || (player.progress.stage === 'truth' && effects.active) || (player.progress.stage === 'loop' && player.atTop) ||
    (['loop', 'height'].includes(player.progress.stage) && (thoughts.active || air.active || effects.active))

  // What the child thinks on the way up, once each until the page is reloaded.
  let atopFor = 0
  const thought = { below: false, above: false, dark: false }
  function wonder() {
    // Said again only after walking away and coming back.
    if (player.atDark !== thought.dark) {
      thought.dark = player.atDark
      if (thought.dark) remarks.start([{ at: 0, text: '……好暗。我不敢過去。' }], 3.5)
    }
    if (player.atWire && house.flickerDue) {
      house.flicker()
      sound?.wire()
      effects.start([{ at: 0.2, text: '［鐵網發出細微的金屬聲］' }], flickerTime + 0.6)
    }
    if (player.progress.stage !== 'loop') return
    // Matching the drawing matters more than the remark.
    if (player.atTop && player.raised) thought.above = true
    if (thoughts.active || remarks.active || air.active || recall.active || player.raised) return
    if (!thought.below && player.atPlatformEnd) {
      thought.below = true
      remarks.start([{ at: 0, text: '如果從上面看……會不會就能找到他們？' }], 4.5)
    } else if (!thought.above && player.atTop) {
      thought.above = true
      remarks.start([{ at: 0.4, text: '……一個人都沒有。' }], 4)
    }
  }

  // Counts only time in play where the current drawing can be matched.
  let solving = 0
  let current: ReturnType<typeof puzzle>
  let everRaised = false
  let taught = false
  // Seconds the photo stays in the hand before it is put away.
  let carried = 0
  const slide = 0.5
  let note = { text: '', left: 0 }
  function say(text: string, seconds: number) {
    note = { text, left: seconds }
    dirty = true
  }
  const marked = () => !!puzzle()?.marker.visible
  const tipName = () => !player.searching || marked() || solving < stuckAfter ? ''
    : solving < 2 * stuckAfter ? '提示' : '標示站位'

  function showTip() {
    const name = tipName()
    const now = puzzle()
    if (!name || !now) return
    if (name === '提示') say(now.tip, 8)
    else {
      now.marker.visible = true
      say(now === searches.lamp ? '燈在地上的腳印前面。' : '站到地上的腳印上，朝腳尖的方向看。', 8)
    }
  }

  // The ticket that came back has to be seen before it can be put to use.
  const showing = () => player.progress.stage === 'loop' && hand.active

  function toggleTicket() {
    if (showing() || player.frozen) return
    if (player.canRaise) {
      player.raise()
      hand.lower()
      if (player.hasPhoto) carried = 0
      else everRaised = true
      if (note.text.startsWith('按右鍵')) note.left = 0
    } else if (!player.hasLamp && reached(player.progress, 'entrance') && player.progress.stage !== 'loop' && player.items.includes('ticket'))
      say('票背的圖案已經對過了。', 3)
    dirty = true
  }

  // Everything that moves by itself while playing.
  function tick(seconds: number) {
    if (truth.active) {
      truth.step(seconds)
      dirty = true
    } else if (clock.holding && !recall.active && !thoughts.active && !effects.active) truth.start()
    const frozen = clock.holding || truth.active || remembering()
    if (player.frozen !== frozen) {
      player.frozen = frozen
      dirty = true
    }
    entrance.photo.visible = !player.hasPhoto && !remembering()
    if (carried > 0) {
      carried -= seconds
      dirty = true
    }
    if (truth.mirror) vision.sway(truth.mirrorTime)
    if (note.left > 0 && (note.left -= seconds) <= 0) dirty = true
    const before = tipName()
    if (current !== puzzle()) {
      if (current) current.marker.visible = false
      current = puzzle()
      solving = 0
      taught = false
      dirty = true
    }
    if (player.atTop && current === puzzles.loop) atopFor += seconds
    if (player.guided !== atopFor >= quietFor) {
      player.guided = !player.guided
      dirty = true
    }
    if (player.searching) {
      // Below the hand, so it waits until the hand is down.
      if (!taught && player.canRaise && !player.hasPhoto && (current === puzzles.ticket || (player.guided && player.facingView)) && !everRaised && !touch && !hand.active) {
        taught = true
        say('按右鍵或 Q 舉起門票。', 8)
      }
      solving += seconds
    }
    wonder()
    if (tipName() !== before) dirty = true
    if (gates.moving) {
      gates.step(seconds)
      dirty = true
    }
    if (house.step(seconds, truth.mirror ? {
      waiting: false, held: true, charge: 1, pressed: false, found: true, over: false,
    } : {
      waiting: !reached(player.progress, 'mirror') && !player.hasLamp,
      held: player.hasLamp, charge: player.crank.value, pressed: player.crank.pressed,
      found: reached(player.progress, 'mirror'), over: reached(player.progress, 'truth'),
    }, truth.mirror ? vision.carrier : camera)) dirty = true
    sound?.crank(player.crank.pressed)
    if (hand.active) {
      hand.step(seconds)
      dirty = true
    }
    for (const cues of [thoughts, remarks, effects, air]) cues.step(seconds)
    clock.step(seconds, player.progress, player.ending,
      thoughts.active || remarks.active || air.active || recall.active || player.raised)
    if (sky.changing) {
      sky.step(seconds)
      dirty = true
    }
    if (recall.active) {
      recall.step(seconds)
      restore(recall.colour)
      dirty = true
    }
    zoom(seconds)
    sound?.listen(player.raised && !player.hasPhoto ? player.comparison?.closeness(camera) : undefined)
    updateCaption()
  }

  // Looking through the photo brings the far side of the plaza closer.
  function zoom(seconds: number) {
    const target = (player.raised && player.comparison?.fov) || (remembering() && photoFov) || viewFov
    if (camera.fov === target) return
    const step = 110 * seconds
    camera.fov = calm.matches ? target : camera.fov + Math.max(-step, Math.min(step, target - camera.fov))
    camera.updateProjectionMatrix()
    dirty = true
  }

  function paint() {
    renderer.render(scene, truth.mirror ? vision.eye : camera)
    if (player.raised) player.comparison?.draw(renderer, scene)
    if (entrance.group.visible && !truth.active && !remembering() && !(player.raised && player.hasPhoto)) house.draw(renderer, camera.aspect)
    if (player.hasPhoto && carried > 0) vision.carry(renderer, camera.aspect, calm.matches ? 1 : Math.min(1, carried / slide))
    if (remembering()) vision.overlay(renderer, camera.aspect, recall.colour)
    vision.draw(renderer, camera.aspect, truth)
    hand.draw(renderer, camera.aspect)
  }

  function renderView() {
    const verb = truth.skippable ? '略過' : player.action
    action.hidden = !verb
    const text = touch ? verb : 'E　' + verb
    if (action.textContent !== text) action.textContent = text
    action.classList.toggle('hold', verb === '按住搖燈')
    action.style.setProperty('--held', Math.round(player.crank.value * 100) + '%')
    const message = note.left > 0 ? note.text : player.message
    if (prompt.textContent !== message) prompt.textContent = message
    book.hidden = player.ended
    hud.classList.toggle('watching', player.frozen)
    showTruth()
    stick.classList.toggle('fast', player.running)
    hud.classList.toggle('active', !action.hidden)
    raise.hidden = !touch || !player.canRaise || showing()
    raise.classList.toggle('new', !(player.hasPhoto ? player.photoRaised : everRaised))
    const label = player.raised ? '放下' : player.hasPhoto ? '舉照片' : '舉票'
    if (raise.textContent !== label) raise.textContent = label
    const hintName = tipName()
    tip.hidden = !hintName
    const tipText = touch ? hintName : 'H　' + hintName
    if (tip.textContent !== tipText) tip.textContent = tipText
    veil.style.opacity = String(player.veil)
    paint()
    dirty = false
  }

  const truthText = document.querySelector<HTMLElement>('#truth')!
  const lines = truth.lines.map(() => document.createElement('p'))
  truthText.append(...lines)
  function showTruth() {
    truthText.hidden = !truth.active
    if (!truth.active) return
    truth.lines.forEach(({ text, level }, i) => {
      // Empty until it shows, so it is read out in its turn.
      const now = level > 0 ? text : ''
      if (lines[i].textContent !== now) lines[i].textContent = now
      lines[i].style.opacity = String(level)
    })
  }

  function frame(now: number) {
    if (state !== 'playing') return
    // Idle frames normally skip rendering, which would hide the real cost of the view.
    const seconds = Math.max(0, now - previous) / 1000
    if (player.step(seconds)) dirty = true
    // Long stalls must not eat the memory or jump the hints ahead.
    tick(Math.min(seconds, 0.1))
    if (dirty || measure) renderView()
    showGoal(telling() ? { title: '', detail: '' } : player.goal, seconds)
    measure?.(now - previous)
    previous = now
    animation = requestAnimationFrame(frame)
  }

  function draw() {
    camera.aspect = innerWidth / innerHeight
    const portrait = camera.aspect <= 1
    const distance = portrait ? Math.max(26, 17 / camera.aspect) : Math.max(19, 24 / camera.aspect)
    const x = portrait ? 0 : -distance * camera.aspect * 0.15
    if (!entrance.group.visible) camera.position.set(x, portrait ? 11 : 7, distance)
    camera.updateProjectionMatrix()
    vision.eye.aspect = camera.aspect
    vision.eye.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.setSize(innerWidth, innerHeight, false)
    house.size(canvas.width, canvas.height)
    paint()
  }

  // The title already says so when nothing can be saved at all.
  let warned = !writable
  function store(progress = player.progress, replace = false) {
    save.write(progress, replace)
    if (save.stale) showStale()
    else if (save.failed && !warned) {
      warned = true
      unsaved.textContent = notSaved
      setTimeout(() => { unsaved.textContent = '' }, 6000)
    }
  }
  player.saved = store

  function showTitle() {
    const note = testing ? '測試模式：進度只留在這個分頁，不影響正式存檔。' : writable ? '進度只存在這個瀏覽器，清除網站資料會遺失。'
      : '這個瀏覽器無法儲存，重新整理或關閉頁面會遺失進度。'
    const place = 'progress' in found ? resumePoint(found.progress) : ''
    fresh.hidden = save.stale || !place
    enter.hidden = false
    enter.onclick = begin
    saveNote.textContent = note
    if (save.stale || found.kind === 'newer') {
      enter.textContent = '重新整理'
      enter.onclick = () => location.reload()
      const from = found.kind === 'newer' && found.game ? `（v${found.game}）` : ''
      saveNote.textContent = save.stale ? takenOver : `這份存檔來自較新版本${from}，請重新整理以更新遊戲。`
    } else if (found.kind === 'lost') {
      enter.textContent = '新遊戲'
      enter.onclick = () => confirm.showModal()
      saveNote.textContent = '存檔損壞，無法還原。'
    } else if ('progress' in found) {
      next = { progress: found.progress, fresh: false }
      const small = document.createElement('small')
      small.textContent = place
      enter.replaceChildren(found.kind === 'ok' ? '繼續' : '還原並繼續', small)
      if (found.kind !== 'ok')
        saveNote.textContent = `${found.kind === 'damaged' ? '存檔損壞' : '找不到存檔'}，可還原到上一次存檔：${place}。`
    }
  }

  function showStale() {
    if (state === 'title') {
      confirm.close()
      return showTitle()
    }
    pause()
    if (state !== 'paused') return
    // Closing the book lands here without passing through the pause menu.
    menu.hidden = false
    updateMenu()
  }
  save.watch(showStale)

  fresh.onclick = () => confirm.showModal()
  document.querySelector<HTMLButtonElement>('#keep')!.onclick = () => confirm.close()
  document.querySelector<HTMLButtonElement>('#discard')!.onclick = () => {
    confirm.close()
    next = { progress: newProgress(), fresh: true }
    begin()
  }

  let state: 'title' | 'locking' | 'playing' | 'paused' | 'reading' | 'failed' = 'title'
  function interact() {
    if (truth.skip()) {
      hand.stop()
      effects.stop()
      sound?.hush()
    } else player.interact()
    // A paper opens the reader, which has drawn the view already.
    if (state === 'playing') renderView()
  }

  const clearTouch = touch ? bindTouch(canvas, player, {
    playing: () => state === 'playing',
    look(dx, dy) {
      const scale = speed.valueAsNumber * 0.32 / innerHeight * camera.fov / viewFov
      player.look(dx * scale, dy * scale)
      dirty = true
    },
    take: () => interact(),
    drop: () => player.crank.release(),
    raise: toggleTicket,
    tip: showTip,
    pause: () => pause('觸控已中斷。'),
  }) : undefined
  const pauseButton = document.querySelector<HTMLButtonElement>('#pause')!
  pauseButton.onpointerdown = event => {
    if (event.pointerType === 'touch' && !event.isPrimary) pause()
  }
  pauseButton.onclick = () => pause()
  let sound: ParkSound | undefined
  let timer = 0
  const lockError = '無法取得滑鼠控制，請點「繼續」再試一次。'

  function suspend(next: 'paused' | 'reading') {
    state = next
    clearTouch?.()
    player.stop()
    cancelAnimationFrame(animation)
    hud.hidden = true
    pauseButton.hidden = true
    if (travel) travel.opener.hidden = true
    clearInterval(timer)
    sound?.listen()
    sound?.crank(false)
    void sound?.pause()
    veil.style.opacity = '0'
    truthText.hidden = true
    // The drawing is put away, so it must not stay behind the menu.
    paint()
    if (document.pointerLockElement === canvas) document.exitPointerLock()
    caption.textContent = hint.textContent = hour.textContent = ''
  }

  function updateMenu(reason = '') {
    const portrait = touch && innerHeight > innerWidth
    notice.textContent = save.stale ? takenOver : portrait ? '請將手機轉至橫向，再點「繼續」。' : reason
    document.querySelector('#saveState')!.textContent = save.failed && !save.stale ? notSaved : ''
    resume.textContent = save.stale ? '重新整理' : '繼續'
    resume.disabled = portrait && !save.stale
    reset.disabled = portrait || save.stale || !entrance.group.visible || player.ended
  }

  function pause(reason = '') {
    if (state !== 'playing' && state !== 'locking' && state !== 'reading') return
    if (state === 'reading') {
      reader.close()
      travel?.dialog.close()
      endReplay()
    }
    suspend('paused')
    save.retry()
    updateMenu(reason)
    menu.hidden = false
    resume.focus()
  }

  const book = document.querySelector<HTMLButtonElement>('#book')!
  // Only what the book played is cut short. Anything held by opening it goes on.
  let replayed = false
  function endReplay() {
    if (replayed) sound?.hush()
    replayed = false
  }
  const { reader, open, read } = bindBook(player, () => vision.photo, what => {
    // Silent phones still get the words on the page.
    sound?.play().then(() => {
      if (state === 'reading') {
        replayed = true
        air.stop()
        if (what === 'promise') sound?.promise()
        else sound?.announce(broadcastOf(player.progress))
      }
      else if (state !== 'playing') void sound?.pause()
    }).catch(() => {})
  }, () => {
    closeBook()
    truth.start(true)
    sound?.still(true)
    begin()
  })
  player.opened = item => {
    if (state !== 'playing') return
    suspend('reading')
    read(item, () => {
      closeBook()
      player.finish(item)
      if (item === 'photo') carried = 2 + (calm.matches ? 0 : slide)
      begin()
    })
  }
  if (!touch) {
    book.textContent = 'Tab　物品冊'
    player.raiseKey = '按右鍵或 Q '
  }

  function closeBook() {
    reader.close()
    endReplay()
    state = 'paused'
  }

  function openBook() {
    if (state !== 'playing' || player.frozen) return
    suspend('reading')
    open()
  }

  book.onclick = openBook
  book.onpointerdown = event => {
    if (event.pointerType === 'touch' && !event.isPrimary) openBook()
  }
  document.querySelector<HTMLButtonElement>('#close')!.onclick = () => {
    closeBook()
    begin()
  }
  reader.oncancel = event => {
    event.preventDefault()
    pause()
  }

  // A jump must not carry over anything from the place or stage before it.
  function settle() {
    recall.stop()
    pictured = false
    if (truth.active) sound?.still(false)
    truth.stop()
    clock.dawn()
    hand.stop()
    gates.finish()
    house.finish()
    for (const cues of [thoughts, remarks, effects, air]) cues.stop()
    entrance.restoreAwnings(0)
    restoreWheel(0)
    sound?.hush()
    solving = note.left = 0
    thought.below = thought.above = thought.dark = false
    atopFor = 0
    for (const { marker } of [...Object.values(puzzles), ...Object.values(searches)]) marker.visible = false
  }
  const travel = testing ? bindTesting({
    open() {
      if (state !== 'playing') return
      suspend('reading')
      travel!.show(player.progress.stage, player.ended)
    },
    close() {
      state = 'paused'
      begin()
    },
    pause: () => pause(),
    go(place) {
      settle()
      // Past the point where nobody gets without the lamp.
      if (place.name === '布幕前' && player.progress.stage === 'height') player.takeLamp()
      player.place(place)
    },
    load(progress) {
      settle()
      player.load(progress)
      clock.load(progress)
      store()
    },
  }) : undefined

  function updateCaption() {
    const text = thoughts.text || remarks.text || (!subtitles.checked ? ''
      : recall.caption || effects.text || air.text || (player.raised && !player.hasPhoto ? murmur(player.comparison?.closeness(camera) ?? 0, puzzle()?.words ?? '') : sound?.caption() ?? ''))
    if (caption.textContent !== text) caption.textContent = text
    if (hour.textContent !== clock.text) hour.textContent = clock.text
    hour.style.opacity = String(clock.opacity)
  }

  function play() {
    if (state !== 'locking') return
    if (document.hidden || (touch && innerHeight > innerWidth) || save.check()) return pause()
    const entering = !entrance.group.visible
    const waking = entering && next.progress.stage === 'awake'
    state = 'playing'
    if (entering) {
      entrance.group.visible = true
      enterPark()
      camera.far = 320
      camera.fov = viewFov
      camera.updateProjectionMatrix()
      player.load(next.progress)
      clock.load(next.progress)
      // Continuing an intact save has nothing to write yet.
      if (next.fresh || found.kind !== 'ok') store(next.progress, next.fresh)
    }
    hud.hidden = false
    renderView()
    previous = performance.now()
    animation = requestAnimationFrame(frame)
    pauseButton.hidden = !touch
    if (travel) travel.opener.hidden = !touch
    if (entering) hint.textContent = touch ? '左側移動，外圈快走\n右側滑動環視' : 'WASD 移動　Shift 快走　滑鼠環視　Esc 暫停' + (testing ? '　T 測試' : '')
    const silent = () => {
      if (timer !== session) return
      clearInterval(timer)
      if (state === 'playing') hint.textContent = '音訊無法啟動，請暫停後再點繼續重試'
    }
    const started = performance.now()
    const session = window.setInterval(() => {
      const elapsed = performance.now() - started
      if (elapsed <= 4500) return
      hint.textContent = ''
      clearInterval(timer)
    }, 100)
    timer = session
    try {
      sound ??= new ParkSound(() => pause('音訊已中斷，請點「繼續」恢復。'), waking ? announceAt + schedule(broadcastOf(player.progress)).end : 0)
      sound.volume(volume.valueAsNumber)
      void sound.play().then(() => {
        if (state === 'playing' && timer === session) updateCaption()
      }).catch(silent)
    } catch {
      silent()
    }
    if (waking) wake()
  }

  function begin() {
    if (state !== 'paused' && state !== 'title') return
    if (save.check()) return showStale()
    state = 'locking'
    header.hidden = footer.hidden = menu.hidden = true
    if (touch) {
      play()
      return
    }
    try {
      canvas.requestPointerLock()?.catch(() => {
        if (state === 'locking') pause(lockError)
      })
    } catch {
      pause(lockError)
    }
  }

  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement !== canvas) {
      if (state !== 'reading') pause()
    } else if (state === 'locking') play()
    else if (state !== 'playing') document.exitPointerLock()
  })
  document.addEventListener('pointerlockerror', () => {
    if (state === 'locking') pause(lockError)
  })
  document.addEventListener('mousemove', event => {
    if (state !== 'playing' || document.pointerLockElement !== canvas) return
    const sensitivity = speed.valueAsNumber * 0.0004 * camera.fov / viewFov
    player.look(event.movementX * sensitivity, event.movementY * sensitivity)
    dirty = true
  })
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') return pause()
    if (event.code === 'KeyT' && travel?.dialog.open && !event.repeat) return travel.leave()
    if (state !== 'playing' || document.pointerLockElement !== canvas) return
    if (event.code === 'Tab' && !player.ended) {
      event.preventDefault()
      if (!event.repeat) openBook()
      return
    }
    if (event.repeat) return
    player.key(event.code, true)
    if (event.code === 'KeyE') interact()
    if (event.code === 'KeyQ') toggleTicket()
    if (event.code === 'KeyH') showTip()
    if (event.code === 'KeyT') travel?.opener.click()
  })
  document.addEventListener('mousedown', event => {
    if (event.button === 2 && state === 'playing' && document.pointerLockElement === canvas) toggleTicket()
  })
  document.addEventListener('keyup', event => {
    player.key(event.code, false)
    if (event.code === 'KeyE') player.crank.release()
  })
  reset.onclick = () => {
    player.reset()
    draw()
    updateMenu(`已回到${player.checkpoint.name}。`)
    resume.focus()
  }
  window.addEventListener('blur', () => pause())
  window.addEventListener('pagehide', () => pause())
  document.addEventListener('freeze', () => pause())
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause()
  })
  canvas.addEventListener('webglcontextlost', () => {
    pause()
    state = 'failed'
    fail('繪圖連線中斷，請重新載入。')
  })
  resume.onclick = () => save.stale ? location.reload() : begin()
  draw()
  showTitle()
  status.textContent = (testing ? '測試模式 / ' : '') + 'E03 / v' + version + ' · WebGL 2'
  const ready = performance.now()
  window.addEventListener('load', () => {
    const entries = ['navigation', 'resource'].flatMap(type =>
      performance.getEntriesByType(type) as PerformanceResourceTiming[])
    const bytes = entries.reduce((total, entry) => total + entry.transferSize, 0)
    const size = bytes ? (bytes / 1000).toFixed(1) + ' kB' : '快取或無資料'
    status.textContent += ' · ' + (ready / 1000).toFixed(2) + ' s · ' + size
  }, { once: true })
  window.addEventListener('resize', () => {
    if (touch && innerHeight > innerWidth) pause()
    if (state === 'paused' && touch) updateMenu()
    draw()
    dirty = true
  })
}

try {
  start()
} catch (error) {
  console.error(error)
  fail('場景初始化失敗，請使用支援 WebGL 2 的瀏覽器重試。')
}
