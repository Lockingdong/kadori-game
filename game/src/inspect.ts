import { cutOf, drawParts, scrapOf } from './paper'
import { wordsOn, type Piece } from './progress'
import { boundsOf, type Part } from './sheet'
import { paintTicket, ticketSize } from './ticket'

const joinTime = 0.7, turnAt = 1.3, turnTime = 0.6, readTime = 1
const smooth = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c) }

// Something held up to look at: the notice being put together, or the ticket.
// The park waits meanwhile. A piece was already saved when it was picked up.
export class Inspect {
  private canvas = document.querySelector<HTMLCanvasElement>('#inspect')!
  private words = document.querySelector<HTMLElement>('#words')!
  private hud = document.querySelector<HTMLElement>('#hud')!
  private show?: { kind: 'notice'; held: Part[]; add?: Piece } | { kind: 'ticket'; faces: HTMLCanvasElement[] }
  private time = 0
  // Counts from the moment the part is put to the others.
  private joining = false
  private done?: () => void
  // Called when paper touches paper.
  rustle: () => void = () => {}
  // The part has found its place, before anything is put away.
  joined: (piece: Piece) => void = () => {}

  get active() { return !!this.show }

  // The part in hand from the start.
  first(done?: () => void) { this.open({ kind: 'notice', held: ['first'] }, done) }
  join(add: Piece, pieces: Piece[], done?: () => void) {
    this.open({ kind: 'notice', held: ['first', ...pieces.filter(piece => piece !== add)], add }, done)
  }
  ticket(done?: () => void) { this.open({ kind: 'ticket', faces: [paintTicket(false), paintTicket(true)] }, done) }

  private open(show: NonNullable<Inspect['show']>, done?: () => void) {
    Object.assign(this, { show, done, time: 0, joining: false })
    this.canvas.hidden = false
    this.words.textContent = ''
    this.hud.classList.add('inspecting')
    this.draw()
  }

  close() {
    this.show = this.done = undefined
    this.canvas.hidden = true
    this.words.textContent = ''
    this.hud.classList.remove('inspecting')
  }

  get action(): '拼上' | '收起' | '' {
    if (!this.show) return ''
    if (this.show.kind === 'ticket') return this.time >= turnAt + turnTime + readTime ? '收起' : ''
    if (!this.show.add) return this.time > 0.6 ? '收起' : ''
    if (!this.joining) return '拼上'
    return this.time >= joinTime ? '收起' : ''
  }

  press() {
    const { action, done } = this
    if (action === '拼上') {
      this.joining = true
      this.time = 0
    } else if (action === '收起') {
      this.close()
      done?.()
    }
  }

  step(seconds: number) {
    if (!this.show) return
    const before = this.time
    this.time += seconds
    const passed = (at: number) => before < at && this.time >= at
    if (this.show.kind === 'ticket') {
      if (passed(turnAt)) this.rustle()
      // Who he is, before he finds out who is missing.
      if (passed(turnAt + turnTime)) this.words.textContent = '這是我的票，\n上面有我的名字。'
    } else if (this.show.add && this.joining && passed(joinTime)) {
      this.rustle()
      this.words.textContent = wordsOn(this.show.add)
      this.joined(this.show.add)
    }
    this.draw()
  }

  draw() {
    const { show, canvas } = this
    if (!show) return
    const scale = Math.min(devicePixelRatio, 2)
    const wide = Math.round(innerWidth * scale), high = Math.round(innerHeight * scale)
    if (canvas.width !== wide || canvas.height !== high) Object.assign(canvas, { width: wide, height: high })
    const ctx = canvas.getContext('2d')!
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, wide, high)
    ctx.imageSmoothingQuality = 'high'
    // Left of the middle, clear of the button and the words.
    ctx.translate(wide * 0.42, high / 2)
    if (show.kind === 'ticket') {
      const turn = smooth((this.time - turnAt) / turnTime)
      const fit = Math.min(wide * 0.56 / ticketSize.width, high * 0.5 / ticketSize.height)
      ctx.scale(fit * Math.max(0.01, Math.abs(Math.cos(turn * Math.PI))), fit)
      ctx.drawImage(show.faces[turn < 0.5 ? 0 : 1], -ticketSize.width / 2, -ticketSize.height / 2)
      return
    }
    const { held, add } = show
    // A scrap in the hand. It lies flat once there is something to put it to.
    if (!add) {
      const { canvas, x, y, width, height } = scrapOf(), paper = boundsOf(held)
      const fit = Math.min(wide * 0.46 / paper.width, high * 0.52 / paper.height)
      ctx.scale(fit, fit)
      ctx.rotate(-0.07)
      ctx.drawImage(canvas, x - paper.x - paper.width / 2, y - paper.y - paper.height / 2, width, height)
      return
    }
    const { x, y, width, height } = boundsOf([...held, add])
    const fit = Math.min(wide * 0.52 / width, high * 0.94 / height)
    ctx.scale(fit, fit)
    ctx.translate(-x - width / 2, -y - height / 2)
    drawParts(ctx, held)
    const away = this.joining ? 1 - smooth(this.time / joinTime) : 1
    const cut = cutOf(add)
    ctx.translate(cut.x + cut.width / 2, cut.y + cut.height / 2)
    // Waiting beside the others, whichever side it belongs to.
    const beside = x + width + cut.width * 0.62 + 40 - (cut.x + cut.width / 2)
    ctx.translate(beside * away, (y + height / 2 - cut.y - cut.height / 2) * away)
    ctx.rotate(0.12 * away)
    ctx.drawImage(cut.canvas, -cut.width / 2, -cut.height / 2, cut.width, cut.height)
  }
}
