import { beats, namesake, wordsIn } from './namesake'
import { cutOf, drawParts, scrapOf } from './paper'
import { rides, wordsOn, type Piece } from './progress'
import { boundsOf, dateAt, footer, nameAt, photo, sheet, type Part } from './sheet'
import { dateOnFront, nameOnBack, paintTicket, ticketSize } from './ticket'

const joinTime = 0.7, turnAt = 3.2, turnTime = 0.6, readTime = 1
// How long the first corner is held up before the gate answers it.
const scrapTime = 2.6
// The whole of it at the gate: up to the face, what he says, and away again.
const last = { near: 1.4, close: 3.2, said: 3.6, gone: 6.6, over: 7.6 }
const smooth = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c) }

// Something held up to look at: the notice being put together, or the ticket.
// The park waits meanwhile. A piece was already saved when it was picked up.
export class Inspect {
  private canvas = document.querySelector<HTMLCanvasElement>('#inspect')!
  private words = document.querySelector<HTMLElement>('#words')!
  private hud = document.querySelector<HTMLElement>('#hud')!
  private show?: { kind: 'whole' } | { kind: 'notice'; held: Part[]; add?: Piece } | { kind: 'ticket'; faces: HTMLCanvasElement[] }
  private time = 0
  // Counts from the moment the part is put to the others.
  private joining = false
  private done?: () => void
  // Fades from one view of the notice to the next instead of moving in on it.
  calm = () => false
  // Called when paper touches paper.
  rustle: () => void = () => {}
  // Said over the face, and then no longer.
  found: (said: boolean) => void = () => {}
  // The part has found its place, before anything is put away.
  joined: (piece: Piece) => void = () => {}

  get active() { return !!this.show }

  // The corner picked up at the gate.
  first(done?: () => void) { this.open({ kind: 'notice', held: ['first'] }, done) }
  join(add: Piece, pieces: Piece[], done?: () => void) {
    this.open({ kind: 'notice', held: ['first', ...pieces.filter(piece => piece !== add)], add }, done)
  }
  ticket(done?: () => void) { this.open({ kind: 'ticket', faces: [paintTicket(false), paintTicket(true)] }, done) }

  whole(done?: () => void) { this.open({ kind: 'whole' }, done) }
  get finding() { return this.show?.kind === 'whole' }

  private open(show: NonNullable<Inspect['show']>, done?: () => void) {
    Object.assign(this, { show, done, time: 0, joining: false })
    this.canvas.hidden = false
    // Painted while the piece is still in hand, so that nothing stutters later.
    if (show.kind === 'notice' && show.add === 'office') [false, true].forEach(paintTicket)
    this.words.textContent = ''
    this.hud.classList.add('inspecting')
    this.draw()
  }

  close() {
    this.show = this.done = undefined
    this.canvas.hidden = true
    this.canvas.style.opacity = this.words.style.opacity = ''
    this.words.textContent = ''
    this.hud.classList.remove('inspecting')
  }

