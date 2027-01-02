import { openAt } from './ambience'
import { createGates, swingTime } from './gates'
import { bindBook } from './book'
import { loadFonts } from './fonts'
import { bindFps } from './fps'
import { Carousel } from './carousel'
import { Climb } from './climb'
import { onClimb } from './coaster'
import { Cues } from './cues'
import { Cups } from './cups'
import { Daylight } from './daylight'
import { Drawer } from './drawer'
import { Judge } from './judge'
import { Flashlight } from './flashlight'
import { House } from './house'
import { Inspect } from './inspect'
import { lantern } from './lantern'
import { loadPortrait } from './paper'
import { fovFor } from './view'
import { Models } from './models'
import { Octopus } from './octopus'
import { News } from './news'
import { Opening } from './opening'
import { grassAt, Reeds } from './reeds'
import { heardFrom } from './ride'
import { Quake } from './quake'
import { newProgress, resumePoint, searched, worldOf } from './progress'
import { Save } from './save'
import { Steps, Straggler } from './steps'
import { bindSettings } from './settings'
import { bindTesting, testing, testSpeed } from './testing'
import { bindTouch } from './touch'
import { Ending } from './ending'
import { Closeup, finding, giving, shots } from './closeup'
import { createEntrance } from './entrance'
import { crackAfter, gateAfter, Player } from './player'
import { ParkSound, type Floor } from './sound'
import { Tapes } from './tapes'
import { pavedAt } from './ground'
import * as THREE from 'three'
import { version } from '../package.json'
import { createPark } from './park'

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
const hint = document.querySelector('#hint')!
const dawnTime = 20
const takenOver = '另一個分頁已更新進度，請重新整理後再繼續。'
const notSaved = '進度無法儲存，關閉頁面會遺失。'
function fail(message: string) {
  header.hidden = menu.hidden = true
  footer.hidden = retry.hidden = false
  status.textContent = message
}

