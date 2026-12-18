import * as THREE from 'three'
import { version } from '../package.json'
import { createPark } from './park'

const canvas = document.querySelector('canvas')!
const status = document.querySelector('span')!
const retry = document.querySelector('button')!
retry.onclick = () => location.reload()

function fail(message: string) {
  status.textContent = message
  retry.hidden = false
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

  draw()
  status.textContent = 'A01  /  v' + version + '  ·  WebGL 2'
  window.addEventListener('resize', draw)
  canvas.addEventListener('webglcontextlost', () => fail('繪圖連線中斷，請重新載入。'))
}

try {
  start()
} catch (error) {
  console.error(error)
  fail('場景初始化失敗，請重試。')
}
