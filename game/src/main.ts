import { createGates } from './gates'
import { bindSettings } from './settings'
import { bindTouch } from './touch'
import { createEntrance } from './entrance'
import { Player, actionKeys } from './player'
import { ParkSound } from './sound'
import * as THREE from 'three'
import { version } from '../package.json'
import { createPark } from './park'

const canvas = document.querySelector('canvas')!
const status = document.querySelector('span')!
const retry = document.querySelector<HTMLButtonElement>('#retry')!
const enter = document.querySelector<HTMLButtonElement>('#enter')!
const resume = document.querySelector<HTMLButtonElement>('#resume')!
const menu = document.querySelector<HTMLElement>('#menu')!
const header = document.querySelector('header')!
const footer = document.querySelector('footer')!
const notice = document.querySelector('#notice')!
const caption = document.querySelector('#caption')!
const hint = document.querySelector('#hint')!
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
  const { scene, enterPark } = createPark()
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 320)

  const entrance = createEntrance()
  entrance.group.visible = false
  scene.add(entrance.group)
  const player = new Player(camera, entrance.walls, entrance.tickets, createGates(entrance.group, entrance.walls))
  const hud = document.querySelector<HTMLElement>('#hud')!
  const objective = document.querySelector('#objective')!
  const touch = matchMedia('(pointer: coarse)').matches
  document.body.classList.toggle('touch', touch)
  const stick = document.querySelector<HTMLElement>('#stick')!
  stick.hidden = !touch
  if (touch) objective.textContent = '瞄準地上或窗口的票'
  const ticketHint = objective.textContent
  const action = document.querySelector<HTMLElement>(touch ? '#take' : '#action')!
  const reset = document.querySelector<HTMLButtonElement>('#reset')!
  let animation = 0
  let dirty = false
  let previous = 0

  function renderView() {
    const verb = player.action
    const key = verb ? actionKeys[verb].replace('Key', '') : ''
    action.hidden = !verb
    const prompt = key === 'E' ? verb : '測試' + verb
    const text = touch ? prompt : key + '　' + prompt
    if (action.textContent !== text) action.textContent = text
    const message = player.message || ticketHint
    if (objective.textContent !== message) objective.textContent = message
    book.hidden = player.ended
    if (touch) stick.hidden = player.seated
    stick.classList.toggle('fast', player.running)
    hud.classList.toggle('active', !action.hidden)
    renderer.render(scene, camera)
    dirty = false
  }

  function frame(now: number) {
    if (state !== 'playing') return
    if (player.step(Math.max(0, now - previous) / 1000) || dirty) renderView()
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
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.setSize(innerWidth, innerHeight, false)
    renderer.render(scene, camera)
  }

  let state: 'title' | 'locking' | 'playing' | 'paused' | 'reading' | 'failed' = 'title'
  function interact(code?: string) {
    player.interact(code)
    renderView()
  }

  const clearTouch = touch ? bindTouch(canvas, player, {
    playing: () => state === 'playing',
    look(dx, dy) {
      const scale = speed.valueAsNumber * 0.32 / innerHeight
      player.look(dx * scale, dy * scale)
      dirty = true
    },
    take: () => interact(),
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
    clearInterval(timer)
    void sound?.pause()
    if (document.pointerLockElement === canvas) document.exitPointerLock()
    caption.textContent = hint.textContent = ''
  }

  function updateMenu(reason = '') {
    const portrait = touch && innerHeight > innerWidth
    notice.textContent = portrait ? '請將手機轉至橫向，再點「繼續」。' : reason
    resume.disabled = portrait
    reset.disabled = portrait || !entrance.group.visible || player.ended
  }

  function pause(reason = '') {
    if (state !== 'playing' && state !== 'locking' && state !== 'reading') return
    if (state === 'reading') reader.close()
    suspend('paused')
    updateMenu(reason)
    menu.hidden = false
    resume.focus()
  }

  const book = document.querySelector<HTMLButtonElement>('#book')!
  const reader = document.querySelector<HTMLDialogElement>('#reader')!
  const page = document.querySelector<HTMLElement>('#page')!
  const empty = document.querySelector<HTMLElement>('#empty')!
  const front = document.querySelector<HTMLElement>('#front')!
  const back = document.querySelector<HTMLElement>('#back')!
  const flip = document.querySelector<HTMLButtonElement>('#flip')!
  const zoom = document.querySelector<HTMLButtonElement>('#zoom')!
  if (!touch) book.textContent = 'Tab　物品冊'

  function showPage(reverse: boolean) {
    empty.hidden = player.hasTicket
    if (!player.hasTicket) {
      empty.querySelector('h2')!.textContent = player.ticketDeposited ? '門票已投入' : '找到門票'
      empty.querySelector('p')!.textContent = player.ticketDeposited ? '請穿過出口鐵門。' : '低頭看看腳邊，或到售票窗口拿一張門票。'
    }
    flip.hidden = !player.hasTicket
    front.hidden = !player.hasTicket || reverse
    back.hidden = !player.hasTicket || !reverse
    const visible = !player.hasTicket ? empty : reverse ? back : front
    visible.scrollTop = 0
  }

  function openBook() {
    if (state !== 'playing') return
    suspend('reading')
    reader.showModal()
    showPage(false)
  }

  book.onclick = openBook
  book.onpointerdown = event => {
    if (event.pointerType === 'touch' && !event.isPrimary) openBook()
  }
  flip.onclick = () => showPage(!front.hidden)
  zoom.onclick = () => {
    const large = page.classList.toggle('large')
    zoom.setAttribute('aria-pressed', String(large))
    zoom.textContent = large ? '縮小' : '放大'
  }
  document.querySelector<HTMLButtonElement>('#close')!.onclick = () => {
    reader.close()
    state = 'paused'
    begin()
  }
  reader.oncancel = event => {
    event.preventDefault()
    pause()
  }

  function updateCaption() {
    const text = subtitles.checked ? sound?.caption() ?? '' : ''
    if (caption.textContent !== text) caption.textContent = text
  }

  function play() {
    if (state !== 'locking') return
    if (document.hidden || (touch && innerHeight > innerWidth)) return pause()
    const entering = !entrance.group.visible
    state = 'playing'
    if (entering) {
      entrance.group.visible = true
      enterPark()
      camera.far = 320
      camera.fov = 70
      camera.updateProjectionMatrix()
      player.reset()
    }
    hud.hidden = false
    renderView()
    previous = performance.now()
    animation = requestAnimationFrame(frame)
    pauseButton.hidden = !touch
    if (entering) hint.textContent = touch ? '左側移動，外圈快走\n右側滑動環視' : 'WASD 移動　Shift 快走　滑鼠環視　Esc 暫停'
    const silent = () => {
      if (timer !== session) return
      clearInterval(timer)
      if (state === 'playing') hint.textContent = '音訊無法啟動，請暫停後再點繼續重試'
    }
    const started = performance.now()
    const session = window.setInterval(() => {
      updateCaption()
      const elapsed = performance.now() - started
      if (elapsed > 4500) hint.textContent = ''
      if (elapsed > 7500 && !caption.textContent) clearInterval(timer)
    }, 100)
    timer = session
    try {
      sound ??= new ParkSound(() => pause('音訊已中斷，請點「繼續」恢復。'))
      sound.volume(volume.valueAsNumber)
      void sound.play().then(() => {
        if (state === 'playing' && timer === session) updateCaption()
      }).catch(silent)
    } catch {
      silent()
    }
  }

  function begin() {
    if (state !== 'paused' && state !== 'title') return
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
    const sensitivity = speed.valueAsNumber * 0.0004
    player.look(event.movementX * sensitivity, event.movementY * sensitivity)
    dirty = true
  })
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') return pause()
    if (state !== 'playing' || document.pointerLockElement !== canvas) return
    if (event.code === 'F6' || event.code === 'F7') {
      event.preventDefault()
      if (!event.repeat) interact(event.code)
      return
    }
    if (event.code === 'Tab' && !player.ended) {
      event.preventDefault()
      if (!event.repeat) openBook()
      return
    }
    if (event.repeat) return
    player.key(event.code, true)
    if (event.code === 'KeyE') interact(event.code)
  })
  document.addEventListener('keyup', event => player.key(event.code, false))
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
  enter.onclick = resume.onclick = begin
  draw()
  enter.hidden = false
  status.textContent = 'C03 / v' + version + ' · WebGL 2'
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
  })
}

try {
  start()
} catch (error) {
  console.error(error)
  fail('場景初始化失敗，請使用支援 WebGL 2 的瀏覽器重試。')
}
