// The still and the moving wheel share the same frame in the paper and the film.
const photographs = [
  ['假日停滿山腳的遊覽車', '0 0'],
  ['載滿遊客的旋轉木馬', '100% 0'],
  ['當年擠滿遊客的樂園入口', ''],
  ['全盛時期的卡哆里樂園', ''],
]
// The title goes dark, the old park is heard, and only then is there a paper.
const darkAt = 1, paperAt = 2.5, readAt = 3.5
const ramp = (time: number, from: number, to: number) => {
  const x = Math.min(1, Math.max(0, (time - from) / (to - from)))
  return x * x * (3 - 2 * x)
}

// A separate wheel so the actual park remains motionless. Cabins hang upright.
function turn(ctx: CanvasRenderingContext2D, angle: number, present: number) {
  ctx.clearRect(0, 0, 520, 560)
  ctx.save()
  ctx.translate(235, 281)
  ctx.scale(0.9, 1)
  ctx.strokeStyle = ctx.fillStyle = present > 0.5 ? '#303844' : '#53514b'
  ctx.globalAlpha = 0.84
  ctx.lineWidth = 8
  ctx.beginPath()
  ctx.moveTo(-95, 226)
  ctx.lineTo(0, 0)
  ctx.lineTo(95, 226)
  ctx.stroke()
  ctx.lineWidth = 3
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(0, 0)
    for (let y = 28; y <= 224; y += 28) {
      ctx.lineTo(side * y * 0.42, y)
      ctx.lineTo(side * y * 0.31, y)
    }
    ctx.stroke()
  }
  for (const r of [168, 185, 36, 22]) {
    ctx.lineWidth = r < 50 ? 7 : 3
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, 2 * Math.PI)
    ctx.stroke()
  }
  for (let i = 0; i < 20; i++) {
    ctx.save()
    const a = angle + i * Math.PI / 10
    ctx.rotate(a)
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(0, -185)
    ctx.lineTo(52, -160)
    ctx.moveTo(0, -168)
    ctx.lineTo(57, -176)
    ctx.stroke()
    ctx.translate(0, -185)
    ctx.rotate(-a)
    ctx.fillRect(-13, 4, 26, 5)
    ctx.strokeRect(-11, 7, 22, 14)
    ctx.fillRect(-12, 19, 24, 11)
    ctx.restore()
  }
  ctx.restore()
}

export class News {
  private root = document.querySelector<HTMLElement>('#news')!
  private article = this.root.querySelector('article')!
  private report = this.root.querySelector<HTMLElement>('#report')!
  private sections = [...this.report.querySelectorAll('section')]
  private image = this.root.querySelector<HTMLElement>('#printPhoto')!
  private frame = this.root.querySelector<HTMLElement>('#still')!
  private now = this.root.querySelector<HTMLElement>('#today')!
  private title = this.root.querySelector<HTMLElement>('#filmTitle')!
  private wheel = this.root.querySelector('canvas')!.getContext('2d')!
  private next = this.root.querySelector<HTMLButtonElement>('#nextNews')!
  private back = this.root.querySelector<HTMLButtonElement>('#prevNews')!
  private page = 0
  private time = -1
  private lead = readAt
  private sign = this.root.querySelector<HTMLElement>('#lead')!
  private lastInput = -Infinity
  private calm = matchMedia('(prefers-reduced-motion: reduce)')
  private startRect?: DOMRect
  get active() { return !this.root.hidden }
  get reading() { return this.active && this.time < 0 }
  get level() { return this.reading ? [1, 0.85, 0.46, 0.23][this.page] : 0 }
  // Nothing of the title shows any more.
  dark = () => {}
  change = () => {}
  leave = () => {}
  done = () => {}

  constructor() {
    // Hidden backgrounds are not fetched, so ask for it while the title is up.
    new Image().src = 'assets/news.jpg'
    this.next.onclick = () => this.press('next')
    this.back.onclick = () => this.press('back')
    this.root.querySelector('button')!.onclick = () => this.press('skip')
    this.report.onscroll = () => this.label()
    this.root.onpointerdown = () => this.hurry()
    new ResizeObserver(() => this.label()).observe(this.report)
  }

  start() {
    this.root.hidden = this.article.hidden = false
    this.time = -1
    this.lead = 0
    this.article.inert = true
    this.show(0)
    this.approach(0)
  }

  pause(paused: boolean) {
    this.root.inert = paused
    // The menu lies on black, never on half a title.
    if (paused && this.active && this.lead < darkAt) this.approach(darkAt - this.lead)
  }

  // Seconds from the press until the crowd is heard.
  get hush() { return Math.max(0, darkAt - this.lead) }

  private approach(seconds: number) {
    const before = this.lead, t = this.lead = Math.min(readAt, before + seconds)
    this.root.style.opacity = String(ramp(t, 0, darkAt))
    this.sign.style.opacity = String(ramp(t, darkAt, darkAt + 0.5) * (1 - ramp(t, paperAt, paperAt + 0.5)))
    this.article.style.opacity = String(ramp(t, paperAt, readAt))
    if (before < darkAt && t >= darkAt) this.dark()
    if (t >= readAt) this.article.inert = false
  }

