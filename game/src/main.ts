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
const volume = document.querySelector<HTMLInputElement>('#volume')!
const speed = document.querySelector<HTMLInputElement>('#speed')!
const subtitles = document.querySelector<HTMLInputElement>('#subtitles')!

function fail(message: string) {
  header.hidden = menu.hidden = true
  footer.hidden = retry.hidden = false
  status.textContent = message
}

function start() {
  const context = canvas.getContext('webgl2', { antialias: true, alpha: true })
  if (!context) {
    fail('無法啟用 WebGL 2，請檢查硬體加速或改用其他裝置。')
    return
  }
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true })
  const scene = createPark()
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 150)

  function draw() {
    camera.aspect = innerWidth / innerHeight
    const portrait = camera.aspect <= 1
    const distance = portrait ? Math.max(26, 17 / camera.aspect) : Math.max(19, 24 / camera.aspect)
    const x = portrait ? 0 : -distance * camera.aspect * 0.15
    camera.position.set(x, portrait ? 11 : 7, distance)
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.setSize(innerWidth, innerHeight, false)
    renderer.render(scene, camera)
  }

  let state: 'title' | 'locking' | 'playing' | 'paused' | 'failed' = 'title'
  const touch = matchMedia('(pointer: coarse)').matches
  const pauseButton = document.querySelector<HTMLButtonElement>('#pause')!
  pauseButton.onclick = () => pause()
  let sound: ParkSound | undefined
  let timer = 0
  let yaw = 0
  let pitch = 0
  let framePending = false
  const lockError = '無法取得滑鼠控制，請點「繼續」再試一次。'

  function pause(reason = '') {
    if (state !== 'playing' && state !== 'locking') return
    state = 'paused'
    pauseButton.hidden = true
    clearInterval(timer)
    void sound?.pause()
    if (document.pointerLockElement === canvas) document.exitPointerLock()
    caption.textContent = hint.textContent = ''
    notice.textContent = reason
    menu.hidden = false
    resume.focus()
  }

  function updateCaption() {
    const text = subtitles.checked ? sound?.caption() ?? '' : ''
    if (caption.textContent !== text) caption.textContent = text
  }

  function play() {
    if (state !== 'locking') return
    state = 'playing'
    pauseButton.hidden = !touch
    hint.textContent = touch ? '' : '移動滑鼠環視　·　Esc 暫停'
    const silent = () => {
      clearInterval(timer)
      if (state === 'playing') hint.textContent = '音訊無法啟動，請暫停後再點繼續重試'
    }
    const started = performance.now()
    timer = window.setInterval(() => {
      updateCaption()
      const elapsed = performance.now() - started
      if (elapsed > 4500) hint.textContent = ''
      if (elapsed > 7500 && !caption.textContent) clearInterval(timer)
    }, 100)
    try {
      sound ??= new ParkSound()
      sound.volume(volume.valueAsNumber)
      void sound.play().then(() => {
        if (state === 'playing') updateCaption()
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
    if (document.pointerLockElement !== canvas) pause()
    else if (state === 'locking') play()
    else if (state !== 'playing') document.exitPointerLock()
  })
  document.addEventListener('pointerlockerror', () => {
    if (state === 'locking') pause(lockError)
  })
  document.addEventListener('mousemove', event => {
    if (state !== 'playing' || document.pointerLockElement !== canvas) return
    const sensitivity = speed.valueAsNumber * 0.0004
    // Keep the wheel in reach until the surrounding park is built.
    yaw = THREE.MathUtils.clamp(yaw - event.movementX * sensitivity, -0.75, 0.45)
    pitch = THREE.MathUtils.clamp(pitch - event.movementY * sensitivity, -0.45, 0.45)
    if (framePending) return
    framePending = true
    requestAnimationFrame(() => {
      framePending = false
      camera.rotation.set(pitch, yaw, 0, 'YXZ')
      renderer.render(scene, camera)
    })
  })
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') pause()
  })
  window.addEventListener('blur', () => pause())
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause()
  })
  canvas.addEventListener('webglcontextlost', () => {
    pause()
    state = 'failed'
    fail('繪圖連線中斷，請重新載入。')
  })
  volume.oninput = () => sound?.volume(volume.valueAsNumber)
  enter.onclick = resume.onclick = begin
  draw()
  enter.hidden = false
  status.textContent = 'A03 / v' + version + ' · WebGL 2'
  const ready = performance.now()
  window.addEventListener('load', () => {
    const entries = ['navigation', 'resource'].flatMap(type =>
      performance.getEntriesByType(type) as PerformanceResourceTiming[])
    const bytes = entries.reduce((total, entry) => total + entry.transferSize, 0)
    const size = bytes ? (bytes / 1000).toFixed(1) + ' kB' : '快取或無資料'
    status.textContent += ' · ' + (ready / 1000).toFixed(2) + ' s · ' + size
  }, { once: true })
  window.addEventListener('resize', draw)
}

try {
  start()
} catch (error) {
  console.error(error)
  fail('場景初始化失敗，請使用支援 WebGL 2 的瀏覽器重試。')
}
