import type { Player } from './player'
import { broadcastOf } from './broadcast'
import { reached, type Item } from './progress'
import { promise } from './recall'

const documents: Record<Exclude<Item, 'ticket'>, { title: string; note: string }> = {
  poster: { title: '尋人啟事', note: '辦公室布告欄' },
  photo: { title: '窗邊的照片', note: '辦公室窗邊' },
  letter: { title: '家書', note: '辦公桌' },
}

// Goal on top, then the list of belongings. A single item opens straight away.
export function bindBook(player: Player, replay: (what: 'promise' | 'broadcast') => void) {
  const find = <E extends HTMLElement>(id: string) => document.querySelector<E>('#' + id)!
  const reader = find<HTMLDialogElement>('reader')
  const page = find('page')
  const goal = find('goal')
  const list = find('list')
  const sheet = find('sheet')
  const front = find('front')
  const back = find('back')
  const radio = find('radio')
  const flip = find<HTMLButtonElement>('flip')
  const memory = find('memory')
  const again = find<HTMLButtonElement>('again')
  const remembered = find('remembered')
  const contents = find<HTMLButtonElement>('contents')
  const zoom = find<HTMLButtonElement>('zoom')

  function show(view: HTMLElement) {
    for (const part of [list, sheet, front, back, radio]) part.hidden = part !== view
    flip.hidden = view !== front && view !== back
    const several = player.items.length > 1
    contents.hidden = view === list
    zoom.hidden = view === list
    // Reading one item out of several needs the height more than the goal does.
    goal.hidden = !player.goal.title || view === radio || (several && view !== list)
    view.scrollTop = 0
  }

  function open(item: Item) {
    if (item === 'ticket') return show(front)
    const { title, note } = documents[item]
    sheet.querySelector('small')!.textContent = note
    sheet.querySelector('h2')!.textContent = title
    show(sheet)
  }

  function showList() {
    const { items } = player
    list.replaceChildren(...items.map(item => {
      const button = document.createElement('button')
      button.textContent = item === 'ticket' ? '門票' : documents[item].title
      button.onclick = () => {
        open(item)
        contents.focus()
      }
      return button
    }))
    if (!items.length) list.textContent = '手上沒有東西。'
    const heard = document.createElement('button')
    heard.textContent = '園區廣播'
    heard.onclick = () => {
      find('announced').textContent = broadcastOf(player.progress).lines.join('')
      show(radio)
      contents.focus()
    }
    list.append(heard)
    show(list)
  }

  again.onclick = () => {
    remembered.textContent = `「${promise}」`
    replay('promise')
  }
  find('rebroadcast').onclick = () => replay('broadcast')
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
      memory.hidden = !reached(player.progress, 'entrance')
      remembered.textContent = ''
      reader.showModal()
      if (player.items.length === 1) open(player.items[0])
      else showList()
    },
  }
}