  // Straight to the paper, without turning a page.
  private hurry() {
    if (!this.root.inert && this.lead >= darkAt && this.lead < paperAt) this.approach(paperAt - this.lead)
  }

  caption(enabled: boolean) {
    this.root.querySelector('#newsSound')!.textContent = this.sign.textContent = !enabled ? '' :
      this.page < 2 ? '［笑聲、人群與機械聲］' : '［人聲漸遠，風聲漸近］'
  }

  private get more() { return this.report.scrollTop + this.report.clientHeight < this.report.scrollHeight - 2 }
  private label() {
    if (this.reading) this.next.textContent = this.more ? '往下讀' : this.page === this.sections.length - 1 ? '讀完' : '下頁'
  }

  private show(index: number) {
    this.page = index
    this.sections.forEach((section, i) => section.hidden = index !== i)
    this.root.querySelector<HTMLElement>('#headline')!.hidden = this.root.querySelector('h2')!.hidden = index !== 0
    this.root.querySelector('#folio')!.textContent = (index + 1) + ' / ' + this.sections.length
    const [text, position] = photographs[index]
    this.root.querySelector('figcaption')!.textContent = text
    this.image.hidden = !position
    this.image.style.backgroundPosition = position
    this.image.setAttribute('aria-label', text)
    this.article.querySelector('figure')!.insertBefore(this.frame, this.image)
    this.frame.hidden = !!position
    this.frame.style.position = 'relative'
    if (!position) turn(this.wheel, 0, 0)
    this.back.disabled = index === 0
    this.report.scrollTop = 0
    this.label()
    this.change()
  }

  press(action: 'back' | 'next' | 'skip') {
    if (!this.reading || this.lead < readAt || this.root.inert || performance.now() - this.lastInput < 220) return
    this.lastInput = performance.now()
    if (action === 'back') {
      if (this.page) this.show(this.page - 1)
      return
    }
    if (action === 'next') {
      if (this.more) {
        this.report.scrollTop += Math.max(40, this.report.clientHeight - 44)
        this.label()
        return
      }
      if (this.page < this.sections.length - 1) return this.show(this.page + 1)
      this.startRect = this.frame.getBoundingClientRect()
    }
    // Hold the photo's space while the rest of the paper fades underneath.
    if (this.startRect) this.image.parentElement!.style.height = this.image.parentElement!.offsetHeight + 'px'
    this.root.append(this.frame)
    this.frame.style.position = 'fixed'
    this.article.inert = true
    this.article.hidden = action === 'skip'
    this.frame.hidden = action === 'skip'
    this.title.hidden = false
    this.time = action === 'skip' ? 6.6 : 0
    this.step(0)
    this.leave()
  }

  key(event: KeyboardEvent) {
    const code = event.code
    if (code === 'Tab' || code === 'Enter' && event.target instanceof HTMLButtonElement) return
    event.preventDefault()
    if (!this.reading) return
    if (this.lead < readAt) {
      if (!event.repeat && ['KeyE', 'Space', 'ArrowRight', 'Enter'].includes(code)) this.hurry()
      return
    }
    if (code === 'ArrowDown' || code === 'ArrowUp') {
      this.report.scrollTop += code === 'ArrowDown' ? 52 : -52
      return
    }
    if (event.repeat) return
    if (code === 'ArrowLeft') this.press('back')
    if (['KeyE', 'Space', 'ArrowRight', 'Enter'].includes(code)) this.press('next')
    if (code === 'KeyS') this.press('skip')
  }

  step(seconds: number) {
    if (this.lead < readAt) return this.approach(seconds)
    if (this.reading) return
    const t = this.time += seconds
    const from = this.startRect
    if (from && t < 6.7) {
      this.article.style.opacity = String(1 - ramp(t, 0, 0.75))
      this.article.hidden = t >= 0.75
      const zoom = this.calm.matches ? 1 : ramp(t, 0, 1.35)
      const mix = (a: number, b: number) => a + zoom * (b - a)
      const w = Math.min(innerWidth * 1.16, innerHeight * 3)
      this.frame.style.width = mix(from.width, w) + 'px'
      this.frame.style.left = mix(from.left, (innerWidth - w) / 2) + 'px'
      this.frame.style.top = mix(from.top, (innerHeight - w / 3) / 2) + 'px'
      const today = ramp(t, 1.7, 4.7)
      this.now.style.opacity = String(today)
      this.frame.style.opacity = String(1 - ramp(t, 5.3, 6.6))
      turn(this.wheel, this.calm.matches ? 0 : 0.14 * (Math.min(t, 4.7) - 1.5 * today), today)
    }
    if (t >= 6.6) this.frame.hidden = true
    this.title.style.opacity = String(ramp(t, 6.6, 7.6) * (1 - ramp(t, 9, 10.2)))
    if (t >= 10.2) {
      this.root.hidden = true
      this.done()
    }
  }
}
