const key = 'kadori.settings.v1'

// Every choice is an input inside #options, saved under its id.
export function bindSettings(touch: boolean) {
  const find = <E extends HTMLElement>(id: string) => document.querySelector<E>('#' + id)!
  const volume = find<HTMLInputElement>('volume')
  const speed = find<HTMLInputElement>('speed')
  const fov = find<HTMLInputElement>('fov')
  const light = find<HTMLInputElement>('light')
  const quality = find<HTMLSelectElement>('quality')
  const subtitles = find<HTMLInputElement>('subtitles')
  const letters = find<HTMLSelectElement>('letters')
  const contrast = find<HTMLInputElement>('contrast')
  const all = [volume, speed, fov, light, quality, subtitles, letters, contrast]
  const storage = find('storage')
  // Phones start low and can be turned up.
  quality.value = touch ? 'low' : 'high'
  const usual = all.map(read)

  function read(input: typeof all[number]) {
    return input instanceof HTMLSelectElement ? input.value : input.type === 'checkbox' ? input.checked : input.valueAsNumber
  }

  // Anything out of place in the save is left as it was.
  function write(input: typeof all[number], value: unknown) {
    if (input instanceof HTMLSelectElement) {
      if ([...input.options].some(option => option.value === value)) input.value = value as string
    } else if (input.type === 'checkbox') {
      if (typeof value === 'boolean') input.checked = value
    } else if (Number.isInteger(value) && value as number >= +input.min && value as number <= +input.max) input.valueAsNumber = value as number
  }

  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null')
    for (const input of all) write(input, saved?.[input.id])
  } catch {
    storage.textContent = '無法讀取設定，已使用預設值。'
  }

  const units: Record<string, string> = { volume: '%', speed: '/10', fov: '°', light: '%' }
  function display() {
    for (const output of document.querySelectorAll<HTMLOutputElement>('#options output')) {
      const input = find<HTMLInputElement>(output.htmlFor.value)
      output.textContent = input.type === 'checkbox' ? input.checked ? '開' : '關' : input.value + units[input.id]
    }
    document.body.dataset.letters = letters.value
    document.body.classList.toggle('contrast', contrast.checked)
  }

  function store() {
    try {
      localStorage.setItem(key, JSON.stringify(Object.fromEntries(all.map(input => [input.id, read(input)]))))
      storage.textContent = ''
    } catch {
      storage.textContent = '無法儲存設定，變更僅在本次遊戲有效。'
    }
  }

  // Told after any change, while it is being dragged as well.
  const settings = {
    volume, speed, fov, light, quality, subtitles, changed: () => {},
  }
  display()
  for (const input of all) {
    input.addEventListener('input', () => {
      display()
      settings.changed()
    })
    input.addEventListener('change', store)
  }
  find('defaults').onclick = () => {
    all.forEach((input, i) => write(input, usual[i]))
    display()
    store()
    settings.changed()
  }
  return settings
}
