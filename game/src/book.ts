import type { Paper, Player } from './player'
import { broadcastOf } from './broadcast'
import { reached, type Item } from './progress'
import { paintPortrait } from './photo'
import { promise } from './recall'

// Wording follows docs/story.md. `done` ends the page, so it is only reached
// by reading that far.
const documents: Record<Exclude<Item, 'ticket'>, { title: string; note: string; done: string }> = {
  poster: { title: '尋人啟事', note: '辦公室布告欄', done: '看完了' },
  photo: { title: '家庭合照', note: '辦公室窗邊', done: '拿起照片' },
  letter: { title: '家書', note: '協尋資料夾', done: '收好' },
}
const photoAlt = '泛黃的合照。遠處是入口的歡迎牆和彩棚。笑著的孩子抬起左手，手腕上的錶停在四點五十二分，錶框缺了一角。身旁的大人被裁掉了臉。相紙白邊印著摩天輪。'
const letter = [
  '你還記得出口那道鐵門嗎？',
  '那天我找了你好久。\n我一直在想，要是沒有叫你到鐵門邊等我就好了。',
  '這些年，我每年都有回來。\n還是坐在出口外面的矮牆上。\n一坐，就是一整個下午。',
  '他們都勸我，別再找了。',
  '可是我總是擔心，\n萬一你回來的時候，找不到我怎麼辦？',
  '這次換我等你。',
  '你可以不用再等了。',
]
const staffNote = '家屬今日再次來訪。得知本園即將歇業，留下此信，請與當年的協尋資料一併保管。家屬每年走失那天，都會到出口外的矮牆坐一整個下午。'

function paragraph(text: string, className = '') {
  const p = document.createElement('p')
  p.textContent = text
  p.className = className
  return p
}

function picture(canvas: HTMLCanvasElement, alt: string) {
  canvas.setAttribute('role', 'img')
  canvas.setAttribute('aria-label', alt)
  return canvas
}

// Goal on top, then the list of belongings. A single item opens straight away.
let portrait: HTMLCanvasElement | undefined

export function bindBook(player: Player, photo: () => HTMLCanvasElement, replay: (what: 'promise' | 'broadcast') => void, remember: () => void) {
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

  function write(item: Paper): Node[] {
    if (item === 'photo') return [picture(photo(), photoAlt)]
    if (item === 'letter') return [paragraph(staffNote, 'staff'), ...letter.map(text => paragraph(text))]
    return [
      picture(portrait ??= paintPortrait(), '孩子的黑白大頭照'),
      paragraph('失蹤年份　民國 79 年（1990 年）'), paragraph('失蹤時年齡　8 歲'),
      paragraph('其餘字跡已經模糊。', 'faded'),
    ]
  }

  function open(item: Item) {
    if (item === 'ticket') return show(front)
    const { title, note } = documents[item]
    find('paper').replaceChildren(...write(item))
    find('finish').hidden = true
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
    if (reached(player.progress, 'truth')) {
      const again = document.createElement('button')
      again.textContent = '想起來的事'
      again.onclick = remember
      list.append(again)
    }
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
    // Found in the office. Closing it any other way leaves it unread.
    read(item: Paper, done: () => void) {
      open(item)
      contents.hidden = goal.hidden = true
      const finish = find<HTMLButtonElement>('finish')
      finish.textContent = documents[item].done
      finish.hidden = false
      finish.onclick = done
      find('bookTitle').textContent = '員工辦公室'
      reader.showModal()
      sheet.scrollTop = 0
    },
    open() {
      goal.querySelector('strong')!.textContent = player.goal.title
      goal.querySelector('span')!.textContent = player.goal.detail
      find('bookTitle').textContent = '物品冊'
      memory.hidden = !reached(player.progress, 'entrance')
      remembered.textContent = ''
      reader.showModal()
      if (player.items.length === 1) open(player.items[0])
      else showList()
    },
  }
}
