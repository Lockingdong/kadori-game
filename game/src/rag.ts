import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { chance, fibres } from './aged'
import { ropeEnds } from './coaster'
import { litByLamp } from './lantern'

// An old rope across the gap in the track, from one broken rail to the other, and
// on it a torn white cloth the size of a bed sheet, tied on by one corner near
// the far end. From the way between the platform and the rides it is something
// that hangs in the sky between the two ends. The climb hides it, and from the
// last rail one looks down on it. What it might be is left to whoever sees it:
// it has no shape of its own.
//
// It was a banner once, for a circus that came to play in the park: "tonight we
// open", in the red of every poster of its day. Who and when is torn off. The
// letters are drawn stroke by stroke and not set in type, and cannot be read from
// down in the park.

// How far the rope hangs through in the middle, and where along it the cloth is.
const sag = 0.24, tied = 0.74
const wide = 1.5, tall = 1.8, columns = 20, rows = 24
const step = 1 / 60

// The letters as a sign painter's stencil has them: thick round strokes in a box
// of 100, one below the other. They run down the way the cloth hangs, not quite.
const letter = 0.32, pitch = 0.35, lean = -0.6
// The middle of the first one, in metres from the corner it hangs from.
const first = [0.595, 0.599]
const letters: { thick: number; strokes: number[][] }[] = [
  // "This"
  { thick: 10.5, strokes: [[50, 4, 31, 26, 5, 44], [50, 4, 69, 26, 95, 44], [36, 42, 64, 42], [21, 60, 78, 60, 70, 77, 50, 97]] },
  // "evening"
  { thick: 8, strokes: [
    [7, 18, 29, 18, 29, 80, 7, 80, 7, 18], [7, 49, 29, 49], [59, 3, 51, 17, 39, 29], [55, 14, 80, 14, 71, 30],
    [43, 32, 92, 32, 92, 55, 43, 55, 43, 32], [67, 32, 64, 60, 53, 80, 37, 95], [73, 57, 73, 87, 78, 94, 97, 94, 97, 81]] },
  // "open"
  { thick: 7.5, strokes: [
    [7, 5, 7, 97], [7, 5, 42, 5, 42, 37, 7, 37], [7, 21, 42, 21], [58, 37, 58, 5, 93, 5, 93, 95, 83, 95], [58, 37, 93, 37], [58, 21, 93, 21],
    [27, 52, 73, 52], [21, 70, 79, 70], [41, 52, 40, 74, 31, 93], [60, 52, 60, 94]] },
  // "the show", the lower half of which is torn away.
  { thick: 7.5, strokes: [
    [8, 7, 21, 17], [3, 36, 17, 45], [5, 94, 22, 62], [64, 0, 64, 11], [35, 27, 35, 13, 95, 13, 95, 27], [45, 29, 85, 29],
    [43, 42, 89, 42, 89, 74, 43, 74, 43, 42], [43, 58, 89, 58], [65, 29, 65, 74], [54, 81, 38, 97], [76, 81, 94, 97]] },
]
const middle = (i: number) => [first[0] - pitch * i * Math.sin(lean), first[1] + pitch * i * Math.cos(lean)]

// Into the box of one letter, 100 wide. Whatever is drawn there stays there.
function inBox(ctx: CanvasRenderingContext2D, scale: number, i: number, draw: () => void) {
  const [x, y] = middle(i)
  ctx.save()
  ctx.translate(x * scale, y * scale)
  ctx.rotate(lean)
  ctx.scale(letter * scale / 100, letter * scale / 100)
  ctx.translate(-50, -50)
  draw()
  ctx.restore()
}

