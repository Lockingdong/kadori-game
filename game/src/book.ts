import { picture } from './paper'
import type { Player } from './player'
import { noticeOf, type Item } from './progress'
import { paintTicket } from './ticket'

// Wording follows docs/story-outline.md.
const titles: Record<Item, string> = { notice: '尋人啟事', ticket: '門票' }

// Goal on top, then the list of belongings. A single item opens straight away.
export function bindBook(player: Player) {
  const find = <E extends HTMLElement>(id: string) => document.querySelector<E>('#' + id)!
  const reader = find<HTMLDialogElement>('reader')
  const page = find('page')
  const goal = find('goal')
  const list = find('list')
  const sheet = find('sheet')
  const front = find('front')
  const back = find('back')
  const flip = find<HTMLButtonElement>('flip')
  const contents = find<HTMLButtonElement>('contents')
  const zoom = find<HTMLButtonElement>('zoom')

  function show(view: HTMLElement) {
    for (const part of [list, sheet, front, back]) part.hidden = part !== view
    flip.hidden = view !== front && view !== back
    const several = player.items.length > 1
    contents.hidden = view === list || !several
    zoom.hidden = view === list
    // Reading one item out of several needs the height more than the goal does.
    goal.hidden = !player.goal.title || (several && view !== list)
    view.scrollTop = 0
  }

  function open(item: Item) {
    if (item === 'ticket') {
      if (!front.firstChild) [front, back].forEach((face, i) => face.append(paintTicket(!!i)))
      return show(front)
    }
    const notice = picture(['first', ...player.progress.pieces], true)
    notice.style.maxWidth = `min(100%, ${notice.width / 2}px)`
    find('paper').replaceChildren(notice, ...noticeOf(player.progress).map(text => {
      const p = document.createElement('p')
      p.textContent = text
      return p
    }))
    show(sheet)
  }

  function showList() {
    list.replaceChildren(...player.items.map(item => {
      const button = document.createElement('button')
      button.textContent = titles[item]
      button.onclick = () => {
        open(item)
        contents.focus()
      }
      return button
    }))
    if (!player.items.length) list.textContent = '手上沒有東西。'
    show(list)
  }

  flip.onclick = () => show(front.hidden ? front : back)
  contents.onclick = () => {
    showList()
    list.querySelector('button')?.focus()
  }
  zoom.onclick = () => {
    const large = page.classList.toggle('large')
    zoom.setAttribute('aria-pressed', String(large))
    zoom.textContent = large ? '縮小' : '放大'
  }

  return {
    reader,
    open() {
      goal.querySelector('strong')!.textContent = player.goal.title
      goal.querySelector('span')!.textContent = player.goal.detail
      reader.showModal()
      if (player.items.length === 1) open(player.items[0])
      else showList()
    },
  }
}
