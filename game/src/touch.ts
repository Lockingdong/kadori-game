import type { Player } from './player'

type Contact = { id: number; x: number; y: number }

export function bindTouch(canvas: HTMLCanvasElement, player: Player, controls: {
  playing: () => boolean
  look: (dx: number, dy: number) => void
  take: () => void
  pause: () => void
}) {
  const stick = document.querySelector<HTMLElement>('#stick')!
  const knob = stick.firstElementChild as HTMLElement
  const take = document.querySelector<HTMLButtonElement>('#take')!
  let move: Contact | undefined
  let view: Contact | undefined

  function releaseStick() {
    move = undefined
    player.setStick(0, 0)
    stick.style.left = stick.style.top = knob.style.transform = ''
    stick.classList.remove('fast')
  }

  function clear() {
    releaseStick()
    view = undefined
  }

  canvas.addEventListener('pointerdown', event => {
    if (!controls.playing() || event.pointerType === 'mouse') return
    const contact = { id: event.pointerId, x: event.clientX, y: event.clientY }
    // Keep ownership even when a finger crosses the middle of the screen.
    if (contact.x < innerWidth / 2) {
      if (move) return
      move = contact
      stick.style.left = contact.x + 'px'
      stick.style.top = contact.y + 'px'
    } else {
      if (view) return
      view = contact
    }
    canvas.setPointerCapture(contact.id)
  })

  canvas.addEventListener('pointermove', event => {
    if (!controls.playing()) return
    if (move?.id === event.pointerId) {
      const dx = event.clientX - move.x
      const dy = event.clientY - move.y
      const radius = stick.clientWidth / 2
      const length = Math.hypot(dx, dy)
      const scale = Math.min(1, radius / (length || 1))
      knob.style.transform = `translate(${dx * scale}px, ${dy * scale}px)`
      stick.classList.toggle('fast', player.setStick(dx / radius, -dy / radius))
    } else if (view?.id === event.pointerId) {
      controls.look(event.clientX - view.x, event.clientY - view.y)
      view.x = event.clientX
      view.y = event.clientY
    }
  })

  function release(event: PointerEvent) {
    if (event.pointerId === move?.id) releaseStick()
    if (event.pointerId === view?.id) view = undefined
  }
  canvas.addEventListener('pointerup', release)
  canvas.addEventListener('lostpointercapture', release)
  canvas.addEventListener('pointercancel', controls.pause)
  canvas.addEventListener('contextmenu', event => {
    if (controls.playing()) event.preventDefault()
  })
  // Non-primary touches must work while another finger holds the stick.
  take.onpointerdown = event => {
    if (!controls.playing() || take.hidden || event.button !== 0) return
    event.preventDefault()
    controls.take()
  }
  take.onclick = event => {
    if (event.detail === 0 && controls.playing()) controls.take()
  }
  return clear
}
