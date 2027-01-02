// 鬼屋走廊的固定視角截圖與量測，用法見 README.md。
// node --experimental-websocket measure.mjs <網址> <輸出資料夾> <每處秒數> [uncapped] [landscape|portrait]
// 有 uncapped 只量幀率，沒有才截圖。
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
const [url, out, seconds, uncapped, only] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const port = uncapped ? 9341 : 9340
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`,
  `--user-data-dir=${mkdtempSync(tmpdir() + '/chrome-')}`, '--use-angle=metal', '--mute-audio', '--no-first-run', '--autoplay-policy=no-user-gesture-required',
  ...(uncapped ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : []), 'about:blank'], { stdio: 'ignore' })
const sleep = ms => new Promise(r => setTimeout(r, ms))
const views = [
  ['door', 52, 26.2, 0, 0], ['middle', 52, 22.5, 0, 0], ['lookback', 55, 18, Math.atan2(4.3, -5), 0],
]
const setups = [
  ['landscape', 1280, 720, 'high'], ['landscape', 1280, 720, 'low'], ['portrait', 390, 844, 'high'], ['portrait', 390, 844, 'low'],
]
const results = []
try {
  let target
  for (let i = 0; i < 40 && !target; i++) { await sleep(250); target = await fetch(`http://127.0.0.1:${port}/json`).then(r => r.json()).then(l => l.find(t => t.type === 'page')).catch(() => {}) }
  const ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r)
  let id = 0; const waiting = new Map(), errors = []
  ws.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id) { waiting.get(m.id)(m); waiting.delete(m.id) }
    else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text) }
  const send = (method, params = {}) => new Promise((ok, no) => { waiting.set(++id, m => m.error ? no(new Error(method + JSON.stringify(m.error))) : ok(m.result)); ws.send(JSON.stringify({ id, method, params })) })
  const run = async expression => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value }
  await send('Page.enable'); await send('Runtime.enable')
  const progress = { entry: 'search', ticket: true, pieces: ['carousel', 'cups', 'octopus', 'climb'], shaken: true, hasLamp: true, enteredHouse: false, remembered: false, posted: false }
  let script
  for (const [shape, w, h, quality] of setups.filter(([shape]) => !only || shape === only)) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true })
    await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
    if (script) await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: script })
    script = (await send('Page.addScriptToEvaluateOnNewDocument', { source: `
      if (location.protocol === 'http:') {
        sessionStorage.clear(); sessionStorage.setItem('kadori.save', ${JSON.stringify(JSON.stringify({ format: 4, game: 'x', progress }))})
        localStorage.setItem('kadori.settings.v1', JSON.stringify({ quality: '${quality}' }))
      }` })).identifier
    await send('Page.navigate', { url: url + '/?test&fps' })
    for (let i = 0; ; i++) { await sleep(500); if (await run(`!!document.querySelector('#enter') && !document.querySelector('#enter').hidden`)) break; if (i > 80) throw new Error('not ready: ' + await run('document.body.innerText.slice(0,300)')) }
    const started = await run(`(document.querySelector('#enter').click(), document.querySelector('#enter').innerText + ' / ' + document.querySelector('#quality').value)`)
    await sleep(4000)
    for (const [view, x, z, yaw, pitch] of views) {
      await run(`look(${x}, ${z}, ${yaw}, ${pitch})`)
      // The shutter comes down behind whoever turns the corner.
      await sleep(view === 'lookback' ? 8000 : 1500)
      const timing = await run(`new Promise(done => { const d = []; let last; const end = performance.now() + ${seconds * 1000}
        requestAnimationFrame(function f(t) { if (last) d.push(t - last); last = t; if (performance.now() < end) return requestAnimationFrame(f)
          const sum = d.reduce((a, b) => a + b), s = [...d].sort((a, b) => a - b)
          done({ frames: d.length, fps: +(d.length * 1000 / sum).toFixed(1), median: +s[d.length >> 1].toFixed(2), p99: +s[Math.floor(d.length * .99)].toFixed(2), worst: +s.at(-1).toFixed(1) }) }) })`)
      const text = await run(`[...document.querySelectorAll('output')].map(o => o.textContent).find(t => t.includes('fps')) ?? ''`)
      const gpu = await run(`(() => { const g = document.createElement('canvas').getContext('webgl2'); return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL) })()`)
      const drawn = text.match(/\S+ 批.*/)?.[0]; results.push({ shape, quality, view, ...timing, drawn, gpu }); console.log(shape, quality, view, JSON.stringify(timing), drawn)
      if (!uncapped) {
        await run(`(() => { const s = document.createElement('style'); s.id = 'bare'; s.textContent = 'body > *:not(canvas):not(:has(canvas)), #hud { visibility: hidden !important }'; document.head.append(s) })()`)
        await sleep(300)
        const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 })
        writeFileSync(`${out}/${shape}-${quality}-${view}.jpg`, Buffer.from(data, 'base64'))
        await run(`document.querySelector('#bare').remove()`)
      }
    }
  }
  console.log('errors:', errors)
  writeFileSync(`${out}/results-${only ?? 'all'}-${Date.now()}.json`, JSON.stringify(results, null, 1))
} finally { chrome.kill() }