function print(ctx: CanvasRenderingContext2D, scale: number, strength: number) {
  const layer = document.createElement('canvas'), random = chance(46)
  layer.width = ctx.canvas.width
  layer.height = ctx.canvas.height
  const ink = layer.getContext('2d')!
  ink.lineCap = ink.lineJoin = 'round'
  // Brick red, bleached. Its edges are clean and none of it has run, or it would
  // be blood by lamplight.
  ink.strokeStyle = ink.fillStyle = '#9c4a3a'
  const trace = (points: number[]) => {
    ink.beginPath()
    for (let i = 0; i < points.length; i += 2) ink.lineTo(points[i], points[i + 1])
    ink.stroke()
  }
  letters.forEach(({ thick, strokes }, i) => inBox(ink, scale, i, () => {
    ink.lineWidth = thick
    strokes.forEach(trace)
  }))
  // One side of the frame, a thick line and a thin one, and the star over it.
  inBox(ink, scale, 0, () => {
    ink.lineCap = 'butt'
    ink.lineWidth = 8
    trace([-26, -8, -26, 345])
    ink.lineWidth = 2.5
    trace([-15, -8, -15, 345])
    ink.beginPath()
    for (let k = 0; k < 10; k++) {
      const far = k % 2 ? 11 : 27, a = Math.PI * k / 5
      ink.lineTo(50 + far * Math.sin(a), -38 - far * Math.cos(a))
    }
    ink.fill()
  })
  // Washed out in patches, flaked off in specks, and thin where it was creased.
  ink.globalCompositeOperation = 'destination-out'
  letters.forEach((_, n) => inBox(ink, scale, n, () => {
    for (let i = 0; i < 4; i++) {
      const px = 130 * random() - 30, py = 100 * random(), far = 14 + 26 * random()
      const pale = ink.createRadialGradient(px, py, 0, px, py, far)
      pale.addColorStop(0, `rgba(0,0,0,${0.2 + 0.3 * random()})`)
      pale.addColorStop(1, 'rgba(0,0,0,0)')
      ink.fillStyle = pale
      ink.fillRect(px - far, py - far, 2 * far, 2 * far)
    }
    ink.fillStyle = ink.strokeStyle = '#000'
    for (let i = 0; i < 200; i++) {
      ink.globalAlpha = 0.2 + 0.7 * random()
      ink.beginPath()
      ink.ellipse(135 * random() - 35, 110 * random(), 0.5 + 3 * random() ** 3, 0.4 + 1.5 * random() ** 2, 3 * random(), 0, 7)
      ink.fill()
    }
    ink.lineWidth = 1.2
    for (let i = 0; i < 5; i++) {
      const from = 130 * random() - 30
      ink.globalAlpha = 0.25 + 0.4 * random()
      trace([from, -5, from + 40 * (random() - 0.5), 105])
    }
    ink.globalAlpha = 1
  }))
  ctx.globalAlpha = strength
  ctx.drawImage(layer, 0, 0)
  ctx.globalAlpha = 1
}