function start() {
  const touch = matchMedia('(pointer: coarse)').matches
  const settings = bindSettings(touch)
  const { volume, speed, fov, light, quality, subtitles } = settings
  const context = canvas.getContext('webgl2', { antialias: true })
  if (!context) {
    fail('無法啟用 WebGL 2，請檢查硬體加速或改用其他裝置。')
    return
  }
  const renderer = new THREE.WebGLRenderer({ canvas, context })
  // Only so that the brightness setting reaches every material.
  renderer.toneMapping = THREE.LinearToneMapping
  const sky = new Daylight()
  const { scene, wheel, enterPark, frameTitle, breathe } = createPark(sky.uniforms, sky.fog)
  const save = new Save(() => testing ? sessionStorage : localStorage, version)
  const found = save.find()
  const { writable } = save
  // A new game replaces the old files only once the park is actually entered.
  let next = { progress: newProgress(), fresh: true }
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 420)
  const sight = () => fovFor(fov.valueAsNumber, innerWidth / innerHeight)

  const entrance = createEntrance()
  entrance.group.visible = false
  sky.bind(entrance)
  scene.add(entrance.group)
  const house = new House(entrance.group)
  const flashlight = new Flashlight(entrance.group)
  const reeds = new Reeds(entrance.group)
  const gates = createGates(entrance.group, entrance.walls)
  const carousel = new Carousel(entrance.group, entrance.walls, entrance.marks.filter(mark => mark.name === 'carousel'), camera)
  const cups = new Cups(entrance.group, camera)
  const octopus = new Octopus(entrance.group, camera)
  const judge = new Judge(entrance.group, camera)
  const drawer = new Drawer(entrance.group, camera)
  const models = new Models(renderer, entrance.group, entrance.marks, entrance.areas, { carousel, cups, octopus, house: judge, office: drawer, torch: flashlight, wheel })
  const climb = new Climb(entrance.group, camera)
  const rides = [carousel, cups, octopus, climb, judge, drawer]
  const player = new Player(camera, entrance.walls, entrance.scrap, rides, gates)
  const quake = new Quake(entrance.span)
  const steps = new Steps()
  const straggler = new Straggler()
  const inspect = new Inspect()
  const news = new News()
  const opening = new Opening()
  const ending = new Ending()
  const closeup = new Closeup()
  // Nothing can be done or looked at but what is shown.
  const held = () => news.active || opening.active || inspect.active || flashlight.lifting || ending.holding || closeup.active
  const effects = new Cues()
  if (testing) player.testSpeed = testSpeed
  const hud = document.querySelector<HTMLElement>('#hud')!
  const foundLine = document.querySelector<HTMLElement>('#found')!
  const prompt = document.querySelector('#prompt')!
  document.body.classList.toggle('touch', touch)
  const stick = document.querySelector<HTMLElement>('#stick')!
  stick.hidden = !touch
  const action = document.querySelector<HTMLElement>(touch ? '#take' : '#action')!
  const reset = document.querySelector<HTMLButtonElement>('#reset')!
  let animation = 0
  let dirty = false
  let previous = 0
  const measure = bindFps()
  models.ready = () => {
    if (state === 'title') draw()
    dirty = true
    showScenery()
  }
  const scenery = document.querySelector<HTMLElement>('#scenery')!
  const refetch = document.querySelector<HTMLButtonElement>('#refetch')!
  // In the pause menu. Until something is here, plain shapes stand in for it.
  function showScenery() {
    const { missing, failed } = models
    scenery.textContent = failed.size ? `有 ${failed.size} 處場景沒有載入，請檢查網路。` : missing ? '其餘場景還在載入，可以先玩。' : ''
    refetch.hidden = !failed.size
  }
  refetch.onclick = () => {
    models.retry()
    showScenery()
  }

  inspect.rustle = () => sound?.paper()
  // With his name on it everything falls silent, there and then.
  inspect.calm = () => calm.matches
  inspect.joined = piece => { if (piece === 'office') thin(0.4) }
  news.dark = () => { header.hidden = footer.hidden = true }
  news.change = () => {
    news.caption(subtitles.checked)
    sound?.news(news.level)
    sound?.paper()
  }
  news.leave = () => {
    sound?.news(0)
    if (!touch) lockMouse()
  }
  news.done = () => {
    sound?.news()
    player.stop()
    hud.hidden = false
    pauseButton.hidden = !touch
    if (travel) travel.opener.hidden = !touch
    opening.start()
    dirty = true
  }
  opening.done = showTicket
  player.entryChanged = action => {
    if (action === '開門') {
      say('鎖住了……', 1.8)
      entrance.scrap.blow(0)
      closeup.start(camera, shots.scrap)
      effects.start([
        { at: 0, text: '［鐵門哐啷一聲，紋絲不動］', run: () => sound?.tryGate() },
        { at: finding.wind, text: '［一張紙從門外吹進來］', run: () => sound?.paper() },
      ], 4)
      return
    }
    // Held up long enough to read, and then the gate answers by itself.
    sound?.paper()
    note.left = 0
    inspect.first(() => {
      closeup.start(camera, shots.gate)
      effects.start([
        { at: giving.lock, text: '［門鎖響了一聲］', run() {
          sound?.bolt()
          say('喀。', 1.2)
        } },
        { at: crackAfter, text: '［鐵門開了一點］', run: () => sound?.crack() },
        { at: giving.end, run: () => say('門開了一點……', 2.3) },
        { at: giving.end + 2.4, text: '', run: () => say('是因為這張紙？', 2.5) },
        { at: giving.end + 5, run: () => say('找到其他的，說不定就能出去了。', 4) },
      ], giving.end + 9)
    })
  }
  // The paper on its way in, while the view goes down to it.
  function carry() {
    const { time } = closeup
    if (closeup.shows(shots.scrap))
      entrance.scrap.blow(calm.matches ? Number(time >= finding.landed) : THREE.MathUtils.smoothstep(time, finding.wind, finding.landed))
  }
  function showTicket() {
    sound?.paper()
    inspect.ticket(() => {
      player.pocketTicket()
      say(player.goal.title, 3)
      showHint()
    })
  }
  // Already saved. The park waits until the paper is put away.
  player.pickedUp = () => {
    flashlight.pick(camera, calm.matches)
    if (flashlight.lifting) {
      const { x, z } = camera.position
      player.place({ x, z, yaw: -0.24, pitch: 0.035 })
    }
    dirty = true
  }
  function shutter(opening: boolean) {
    const moves = { at: 0, text: opening ? '［遠處的鐵捲門升起］' : '［身後的鐵捲門降下］',
      run: () => sound?.shutter(heardFrom(camera, 52, 27)) }
    // Its draught goes through the paper children in the hall, just this once.
    effects.start(opening ? [moves] : [moves, { at: rustled, text: '［身後傳來紙張沙沙作響］',
      run: () => sound?.rustle(heardFrom(camera, 50.9, 22.4)) }], opening ? 5 : rustled + 3.6)
  }
  const rustled = 1.6
  player.closedBehind = () => shutter(false)
  player.found = piece => {
    sound?.paper()
    inspect.join(piece, player.progress.pieces, () => {
      if (piece === 'climb') say('十五年前……？', 3.5)
      if (piece !== 'office') {
        thin(thinning)
        if (piece !== 'house' && worldOf(player.progress).houseOpen) shutter(true)
        if (searched(player.progress) === 5) straggler.arm()
        return
      }
      // The way out opens by itself. Nothing is left to be found in here.
      effects.start([
        { at: 1.2, text: '［側門打開的聲音］', run() {
          gates.release()
          sound?.sideGate()
          say('側門開了。' + player.goal.title, 4)
        } },
      ], 4.5)
      sky.go('dawn', dawnTime)
    })
  }
  // The same gate once more, with nothing missing. Already saved.
  inspect.found = said => showFound(said ? '找到了。' : '')
  player.opened = () => {
    sound?.paper()
    note.left = 0
    inspect.whole(() => {
      effects.start([
        // The same as when the first corner was picked up.
        { at: 0.3, text: '［門鎖響了一聲］', run() {
          sound?.bolt()
          say('喀。', 1.6)
        } },
        { at: gateAfter, text: '［鐵門打開］', run: () => sound?.gate() },
        { at: gateAfter + swingTime + 1, text: '［清晨的鳥鳴］', run: () => sound?.wake(true, 6) },
      ], gateAfter + swingTime + 5)
      sky.go('morning', dawnTime)
    })
  }
  closeup.done = pose => {
    camera.fov = sight()
    camera.updateProjectionMatrix()
    player.place(pose)
    player.sync()
  }
  function showFound(text: string) {
    if (text) foundLine.textContent = text
    foundLine.classList.toggle('shown', !!text)
  }
  player.left = () => {
    effects.stop()
    sound?.stopShutter()
    showFound('')
    sound?.wake(true, 3)
    ending.start()
    sky.go('misty', 2.4)
  }
  // The park, with nobody there to hold the light.
  ending.cut = () => {
    player.stop()
    entrance.notice(false)
    lantern.lampLevel.value = 0
    sound?.surround({ life: 1, wind: 1 })
    sky.go('sunrise', 6)
  }
  ending.fade = seconds => sound?.wake(false, seconds)
  ending.done = () => {
    suspend('over')
    document.querySelector<HTMLElement>('#end')!.hidden = false
  }
  // Last of all, after what there is to read.
  const again = document.querySelector<HTMLElement>('#again')!
  again.onclick = () => location.reload()
  again.onanimationend = () => again.focus()

  settings.changed = () => {
    sound?.volume(volume.valueAsNumber)
    draw()
  }
  // From the title or the pause menu, and back to it. The menu makes way so
  // that the park shows what a change does.
  for (const name of ['options', 'credits']) {
    const dialog = document.querySelector<HTMLDialogElement>('#' + name)!
    for (const opener of document.querySelectorAll<HTMLButtonElement>(`[data-open=${name}]`)) opener.onclick = () => {
      dialog.showModal()
      dialog.scrollTop = 0
      menu.hidden = true
      dialog.onclose = () => {
        menu.hidden = state !== 'paused'
        opener.focus()
      }
    }
    dialog.querySelector<HTMLButtonElement>('.close')!.onclick = () => dialog.close()
  }

  // Darker and quieter with every piece, wherever it was found.
  const thinning = 7
  function thin(seconds: number) {
    const found = player.progress.pieces.length
    sky.darken(searched(player.progress), seconds)
    sound?.thin(found, seconds)
  }

  // Straight to what progress says.
  function restore() {
    quake.load(player.progress.shaken)
    thin(0)
    sound?.wake(player.progress.posted, 0)
  }

  let note = { text: '', left: 0 }
  function say(text: string, seconds: number) {
    note = { text, left: seconds }
    dirty = true
  }
  const last = new THREE.Vector2()
  // Someone keeps step from the first piece on. Once the last one is found
  // there is no sound of walking at all. If the first was at the top of the
  // climb, nobody is there until the way down.
  function walk(seconds: number) {
    const { x, z } = camera.position
    const walked = Math.hypot(x - last.x, z - last.y)
    last.set(x, z)
    // Anything faster is a jump or the test speed.
    const beat = steps.step(walked < 4 * seconds ? walked : 0, seconds, player.running)
    const open = openAt(x, z, camera.position.y)
    sound?.surround(open)
    if (worldOf(player.progress).sideOpen) return
    // Concrete inside and on the platform. Weeds have crept over every edge.
    const floorAt = (): Floor => onClimb(x, z) ? 'metal' : open.life < 1 || camera.position.y > 1.5 || pavedAt(entrance.areas, x, z) > 0 && !grassAt(x, z) ? 'stone' : 'grass'
    const found = searched(player.progress)
    const followed = found > 0 && carousel.table.state !== 'alone' && !(found === 1 && climb.lingering) && !quake.hushed
    if (followed && straggler.step(beat, steps.still, carousel.lag))
      sound?.another(floorAt(), Math.max(1, carousel.distance - 0.7))
    if (beat) sound?.step(floorAt(), followed ? { delay: beat * carousel.lag, back: carousel.distance } : undefined)
  }
  // Half way down from the crest, without any warning. The eyes stay still for
  // whoever asked for less motion.
  function tremble(seconds: number) {
    if (quake.arrived(camera.position, player.climbing) && player.jolt()) {
      sound?.stopShutter()
      quake.start()
      straggler.wait()
      effects.start([{ at: 0, text: '［整座鐵道重重晃了一下］', run: () => sound?.quake() }], 4)
    }
    if (!quake.step(seconds, calm.matches)) return
    if (!calm.matches) {
      player.toss(quake.sway)
      camera.fov = sight() + quake.sway.wide
      camera.updateProjectionMatrix()
    }
    dirty = true
  }
  // Heard from a little way off, before the cabin itself is noticed.
  const earshot = 16
  let noticed = false
  function swing(seconds: number) {
    const { moved, creaked } = octopus.step(seconds)
    if (creaked && octopus.heard.away < earshot) {
      sound?.creak(octopus.heard)
      if (!noticed && !effects.active) effects.start([{ at: 0, text: '［座艙晃動的吱嘎聲］' }], 3)
      noticed = true
    }
    return moved
  }
  function bounce() {
    const hard = cups.landed
    if (!hard) return
    const { x, z } = cups.ball.place
    sound?.bounce(heardFrom(camera, x, z), hard)
    if (hard === 1) effects.start([{ at: 0, text: '［東西落地的聲音］' }], 3)
  }
  // The paper comes out in small jerks and is in hand once it is free.
  const jerks = 4
  function pull(seconds: number) {
    const before = Math.floor(judge.share * jerks)
    const { moved, out, knocked } = judge.step(seconds)
    if (moved) dirty = true
    if (out) player.interact()
    else if (Math.floor(judge.share * jerks) > before) sound?.paper()
    if (knocked) effects.start([{ at: 0, text: '［手垂下來，本子輕輕合上］', run: () => sound?.knock() }], 3)
  }
  function turn(seconds: number) {
    const { table } = carousel
    const { state, haunted } = table
    if (carousel.step(seconds)) dirty = true
    sound?.bearing('carousel', table.speed, carousel.heard)
    if (table.state !== state) {
      dirty = true
      if (table.state === 'ready') sound?.halt()
      if (table.state === 'still') effects.start([{ at: 0, text: '［轉台停了］', run: () => sound?.halt() }], 3)
    }
    if (table.haunted && !haunted) effects.start([{ at: 0.6, text: '［轉台自己轉了起來］' }], 4)
    for (const [ride, pitch] of [[cups, 1.5], [octopus, 1.2]] as const) {
      const { done } = ride.work
      const moved = ride === cups ? cups.step(seconds) : swing(seconds)
      if (moved) dirty = true
      sound?.bearing(ride.piece, ride.work.speed, ride.heard, pitch)
      if (!done && ride.work.done) sound?.halt()
    }
  }

  // No fog indoors. It comes and goes over a step or two at the door.
  function shelter(seconds = Infinity) {
    const { outside } = lantern, to = openAt(camera.position.x, camera.position.z, 0).life < 1 ? 0 : 1
    if (outside.value === to) return
    outside.value = THREE.MathUtils.clamp(to, outside.value - 1.5 * seconds, outside.value + 1.5 * seconds)
    dirty = true
  }

  // Everything that moves by itself while playing.
  function tick(seconds: number) {
    if (news.active) return news.step(seconds)
    if (opening.active || inspect.active) {
      // The wake-up text fades in the DOM over a stationary view.
      opening.step(seconds)
      if (inspect.active) {
        inspect.step(seconds)
        dirty = true
      }
      return updateCaption()
    }
    if (ending.active) {
      dirty = true
      ending.step(seconds, camera, calm.matches)
      if (ending.holding) {
        sky.step(seconds)
        reeds.step(seconds, camera.position)
        if (stirring()) wheel.step(seconds, camera)
        return updateCaption()
      }
    }
    tremble(seconds)
    walk(seconds)
    turn(seconds)
    pull(seconds)
    bounce()
    if (climb.step(seconds)) dirty = true
    const { moved, rattled, gave } = drawer.step(seconds)
    if (moved) dirty = true
    if (rattled || gave) sound?.rattle(gave)
    if (note.left > 0 && (note.left -= seconds) <= 0) dirty = true
    if (gates.opening) {
      gates.step(seconds)
      dirty = true
    }
    if (flashlight.step(camera, player.progress.hasLamp, gates.lampReady, seconds, calm.matches, quality.value === 'low')) dirty = true
    if (closeup.active) {
      closeup.step(seconds, camera, calm.matches, sight())
      carry()
      dirty = true
    }
    shelter(seconds)
    if (reeds.step(seconds, camera.position)) dirty = true
    if (house.step(seconds, worldOf(player.progress).sideOpen, camera.position)) dirty = true
    effects.step(seconds)
    if (sky.changing) {
      sky.step(seconds)
      dirty = true
    }
    // Slow drift at 12 Hz. Leave idle frames alone indoors and on low quality.
    if (stirring() && lantern.outside.value > 0) {
      fogElapsed += seconds
      if (fogElapsed >= 1 / 12) {
        lantern.drift.value = (lantern.drift.value + fogElapsed / 600) % 2
        fogElapsed = 0
        dirty = true
      }
    }
    // The cabins in the wind, only while they are looked at.
    if (stirring() && wheel.step(seconds, camera)) dirty = true
    if (stirring() && entrance.flutter(seconds, camera.position)) dirty = true
    // Close by, the piece in the wind is drawn all the time anyway.
    if (!calm.matches && entrance.sway(seconds, camera, stirring())) dirty = true
    updateCaption()
  }
  // Not on a weak device, nor for whoever asked for less of it.
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const stirring = () => quality.value !== 'low' && !calm.matches
  // The title stands still but for the wind. Half the frames are enough.
  let fogElapsed = 0
  let breath = 0
  function idle(now: number) {
    if (entrance.group.visible) return
    requestAnimationFrame(idle)
    if (document.hidden || !stirring() || now - breath < 32) return
    breathe(Math.min(0.1, (now - breath) / 1000), camera)
    breath = now
    paint()
  }

  // Of the last picture, for ?fps. The torch is not counted.
  const drawn = { calls: 0, triangles: 0 }
  function paint() {
    const { aside } = player
    camera.position.z += aside
    flashlight.shadows(renderer, quality.value === 'low')
    renderer.render(scene, flashlight.lifting ? flashlight.pickView : camera)
    camera.position.z -= aside
    const { calls, triangles } = renderer.info.render
    Object.assign(drawn, { calls, triangles })
    flashlight.draw(renderer)
  }

  function renderView() {
    if (news.active) return
    const verb = opening.active || closeup.active ? '' : inspect.active ? inspect.action : player.action
    action.hidden = !verb
    const text = touch ? verb : 'E　' + verb
    if (action.textContent !== text) action.textContent = text
    action.classList.toggle('hold', verb.startsWith('按住'))
    action.style.setProperty('--held', Math.round((player.ride?.share ?? 0) * 100) + '%')
    // Nothing about a gate that is only just about to move.
    const message = note.left > 0 ? note.text : closeup.active || inspect.active ? '' : player.message
    if (prompt.textContent !== message) prompt.textContent = message
    book.hidden = closeup.active || player.ended || inspect.active || opening.active
    stick.classList.toggle('fast', player.running)
    hud.classList.toggle('active', !action.hidden)
    hud.classList.toggle('watching', ending.holding)
    hud.classList.toggle('close', closeup.active || inspect.finding)
    paint()
    dirty = false
  }

  function frame(now: number) {
    if (state !== 'playing') return
    // Idle frames normally skip rendering, which would hide the real cost of the view.
    const seconds = Math.max(0, now - previous) / 1000
    if (!held() && player.step(seconds)) dirty = true
    // Long stalls must not eat the memory or jump the hints ahead.
    tick(Math.min(seconds, 0.1))
    if (state !== 'playing') return
    if (dirty || measure) renderView()
    measure?.(now - previous, drawn)
    previous = now
    animation = requestAnimationFrame(frame)
  }

  function draw() {
    camera.aspect = innerWidth / innerHeight
    const portrait = camera.aspect <= 1
    const distance = portrait ? Math.max(26, 17 / camera.aspect) : Math.max(19, 24 / camera.aspect)
    const x = portrait ? 0 : -distance * camera.aspect * 0.15
    if (!entrance.group.visible) {
      camera.position.set(x, portrait ? 11 : 7, distance)
      frameTitle(camera)
    } else if (!ending.outside && !closeup.active) camera.fov = sight()
    camera.updateProjectionMatrix()
    const low = quality.value === 'low'
    lantern.variedMist.value = !low
    renderer.setPixelRatio(Math.min(devicePixelRatio, low ? 1.35 : 2))
    renderer.toneMappingExposure = light.valueAsNumber / 100
    models.sparse(low)
    models.reduce(touch && low)
    reeds.sparse(low)
    renderer.setSize(innerWidth, innerHeight, false)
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
    } else if (found.kind === 'lost' || found.kind === 'old') {
      enter.textContent = '新遊戲'
      enter.onclick = () => confirm.showModal()
      saveNote.textContent = found.kind === 'old' ? '故事已經改版，舊進度無法接續，請重新開始。' : '存檔損壞，無法還原。'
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

  let state: 'title' | 'locking' | 'playing' | 'paused' | 'reading' | 'over' | 'failed' = 'title'
  const drop = () => rides.forEach(ride => ride.release())
  function interact() {
    if (news.active || flashlight.lifting) return
    if (opening.active) opening.skip()
    else if (inspect.active) inspect.press()
    else player.interact()
    renderView()
  }

  const clearTouch = touch ? bindTouch(canvas, player, {
    playing: () => state === 'playing',
    look(dx, dy) {
      if (held()) return
      // The same for a finger whichever way the phone is held.
      const scale = speed.valueAsNumber * 0.32 / Math.min(innerWidth, innerHeight)
      player.look(dx * scale, dy * scale)
      dirty = true
    },
    take: () => interact(),
    drop,
    pause: () => pause('觸控已中斷。'),
  }) : undefined
  const pauseButton = document.querySelector<HTMLButtonElement>('#pause')!
  pauseButton.onpointerdown = event => {
    if (event.pointerType === 'touch' && !event.isPrimary) pause()
  }
  pauseButton.onclick = () => pause()
  const tapes = new Tapes()
  let sound: ParkSound | undefined
  let timer = 0
  const lockError = '無法取得滑鼠控制，請點「繼續」再試一次。'

  function suspend(next: 'paused' | 'reading' | 'over') {
    state = next
    news.pause(true)
    header.hidden = footer.hidden = true
    clearTouch?.()
    player.stop()
    drop()
    cancelAnimationFrame(animation)
    hud.hidden = true
    pauseButton.hidden = true
    if (travel) travel.opener.hidden = true
    clearInterval(timer)
    void sound?.pause()
    if (document.pointerLockElement === canvas) document.exitPointerLock()
    caption.textContent = hint.textContent = ''
  }

  function updateMenu(reason = '') {
    notice.textContent = save.stale ? takenOver : reason
    document.querySelector('#saveState')!.textContent = save.failed && !save.stale ? notSaved : ''
    resume.textContent = save.stale ? '重新整理' : '繼續'
    reset.disabled = news.active || save.stale || !entrance.group.visible || player.ended
  }

  function pause(reason = '') {
    if (state !== 'playing' && state !== 'locking' && state !== 'reading') return
    if (state === 'reading') {
      reader.close()
      travel?.dialog.close()
    }
    suspend('paused')
    save.retry()
    updateMenu(reason)
    menu.hidden = false
    resume.focus()
  }

  const book = document.querySelector<HTMLButtonElement>('#book')!
  const { reader, open } = bindBook(player)

  function closeBook() {
    reader.close()
    state = 'paused'
  }

  function openBook() {
    if (state !== 'playing' || held()) return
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
    flashlight.finish()
    gates.finish()
    effects.stop()
    sound?.stopShutter()
    opening.stop()
    inspect.close()
    showFound('')
    ending.stop()
    entrance.notice(true)
    closeup.stop()
    camera.fov = sight()
    camera.updateProjectionMatrix()
    straggler.disarm()
    restore()
    player.sync()
    note.left = 0
    // The deck never stays half way through turning by itself.
    if (carousel.table.state === 'alone') carousel.load(true)
    sky.set(worldOf(player.progress).look)
  }
  const travel = testing ? bindTesting({
    open() {
      if (state !== 'playing') return
      suspend('reading')
      travel!.show(player.progress, player.ended)
    },
    close() {
      state = 'paused'
      begin()
    },
    pause: () => pause(),
    models,
    go(place) {
      settle()
      player.place(place)
    },
    darken(searched, sight) {
      sky.darken(searched, 1.5, sight)
      sound?.thin(searched, 1.5)
    },
    load(progress) {
      settle()
      player.load(progress)
      restore()
      sky.set(worldOf(progress).look)
      store()
    },
  }, carousel) : undefined

  function updateCaption() {
    const text = subtitles.checked && !opening.active ? effects.text || (sound?.caption() ?? '') : ''
    if (caption.textContent !== text) caption.textContent = text
  }

  let hinted = 0
  function showHint() {
    hint.textContent = touch ? `${innerHeight > innerWidth ? '左下' : '左側'}移動，外圈快走\n${innerHeight > innerWidth ? '其他地方' : '右側'}滑動環視` : 'WASD 或方向鍵移動　Shift 快走　滑鼠環視　Tab 物品冊　Esc 暫停' + (testing ? '　T 測試' : '')
    hinted = performance.now()
  }

  function play() {
    if (state !== 'locking') return
    if (document.hidden || save.check()) return pause()
    const entering = !entrance.group.visible
    state = 'playing'
    news.pause(false)
    if (entering) {
      entrance.group.visible = true
      enterPark()
      camera.far = 420
      camera.fov = sight()
      camera.updateProjectionMatrix()
      player.load(next.progress)
      restore()
      sky.set(worldOf(next.progress).look)
      // Continuing an intact save has nothing to write yet.
      last.set(camera.position.x, camera.position.z)
      // Left before the ticket had been seen, or from when it could be missed.
      if (next.fresh) news.start()
      else if (!next.progress.ticket && next.progress.entry === 'exit') opening.start()
      else if (!next.progress.ticket) showTicket()
      if (next.fresh || found.kind !== 'ok') store(next.progress, next.fresh)
    }
    hud.hidden = news.active
    if (news.active) news.caption(subtitles.checked)
    if (!ending.outside) flashlight.step(camera, player.progress.hasLamp, gates.lampReady, 0, calm.matches, quality.value === 'low')
    shelter()
    reeds.step(0, camera.position)
    renderView()
    previous = performance.now()
    animation = requestAnimationFrame(frame)
    pauseButton.hidden = !touch && !news.active
    if (travel) travel.opener.hidden = !touch || news.active
    if (entering && !news.active && !opening.active && !inspect.active) showHint()
    const silent = () => {
      if (timer !== session) return
      clearInterval(timer)
      if (state === 'playing') hint.textContent = '音訊無法啟動，請暫停後再點繼續重試'
    }
    const session = window.setInterval(() => {
      const elapsed = performance.now() - hinted
      // The ticket comes before the hint does.
      if (news.active || opening.active || inspect.active || elapsed <= 4500) return
      hint.textContent = ''
      clearInterval(timer)
    }, 100)
    timer = session
    try {
      sound ??= new ParkSound(tapes, () => pause('音訊已中斷，請點「繼續」恢復。'))
      sound.volume(volume.valueAsNumber)
      if (entering) {
        if (news.active) sound.news(news.level, news.hush)
        sound.thin(player.progress.pieces.length, 0)
        sound.wake(player.progress.posted, 0)
      }
      void sound.play().then(() => {
        if (state === 'playing' && !news.active && timer === session) updateCaption()
      }).catch(silent)
    } catch {
      silent()
    }
  }

  function begin() {
    if (state !== 'paused' && state !== 'title') return
    if (save.check()) return showStale()
    state = 'locking'
    // A new game lets the title fade by itself.
    const fading = next.fresh && !entrance.group.visible
    header.inert = true
    header.hidden = footer.hidden = !fading
    menu.hidden = true
    // The newspaper uses a free cursor. Its last click grants pointer lock.
    if (touch || news.reading || fading) {
      play()
      return
    }
    lockMouse()
  }

  function lockMouse() {
    try {
      canvas.requestPointerLock()?.catch(() => {
        if (state === 'locking' || news.active && !news.reading) pause(lockError)
      })
    } catch {
      pause(lockError)
    }
  }

  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement !== canvas) {
      if (state !== 'reading' && state !== 'over') pause()
    } else if (state === 'locking') play()
    else if (state !== 'playing') document.exitPointerLock()
  })
  document.addEventListener('pointerlockerror', () => {
    if (state === 'locking' || news.active && !news.reading) pause(lockError)
  })
  document.addEventListener('mousemove', event => {
    if (state !== 'playing' || document.pointerLockElement !== canvas || held()) return
    const sensitivity = speed.valueAsNumber * 0.0004
    player.look(event.movementX * sensitivity, event.movementY * sensitivity)
    dirty = true
  })
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') return pause()
    if (event.code === 'KeyT' && travel?.dialog.open && !event.repeat) return travel.leave()
    if (state === 'playing' && news.active) return news.key(event)
    if (state !== 'playing' || document.pointerLockElement !== canvas) return
    if (event.code === 'Tab' && !player.ended) {
      event.preventDefault()
      if (!event.repeat) openBook()
      return
    }
    if (event.code.startsWith('Arrow')) event.preventDefault()
    if (event.repeat) return
    player.key(event.code, true)
    if (event.code === 'KeyE') interact()
    if (event.code === 'KeyT') travel?.opener.click()
  })
  document.addEventListener('keyup', event => {
    player.key(event.code, false)
    if (event.code === 'KeyE') drop()
  })
  reset.onclick = () => {
    closeup.stop()
    flashlight.finish()
    player.sync()
    player.reset()
    quake.load(player.progress.shaken)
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
  // Phones take the graphics card away when memory runs short. The browser
  // usually gives it back by itself, and then play goes on from the pause menu.
  let interrupted = state as 'title' | 'paused' | 'over'
  let patience = 0
  canvas.addEventListener('webglcontextlost', () => {
    if (state === 'failed') return
    pause()
    interrupted = state as typeof interrupted
    state = 'failed'
    fail('繪圖連線中斷，恢復中…')
    clearInterval(patience)
    let waited = 0
    patience = window.setInterval(() => {
      // Nothing is given back to a page in the background.
      if (document.hidden || ++waited < 8) return
      clearInterval(patience)
      status.textContent = '繪圖連線中斷，請重新載入。'
    }, 1000)
  })
  // three.js sends its own pictures and shapes again, before this.
  canvas.addEventListener('webglcontextrestored', () => {
    clearInterval(patience)
    if (state !== 'failed') return
    state = interrupted
    models.restored()
    flashlight.restored()
    retry.hidden = true
    status.textContent = progressLine
    footer.hidden = state !== 'title'
    draw()
    if (state === 'title') {
      header.hidden = false
      if (save.stale) showTitle()
    } else if (state === 'paused') {
      updateMenu('畫面已恢復，請點「繼續」。')
      // The options are open over it, and bring it back themselves.
      menu.hidden = !!document.querySelector('dialog[open]')
      if (!menu.hidden) resume.focus()
    }
  })
  resume.onclick = () => save.stale ? location.reload() : begin()
  draw()
  showTitle()
  requestAnimationFrame(idle)
  // The gate and everything seen from it. Whatever fails is tried again later.
  enter.disabled = fresh.disabled = true
  let progressLine = ''
  function report(text: string) {
    progressLine = text
    if (state !== 'failed') status.textContent = text
  }
  void models.load(version, () => camera.position, share => report(`載入園區 ${Math.round(share * 100)}%`)).then(() => {
    enter.disabled = fresh.disabled = false
    draw()
    showScenery()
    report((testing ? '測試模式 / ' : '') + 'v' + version)
    void tapes.load(version)
  })
  let upright = innerHeight > innerWidth
  window.addEventListener('resize', () => {
    // Turning the phone lets go of everything, and play goes on.
    if (upright !== innerHeight > innerWidth) {
      upright = !upright
      clearTouch?.()
      drop()
    }
    draw()
    inspect.draw()
    dirty = true
  })
  const cover = document.querySelector<HTMLElement>('#opening')!
  cover.onpointerdown = () => { if (state === 'playing') opening.skip() }
}

try {
  await Promise.all([loadPortrait(version), loadFonts(version)])
  start()
} catch (error) {
  console.error(error)
  fail('場景初始化失敗，請使用支援 WebGL 2 的瀏覽器重試。')
}
