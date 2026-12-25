const windowMs = 30_000

// Test readout for ?fps: average rate and slowest frame over the last 30 seconds of play.
export function bindFps() {
  if (!new URLSearchParams(location.search).has('fps')) return
  const readout = document.createElement('output')
  readout.style.cssText = 'position:fixed;left:50%;bottom:calc(var(--bottom) + 64px);transform:translateX(-50%);padding:4px 10px;background:#101722df;font:12px monospace;pointer-events:none;white-space:nowrap'
  readout.hidden = true
  document.body.append(readout)
  const frames: number[] = []
  let total = 0
  let shown = 0
  return (delta: number, { calls, triangles }: { calls: number; triangles: number }) => {
    if (delta <= 0) return
    frames.push(delta)
    total += delta
    while (total - frames[0] >= windowMs) total -= frames.shift()!
    shown += delta
    if (shown < 500) return
    shown = 0
    readout.hidden = false
    const rate = (frames.length * 1000 / total).toFixed(1)
    const slowest = Math.round(frames.reduce((a, b) => Math.max(a, b)))
    readout.textContent = `${Math.round(total / 1000)} 秒　平均 ${rate} fps　最慢 ${slowest} ms　${calls} 批　${Math.round(triangles / 1000)} 千面`
  }
}
