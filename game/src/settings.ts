const key = 'kadori.settings.v1'

export function bindSettings() {
  const volume = document.querySelector<HTMLInputElement>('#volume')!
  const speed = document.querySelector<HTMLInputElement>('#speed')!
  const subtitles = document.querySelector<HTMLInputElement>('#subtitles')!
  const storage = document.querySelector('#storage')!
  const unavailable = '無法儲存設定，變更僅在本次遊戲有效。'

  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (Number.isInteger(saved?.volume) && saved.volume >= 0 && saved.volume <= 100)
      volume.valueAsNumber = saved.volume
    if (Number.isInteger(saved?.speed) && saved.speed >= 1 && saved.speed <= 10)
      speed.valueAsNumber = saved.speed
    if (typeof saved?.subtitles === 'boolean') subtitles.checked = saved.subtitles
  } catch {
    storage.textContent = '無法讀取設定，已使用預設值。'
  }

  function display() {
    document.querySelector('output[for=volume]')!.textContent = volume.value + '%'
    document.querySelector('output[for=speed]')!.textContent = speed.value + '/10'
    document.querySelector('output[for=subtitles]')!.textContent = subtitles.checked ? '開' : '關'
  }
  display()
  for (const input of [volume, speed, subtitles]) {
    input.addEventListener('input', display)
    input.addEventListener('change', () => {
      try {
        localStorage.setItem(key, JSON.stringify({
          volume: volume.valueAsNumber, speed: speed.valueAsNumber, subtitles: subtitles.checked,
        }))
        storage.textContent = ''
      } catch {
        storage.textContent = unavailable
      }
    })
  }
  return { volume, speed, subtitles }
}