  get action(): '拼上' | '收起' | '' {
    if (!this.show) return ''
    if (this.show.kind === 'whole') return ''
    if (this.show.kind === 'ticket') return this.time >= turnAt + turnTime + readTime ? '收起' : ''
    if (!this.show.add) return ''
    if (!this.joining) return '拼上'
    // After the last one everything goes on by itself.
    return this.time >= joinTime && this.show.add !== 'office' ? '收起' : ''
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
    if (this.show.kind === 'notice' && !this.show.add && this.time >= scrapTime) {
      const { done } = this
      this.close()
      return done?.()
    }
    if (this.show.kind === 'whole') {
      if (passed(last.said)) this.found(true)
      if (passed(last.gone)) this.found(false)
      this.canvas.style.opacity = String(smooth(this.time / 0.6) * (1 - smooth((this.time - last.gone) / (last.over - last.gone))))
      if (this.time >= last.over) {
        const { done } = this
        this.close()
        return done?.()
      }
    } else if (this.show.kind === 'ticket') {
      if (passed(turnAt)) this.rustle()
      // Who he is, before he finds out who is missing.
      if (passed(turnAt + turnTime)) this.words.textContent = '小宇……\n這是我的票。'
    } else if (this.show.add && this.joining && passed(joinTime)) {
      this.rustle()
      const { held, add } = this.show
      // The torn last line can be read once all five rides have been searched.
      const whole = add !== 'office' && rides.every(ride => ride === add || held.includes(ride))
      this.words.textContent = wordsOn(add) + (whole ? '\n\n' + footer : '')
      this.joined(this.show.add)
    }
    if (this.show.kind === 'notice' && this.show.add === 'office' && this.joining) {
      // Without a sound, until the door opens.
      const words = this.time < joinTime ? '' : wordsIn(this.time - joinTime, wordsOn('office'))
      if (this.words.textContent !== words) this.words.textContent = words
      const { shown, over } = namesake(this.time - joinTime)
      this.canvas.style.opacity = this.words.style.opacity = String(shown)
      if (over) {
        const { done } = this
        this.close()
        return done?.()
      }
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
    // Beside the words, or above them on an upright phone. In shares of the screen.
    const upright = high > wide
    const mid = upright ? { x: 0.5, y: 0.37 } : { x: 0.42, y: 0.5 }
    const room = upright ? { x: 0.88, y: 0.54 } : { x: 0.52, y: 0.94 }
    const flat = upright ? { x: 0.9, y: 0.5 } : { x: 0.56, y: 0.5 }
    if (show.kind === 'whole') {
      // All of it, then the face with the name under it. Above the words.
      const views = [
        { x: sheet.width / 2, y: sheet.height / 2, fit: Math.min(wide * 0.9 / sheet.width, high * 0.94 / sheet.height), down: 0.5 },
        { x: photo.x + photo.width / 2, y: 245, fit: Math.min(wide * 0.86 / 420, high * 0.72 / 430), down: upright ? 0.44 : 0.4 },
      ]
      const [a, b] = views, share = smooth((this.time - last.near) / (last.close - last.near))
      const at = (t: number, alpha: number) => {
        const mix = (from: number, to: number) => from + (to - from) * t, fit = a.fit * (b.fit / a.fit) ** t
        ctx.save()
        ctx.globalAlpha = alpha
        ctx.translate(wide / 2, high * mix(a.down, b.down))
        ctx.scale(fit, fit)
        ctx.translate(-mix(a.x, b.x), -mix(a.y, b.y))
        drawParts(ctx, ['first', ...rides, 'office'])
        ctx.restore()
      }
      if (!this.calm()) return at(share, 1)
      if (share < 1) at(0, 1 - share)
      if (share > 0) at(1, share)
      return
    }
    ctx.translate(wide * mid.x, high * mid.y)
    if (show.kind === 'ticket') {
      const turn = smooth((this.time - turnAt) / turnTime)
      const fit = Math.min(wide * flat.x / ticketSize.width, high * flat.y / ticketSize.height)
      ctx.scale(fit * Math.max(0.01, Math.abs(Math.cos(turn * Math.PI))), fit)
      ctx.drawImage(show.faces[turn < 0.5 ? 0 : 1], -ticketSize.width / 2, -ticketSize.height / 2)
      return
    }
    const { held, add } = show
    // A scrap in the hand. It lies flat once there is something to put it to.
    if (!add) {
      const { canvas, x, y, width, height } = scrapOf(), paper = boundsOf(held)
      const fit = Math.min(wide * (upright ? 0.8 : 0.46) / paper.width, high * 0.52 / paper.height)
      ctx.scale(fit, fit)
      ctx.rotate(-0.07)
      ctx.drawImage(canvas, x - paper.x - paper.width / 2, y - paper.y - paper.height / 2, width, height)
      return
    }
    if (add === 'office' && this.joining && this.time > joinTime + beats.near) return this.compare(ctx, wide, high, [...held, add])
    const { x, y, width, height } = boundsOf([...held, add])
    const fit = Math.min(wide * room.x / width, high * room.y / height)
    ctx.scale(fit, fit)
    ctx.translate(-x - width / 2, -y - height / 2)
    drawParts(ctx, held)
    const away = this.joining ? 1 - smooth(this.time / joinTime) : 1
    const cut = cutOf(add)
    ctx.translate(cut.x + cut.width / 2, cut.y + cut.height / 2)
    // Waiting beside the others, whichever side it belongs to.
    // Below them on an upright phone, where the words come later, and no larger than fits there.
    const beside = (upright ? x + width / 2 : x + width + cut.width * 0.62 + 40) - (cut.x + cut.width / 2)
    const below = y + height / 2 - cut.y - cut.height / 2 + (upright ? high * 0.38 / fit : 0)
    ctx.translate(beside * away, below * away)
    ctx.rotate(0.12 * away)
    if (upright) {
      const small = Math.min(1, high * 0.19 / fit / cut.height)
      ctx.scale(1 + (small - 1) * away, 1 + (small - 1) * away)
    }
    ctx.drawImage(cut.canvas, -cut.width / 2, -cut.height / 2, cut.width, cut.height)
  }

  // The printed name and the written one straight below it, then the two dates,
  // then the face and the age. Whatever is not meant steps back.
  private compare(ctx: CanvasRenderingContext2D, wide: number, high: number, parts: Part[]) {
    const { near, ticket, turn, date, age } = namesake(this.time - joinTime), calm = this.calm()
    const whole = boundsOf(parts), upright = high > wide
    // What is in the middle, how large, how far below the middle, and what is lit.
    const views: { x: number; y: number; fit: number; down: number; lit: Part[] }[] = [
      { x: whole.x + whole.width / 2, y: whole.y + whole.height / 2, fit: Math.min(wide * (upright ? 0.88 : 0.52) / whole.width, high * (upright ? 0.54 : 0.94) / whole.height), down: 0, lit: parts },
      { ...nameAt, fit: Math.min(wide * (upright ? 0.47 : 0.36) / (nameAt.x + 20), high * 0.45 / (nameAt.y + 20)), down: -0.03, lit: ['office'] },
      { ...dateAt, fit: high * (upright ? 0.3 : 0.45) / 460, down: upright ? -0.17 : -0.24, lit: ['climb'] },
      { x: 440, y: 400, fit: Math.min(wide * (upright ? 0.88 : 0.5) / 620, high * (upright ? 0.54 : 0.9) / 800), down: 0, lit: ['office', 'carousel'] },
    ]
    const notice = (at: number, share: number, alpha: number) => {
      const a = views[at], b = views[Math.min(at + 1, 3)], mix = (from: number, to: number) => from + (to - from) * share
      const fit = a.fit * (b.fit / a.fit) ** share
      ctx.save()
      ctx.translate(0, mix(a.down, b.down) * high)
      ctx.scale(fit, fit)
      ctx.translate(-mix(a.x, b.x), -mix(a.y, b.y))
      for (const part of parts) {
        ctx.globalAlpha = alpha * (0.14 + 0.86 * mix(Number(a.lit.includes(part)), Number(b.lit.includes(part))))
        drawParts(ctx, [part])
      }
      ctx.restore()
    }
    const at = age ? 2 : date ? 1 : 0, share = [near, date, age][at]
    if (calm) {
      if (share < 1) notice(at, 0, 1 - share)
      if (share > 0) notice(at, 1, share)
    } else notice(at, share, 1)
    if (upright) {
      // Nothing of the paper shows through the words under it.
      const edge = ctx.createLinearGradient(0, 0.64 * high - ctx.getTransform().f, 0, 0.7 * high - ctx.getTransform().f)
      edge.addColorStop(0, '#0000')
      edge.addColorStop(1, '#000')
      ctx.save()
      ctx.globalCompositeOperation = 'destination-out'
      ctx.fillStyle = edge
      ctx.fillRect(-wide, 0, 2 * wide, high)
      ctx.restore()
    }
    const up = ticket * (1 - age)
    if (!up) return
    const fit = Math.min(wide * (upright ? 0.9 : 0.56) / ticketSize.width, high * 0.5 / ticketSize.height)
    const x = nameOnBack.x + (dateOnFront.x - nameOnBack.x) * date, half = (turn + date) * Math.PI
    ctx.translate((ticketSize.width / 2 - x) * fit, (upright ? 0.16 : 0.25) * high - (nameOnBack.y - ticketSize.height / 2) * fit + (calm ? 0 : (1 - up) * 0.6 * high))
    if (calm) ctx.globalAlpha = up
    ctx.scale(fit * Math.max(0.01, Math.abs(Math.cos(half))), fit)
    ctx.shadowColor = '#000c'
    ctx.shadowBlur = 0.04 * high
    ctx.drawImage(paintTicket(Math.cos(half) < 0), -ticketSize.width / 2, -ticketSize.height / 2)
  }
}