// White once. Rain and mould, all of it grey: nothing here may look like blood.
// `strength` is how much there is of the letters, which only just come through
// to the back.
function cloth(strength: number) {
  const canvas = document.createElement('canvas'), W = canvas.width = 640, H = canvas.height = 768
  const ctx = canvas.getContext('2d')!, random = chance(815)
  ctx.fillStyle = '#c9c7bd'
  ctx.fillRect(0, 0, W, H)
  for (let i = 0; i < 90; i++) {
    const x = W * random(), y = H * random(), r = 20 + 90 * random()
    const spot = ctx.createRadialGradient(x, y, 0, x, y, r)
    const tone = ['84,88,78', '112,110,94', '228,226,216'][Math.floor(3 * random())]
    spot.addColorStop(0, `rgba(${tone},.32)`)
    spot.addColorStop(1, `rgba(${tone},0)`)
    ctx.fillStyle = spot
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  print(ctx, W / wide, strength)
  // Water ran down it and took the dirt along to the hem.
  for (let i = 0; i < 80; i++) {
    const x = W * random(), y = H * 0.7 * random(), tall = 120 + 420 * random()
    const run = ctx.createLinearGradient(0, y, 0, y + tall)
    run.addColorStop(0, 'rgba(84,86,76,0)')
    run.addColorStop(0.7, 'rgba(84,86,76,.3)')
    run.addColorStop(1, 'rgba(84,86,76,0)')
    ctx.fillStyle = run
    ctx.fillRect(x, y, 2 + 12 * random(), tall)
  }
  const hem = ctx.createLinearGradient(0, H * 0.6, 0, H)
  hem.addColorStop(0, 'rgba(70,72,62,0)')
  hem.addColorStop(1, 'rgba(70,72,62,.5)')
  ctx.fillStyle = hem
  ctx.fillRect(0, 0, W, H)
  for (let i = 0; i < 300; i++) {
    ctx.fillStyle = `rgba(52,56,48,${0.12 + 0.3 * random()})`
    ctx.beginPath()
    ctx.arc(W * random(), H * (1 - 0.8 * random() ** 1.6), 0.8 + 2.4 * random() ** 3, 0, 7)
    ctx.fill()
  }
  fibres(ctx, 0, 0, W, H, 900, random)

  // Frayed along three sides, with a few long rips and some holes. The corner
  // it hangs from is the first one, top left.
  ctx.globalCompositeOperation = 'destination-out'
  ctx.fillStyle = '#000'
  const fray = (length: number, place: (along: number, deep: number) => [number, number]) => {
    ctx.beginPath()
    ctx.moveTo(...place(0, -4))
    let deep = 10
    for (let at = 0; at <= length; at += 5 + 9 * random()) {
      deep = Math.max(3, Math.min(46, deep + 26 * (random() - 0.5)))
      ctx.lineTo(...place(at, deep + (random() < 0.12 ? 26 * random() : 0)))
    }
    ctx.lineTo(...place(length, -4))
    ctx.fill()
  }
  fray(W, (along, deep) => [along, H - deep])
  fray(H, (along, deep) => [W - deep * Math.min(1, along / 200), along])
  fray(H, (along, deep) => [0.7 * deep * Math.min(1, along / 300), along])
  const rip = (x: number, y: number, over: number, up: number, open: number) => {
    ctx.beginPath()
    ctx.moveTo(x - open, y)
    for (let t = 0.1; t < 1; t += 0.1) ctx.lineTo(x - open * (1 - t) + over * t + 5 * random(), y + up * t)
    ctx.lineTo(x + over, y + up)
    for (let t = 0.9; t > 0; t -= 0.1) ctx.lineTo(x + open * (1 - t) + over * t + 5 * random(), y + up * t)
    ctx.lineTo(x + open, y)
    ctx.fill()
  }
  rip(W * 0.3, H, 14, -H * 0.36, 17)
  rip(W * 0.5, H, -20, -H * 0.3, 12)
  rip(W * 0.95, H, 8, -H * 0.1, 20)
  rip(W, H * 0.42, -W * 0.17, 14, 9)
  // The corner that hung lowest is torn off, right through the last letter, and a
  // piece out of the star.
  inBox(ctx, W / wide, letters.length - 1, () => {
    ctx.beginPath()
    ctx.moveTo(-70, 260)
    for (let x = -70; x < 260; x += 8 + 8 * random()) ctx.lineTo(x, 74 - 0.1 * x + 11 * random())
    ctx.lineTo(260, 260)
    ctx.fill()
  })
  inBox(ctx, W / wide, 0, () => {
    ctx.beginPath()
    for (const [x, y] of [[53, -70], [49, -55], [54, -44], [50, -33], [56, -22], [55, -9], [72, -13], [84, -30], [80, -52], [68, -68]]) ctx.lineTo(x + 3 * random(), y + 3 * random())
    ctx.fill()
  })
  for (let i = 0; i < 8; i++) {
    const hx = W * (0.25 + 0.7 * random()), hy = H * (0.3 + 0.6 * random()), r = 5 + 12 * random()
    // What can still be read is left whole.
    if (letters.some((_, n) => Math.hypot(hx * wide / W - middle(n)[0], hy * wide / W - middle(n)[1]) < 0.26)) continue
    ctx.beginPath()
    for (let a = 0; a < 6.2; a += 0.5) ctx.lineTo(hx + r * (0.5 + 0.6 * random()) * Math.cos(a), hy + 1.5 * r * (0.5 + 0.6 * random()) * Math.sin(a))
    ctx.fill()
  }
  return canvas
}

// The cloth itself, as points held together by threads. It hangs the way it
// falls, and that is not the same on both sides.
class Cloth {
  readonly shape = new T.PlaneGeometry(wide, tall, columns, rows)
  private at = this.shape.getAttribute('position') as T.BufferAttribute
  private now = this.at.array as Float32Array
  private before: Float32Array
  private threads: { a: number; b: number; long: number; stiff: number }[] = []
  // Tied a little way in from the corner, so the corner itself hangs over.
  private held: number[] = []
  // How much of its speed it keeps. Less for a while, to come to rest.
  private keeps = 0.975
  // How it hung to begin with. The knot turns it back that way after a wind, or
  // the letters would end up facing anywhere.
  private rest?: Float32Array

  constructor() {
    const { now, at } = this, random = chance(79), line = columns + 1
    const join = (a: number, b: number, stiff: number) => {
      const long = Math.hypot(now[3 * a] - now[3 * b], now[3 * a + 1] - now[3 * b + 1])
      this.threads.push({ a, b, long, stiff })
    }
    for (let y = 0; y <= rows; y++) for (let x = 0; x <= columns; x++) {
      const i = y * line + x
      if (x < columns) join(i, i + 1, 1)
      if (y < rows) join(i, i + line, 1)
      if (x < columns && y < rows) {
        join(i, i + line + 1, 0.35)
        join(i + 1, i + line, 0.35)
      }
      // Old and stiff with dirt: it does not fold up small.
      if (x < columns - 3) join(i, i + 4, 0.09)
      if (y < rows - 3) join(i, i + 4 * line, 0.05)
      // And least of all across the letters.
      if (x < columns - 2 && y > 2) join(i, i - 3 * line + 3, 0.04)
    }
    for (const [x, y] of [[1, 1], [2, 1], [1, 2], [2, 2]]) this.held.push(y * line + x)
    const [tie] = this.held, from = [now[3 * tie], now[3 * tie + 1]]
    for (let i = 0; i < at.count; i++) {
      now[3 * i] -= from[0]
      now[3 * i + 1] -= from[1]
      now[3 * i + 2] = 0.1 * Math.sin(now[3 * i] * 13 + now[3 * i + 1] * 4) + 0.02 * random()
    }
    this.before = now.slice()
    for (let i = 0; i < 380; i++) {
      this.keeps = i < 200 ? 0.975 : 0.9
      this.move(0, 0)
    }
    this.keeps = 0.975
    this.rest = now.slice()
    this.show()
  }

  // `wind` in metres per second squared, away from whoever reads the letters.
  move(wind: number, time: number) {
    const { now, before, held, threads, rest } = this
    for (let i = 0; i < now.length; i += 3) {
      const flutter = 1 + 0.6 * Math.sin(time * 7 + now[i + 1] * 6 + now[i] * 9)
      const push = [wind * 0.3 * flutter, -9.8, -wind * flutter]
      if (rest) for (const k of [0, 2]) push[k] += 2.5 * (rest[i + k] - now[i + k])
      for (let k = 0; k < 3; k++) {
        const was = now[i + k]
        now[i + k] += (was - before[i + k]) * this.keeps + push[k] * step * step
        before[i + k] = was
      }
    }
    for (let round = 0; round < 8; round++) {
      for (const { a, b, long, stiff } of threads) {
        const i = 3 * a, j = 3 * b
        const x = now[j] - now[i], y = now[j + 1] - now[i + 1], z = now[j + 2] - now[i + 2]
        const far = Math.sqrt(x * x + y * y + z * z) || 1e-6, pull = 0.5 * stiff * (far - long) / far
        now[i] += x * pull
        now[i + 1] += y * pull
        now[i + 2] += z * pull
        now[j] -= x * pull
        now[j + 1] -= y * pull
        now[j + 2] -= z * pull
      }
      // Bunched into the knot.
      held.forEach((i, n) => {
        now[3 * i] = 0.012 * (n % 2)
        now[3 * i + 1] = -0.012 * (n >> 1)
        now[3 * i + 2] = 0
      })
    }
  }

  show() {
    this.at.needsUpdate = true
    this.shape.computeVertexNormals()
  }
}

// Out of the lamp's reach the night leaves it a shape against the sky, or it would
// be as grey as the sky is round the moon. By day it is as white as it ever was.
function againstSky<M extends T.Material>(material: M) {
  const lit = material.onBeforeCompile
  material.onBeforeCompile = (shader, renderer) => {
    lit.call(material, shader, renderer)
    shader.fragmentShader = shader.fragmentShader.replace('outgoingLight * dusk', 'outgoingLight * dusk * mix(0.12, 1.0, smoothstep(0.3, 1.0, dusk))')
  }
  const key = material.customProgramCacheKey()
  material.customProgramCacheKey = () => key + ' against sky'
  return material
}

function line(points: T.Vector3[], radius: number) {
  return new T.TubeGeometry(new T.CatmullRomCurve3(points), points.length * 3, radius, 5)
}

export function buildRag(group: T.Group) {
  const { near, far } = ropeEnds, long = near.distanceTo(far)
  const hemp = litByLamp(new T.MeshLambertMaterial({ color: 0x6d6656 }))
  // Along its own x over the gap. Turning it about that line swings the slack.
  const rope = new T.Group()
  rope.name = 'rag'
  rope.position.copy(near)
  const along = far.clone().sub(near).normalize(), side = along.clone().cross(new T.Vector3(0, 1, 0)).normalize()
  const lie = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(along, side.clone().cross(along), side))
  const on = (t: number) => new T.Vector3(t * long, -4 * sag * t * (1 - t), 0)
  const down = new T.Vector3(0, -1, 0).applyQuaternion(lie.clone().invert())
  const random = chance(12), parts = [line(Array.from({ length: 25 }, (_, i) => on(i / 24)), 0.011)]
  // What the pennants were tied with.
  for (let t = 0.07; t < 0.95; t += 0.09 + 0.1 * random()) {
    if (Math.abs(t - tied) < 0.06) continue
    const from = on(t), end = 0.05 + 0.13 * random()
    parts.push(line([from, from.clone().addScaledVector(down, end * 0.5).add(new T.Vector3(0.015, 0, 0.012)), from.clone().addScaledVector(down, end)], 0.005))
  }
  rope.add(new T.Mesh(mergeGeometries(parts), hemp))
  group.add(rope)

  // Made fast round both rails, each along the way it was bent.
  const rings = [{ at: near, bent: [0.95, -0.2, -0.24] }, { at: far, bent: [-0.98, 0.05, -0.17] }].flatMap(({ at, bent }) => {
    const turn = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(...bent).normalize())
    return [-0.03, 0.002, 0.036].map((z, i) => new T.TorusGeometry(0.248, 0.013, 5, 26).rotateY(0.07 * (i - 1)).translate(0, 0, z).applyQuaternion(turn).translate(at.x, at.y, at.z))
  })
  group.add(new T.Mesh(mergeGeometries(rings), hemp))

  const rag = new Cloth(), hung = new T.Group()
  for (const [side, strength] of [[T.FrontSide, 0.55], [T.BackSide, 0.08]] as const) {
    const map = new T.CanvasTexture(cloth(strength))
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 8
    const face = new T.Mesh(rag.shape, againstSky(litByLamp(new T.MeshLambertMaterial({ map, color: 0xc4c2b9, alphaTest: 0.5, side }))))
    // It moves about more than its first outline.
    face.frustumCulled = false
    hung.add(face)
  }
  // The letters to the last rail of the climb.
  hung.rotation.y = -1.55
  const knot = new T.Mesh(mergeGeometries([-0.016, 0.004, 0.022].map(y => new T.TorusGeometry(0.02, 0.009, 5, 12).rotateX(Math.PI / 2 + 8 * y).translate(0, y, 0))), hemp)
  hung.add(knot)
  group.add(hung)

  const swing = new T.Quaternion(), axis = new T.Vector3(1, 0, 0)
  function hang(angle: number) {
    rope.quaternion.copy(lie).multiply(swing.setFromAxisAngle(axis, angle))
    hung.position.copy(on(tied)).applyQuaternion(rope.quaternion).add(near)
  }
  hang(0)

  const way = new T.Vector3(), ahead = new T.Vector3()
  let time = 0, since = 0
  // A breath of wind now and then, never on a beat. Its clock runs wherever the
  // player is, so it is never because of anyone.
  let start = 4, length = 3, strength = 5
  // Returns whether it moved where `camera` could see. From down in the park only
  // with `distant`, which a weak device is spared.
  return (seconds: number, camera: T.Camera, distant: boolean) => {
    time += seconds
    // It takes a while to hang still again.
    if (time > start + length + 5) {
      start = time + 3 + 9 * random()
      length = 1.8 + 2.4 * random()
      strength = 3 + 5 * random()
    }
    since = Math.min(since + seconds, 0.1)
    way.copy(hung.position).sub(camera.position)
    const off = way.length()
    if (off > (distant ? 90 : 24) || since < 1 / 31 || camera.getWorldDirection(ahead).dot(way) < 0.3 * off) return false
    let moved = false
    for (; since >= step; since -= step) {
      const t = time - since - start
      if (t < 0) continue
      const wind = t < length ? strength * Math.sin(Math.PI * t / length) ** 2 : 0
      hang(0.012 * strength * Math.sin(t * 2.4) * Math.min(1, t) * Math.exp(-Math.max(0, t - length) * 0.7))
      rag.move(wind, time - since)
      moved = true
    }
    if (moved) rag.show()
    return moved
  }
}
