// Plays the real park, without drawing it, in every order of the five rides.
// After each event a second park is rebuilt from the save and compared.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

// Signs and papers are painted, but nobody looks at them here.
const nothing = new Proxy(() => nothing, {
  get: (_, name) => name === Symbol.toPrimitive ? () => 0 : name === Symbol.iterator ? undefined : nothing,
  set: () => true,
})
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => nothing }) }

const src = name => JSON.stringify(fileURLToPath(new URL(`../src/${name}.ts`, import.meta.url)))
const entry = 'park-entry'
const [{ output }] = await build({
  configFile: false, logLevel: 'error',
  build: { write: false, minify: false, lib: { entry, formats: ['es'], fileName: 'park' } },
  plugins: [{
    name: 'park',
    resolveId: id => id.endsWith(entry) ? '\0' + entry : undefined,
    load: id => id === '\0' + entry ? `
      export { Box3, PerspectiveCamera, Group } from 'three'
      ${['progress', 'save', 'entrance', 'gates', 'player', 'route', 'carousel', 'cups', 'ball', 'octopus', 'climb', 'coaster', 'quake', 'judge', 'drawer', 'ground', 'reeds', 'crowd', 'hall', 'flashlight', 'lantern', 'litter', 'redcloth', 'doorcloth', 'court', 'memory', 'hill', 'sheet']
        .map(name => `export * from ${src(name)}`).join('\n')}
      export { beats as posting, poseAt, onBoardAt, facingGate } from ${src('closeup')}
      export { fovFor } from ${src('view')}
      export { viewAt, views } from ${src('ending')}` : undefined,
  }],
})
const {
  Group, Flashlight, lantern, dropped, firstFace, Box3, PerspectiveCamera, createEntrance, createGates, Player, Save, checkpoints, swingTime, gateAfter,
  Carousel, Cups, Octopus, Climb, Judge, Drawer, pavedAt, trails, deepAt, lostTickets, spill, crowd, shell, wardens, eastRow, climbEnd, climbZ, rides, newProgress, worldOf, fall, settled, cloth, hole, doorway,
  desk, machinery, backstage, signAt, boardAt, posting, poseAt, onBoardAt, viewAt, views, fovFor, photo, sheetSize, wheelAt, terrace, Quake, quakeAt, unsteady, shaking, hushed, swayAt, onClimb,
} = await import('data:text/javascript;base64,' + Buffer.from(output[0].code).toString('base64'))

const orders = (left, done = []) => left.length ? left.flatMap(one => orders(left.filter(x => x !== one), [...done, one])) : [done]
const south = Math.PI

// Where to stand and which way to look for everything there is to do.
const spots = {
  carousel: { x: 25 + 7.9 * Math.sin(Math.atan2(-6, 13)), z: -18 + 7.9 * Math.cos(Math.atan2(-6, 13)), yaw: Math.atan2(-6, 13) },
  cups: { x: 52, z: -11.6, yaw: 0 },
  octopus: { x: 88 + 8.3 * Math.sin(5.5 * Math.PI / 4), z: 2 + 8.3 * Math.cos(5.5 * Math.PI / 4), yaw: 5.5 * Math.PI / 4 },
  climb: { x: climbEnd - 0.4, z: climbZ, yaw: -Math.PI / 2 },
  house: { x: 60.3, z: 17.6, yaw: 0 },
  office: { x: 23.45, z: 23.6, yaw: south },
  board: { x: -4, z: 17.6, yaw: Math.PI / 2 },
  sign: { x: -6.4, z: 15.6, yaw: south },
}

function park() {
  const camera = new PerspectiveCamera(70, 16 / 9, 0.1, 320)
  const { group, walls, marks, notice, corner } = createEntrance()
  const gates = createGates(group, walls)
  const machines = [
    new Carousel(group, walls, marks.filter(mark => mark.name === 'carousel'), camera),
    ...[Cups, Octopus, Climb, Judge, Drawer].map(Ride => new Ride(group, camera)),
  ]
  const player = new Player(camera, walls, corner, notice, machines, gates)
  const at = name => {
    const { pitch = 0, ...spot } = spots[name]
    player.place({ ...spot, pitch })
  }
  const run = seconds => {
    for (let t = 0; t < seconds; t += 0.05) {
      gates.step(0.05)
      for (const machine of machines) machine.step(0.05)
    }
  }
  return { camera, walls, corner, notice, gates, machines, player, at, run }
}

function disk() {
  const data = new Map()
  return {
    data,
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => { data.set(key, value) },
    removeItem: key => { data.delete(key) },
  }
}

// The walls themselves, not what the gates were told.
const closed = ({ walls }, x, z) => walls.some(wall => wall.x === x && wall.z === z)
const doors = world => ({ office: !closed(world, 26, 17), side: !closed(world, 20, 23.5), exit: !closed(world, -4, 19) })

// Everything the player can tell apart, seen from every spot in turn.
function observe(world) {
  const { player, notice, machines } = world
  const offered = {}
  for (const name in spots) {
    world.at(name)
    offered[name] = player.action
  }
  return {
    doors: doors(world), offered, goal: player.goal, items: player.items,
    notice: notice.visible,
    moved: machines.map(({ share }) => share),
    lying: machines.map(({ paper, caught }) => (paper ?? caught).visible),
  }
}

// What the documents ask for at this point.
function expected({ pieces, ticket, posted, hasLamp, remembered }) {
  const found = rides.filter(ride => pieces.includes(ride)).length, whole = pieces.includes('office')
  const verbs = {
    carousel: '按住推轉台', cups: '按住轉開杯子', octopus: '按住拉低座艙', climb: '拿碎片', house: '按住抽出碎片', office: '按住拉開抽屜',
  }
  const offered = {}
  for (const piece in verbs)
    offered[piece] = pieces.includes(piece) || (piece === 'house' && !hasLamp) || (piece === 'office' && found < 5) ? '' : verbs[piece]
  return {
    doors: { office: found === 5, side: whole, exit: posted },
    offered: { ...offered, board: remembered && !posted ? '貼啟事' : '', sign: whole && !remembered ? '看告示牌' : '' },
    title: posted ? '門開了。' : remembered ? '把啟事貼回去。' : whole ? '回出口去。' : found === 5 ? '去員工辦公室。'
      : found === 4 ? hasLamp ? '進鬼屋找找。' : '去鬼屋看看。'
      : found ? `還有${'三兩一'[found - 1]}座戶外設施沒找。` : '尋找散落在園區內的尋人啟事。',
    items: [...posted ? [] : ['notice'], ...ticket ? ['ticket'] : []],
    notice: posted,
  }
}

function check(world, progress, when) {
  const { goal, moved, lying, ...seen } = observe(world)
  assert.deepEqual({ ...seen, title: goal.title }, expected(progress), when)
  world.machines.forEach(({ piece }, i) => {
    const taken = progress.pieces.includes(piece)
    assert.equal(lying[i], !taken, `${when}：${piece} 的碎片`)
    assert.equal(moved[i], piece !== 'climb' && taken ? 1 : 0, `${when}：${piece} 的位置`)
  })
}

const playing = park(), rebuilt = park()

const resumes = { carousel: '旋轉木馬', cups: '咖啡杯', octopus: '八爪章魚', climb: '月台', house: '鬼屋鐵網前', office: '辦公室' }
const pointAfter = ({ pieces, posted, hasLamp, remembered }) => {
  const name = posted || remembered ? '出口' : hasLamp && pieces.length === 4 ? '鬼屋門內' : resumes[pieces.at(-1)] ?? '售票亭'
  return checkpoints.find(point => point.name === name)
}

// As a new page would: read the file, then build everything from it.
function reload(storage, progress, when) {
  const found = new Save(() => storage, 'test').find()
  assert.equal(found.kind, 'ok', when)
  assert.deepEqual(found.progress, progress, when)
  // Whatever was going on before must not show through.
  rebuilt.gates.open()
  rebuilt.player.load(found.progress)
  const { x, z } = pointAfter(progress)
  assert.deepEqual([rebuilt.camera.position.x, rebuilt.camera.position.z], [x, z], `${when}：續玩位置`)
  // What follows the last piece is not shown twice, and holds no door.
  check(rebuilt, progress, when + '，重載後')
}

function take(world, piece, halfway) {
  world.at(piece)
  if (world.player.action.startsWith('按住')) {
    world.player.interact()
    world.run(0.6)
    const { ride } = world.player
    assert.ok(ride.share > 0 && ride.share < 1, piece)
    halfway()
    for (let i = 0; i < 40 && world.player.action !== '拿碎片'; i++) world.run(0.5)
    ride.release()
  }
  assert.equal(world.player.action, '拿碎片', piece)
  world.player.interact()
  if (piece === 'office') {
    // Both doors wait until what follows is over. Left before that, they are open.
    halfway(true)
    assert.deepEqual(doors(world), { office: false, side: false, exit: false }, '演出還沒完')
    world.gates.release()
  }
  // Longer than anything that goes on moving by itself afterwards.
  world.run(40)
}

test('24 種順序：每一步的門、碎片與目標都對，重載後也一樣', () => {
  const all = orders(rides.slice(0, 4)).map(order => [...order, 'house'])
  assert.equal(all.length, 24)
  all.forEach((order, turn) => {
    const storage = disk(), save = new Save(() => storage, 'test'), { player } = playing
    let saves = 0
    player.saved = progress => { saves++; save.write(progress) }
    player.load(searching())
    save.write(player.progress, true)
    const want = searching()
    const settled = when => {
      const label = `${order.join(' → ')}，${when}`
      check(playing, want, label)
      reload(storage, want, label)
    }
    settled('開始')
    ;[...order, 'office', 'recall', 'post'].forEach((event, step) => {
      // Looked at when the game begins, or on coming back with an older save.
      if (turn % 8 === step) {
        player.pocketTicket()
        want.ticket = true
        settled('收票')
      }
      if (event === 'recall') {
        let heard = 0
        player.reading = () => heard++
        // Nothing to put up yet, only something to read first.
        playing.at('board')
        assert.match(player.message, /告示牌/)
        playing.at('sign')
        player.interact()
        assert.equal(heard, 1)
        // Left before the end, it starts over from the office.
        reload(storage, want, order.join(' → ') + '，還沒聽完')
        player.remember()
        want.remembered = true
        // Only once.
        playing.at('sign')
        player.interact()
        assert.equal(heard, 1)
      } else if (event === 'post') {
        playing.at('board')
        player.interact()
        want.posted = true
        // Reloaded before the gate has even moved, it is already open.
        reload(storage, want, order.join(' → ') + '，剛貼上')
        assert.equal(doors(playing).exit, false)
        playing.run(gateAfter + swingTime + 0.1)
      } else {
        if (event === 'house') {
          player.place({ x: 52, z: 27.5, yaw: 0, pitch: 0 })
          assert.equal(player.action, '拿起手電筒')
          player.interact()
          want.hasLamp = true
          settled('拿起手電筒')
        }
        take(playing, event, taken => reload(storage, taken ? { ...want, pieces: [...want.pieces, event] } : want,
          `${order.join(' → ')}，${event} ${taken ? '剛拿到' : '動到一半'}`))
        want.pieces.push(event)
      }
      settled(event)
    })
    assert.equal(saves, want.pieces.length + 3 + Number(want.ticket))

    // Out through the gate. That is not saved.
    const before = storage.getItem('kadori.save')
    player.place({ x: -4, z: 18, yaw: south, pitch: 0 })
    player.setStick(0, 0.5)
    for (let i = 0; i < 200 && !player.ended; i++) player.step(0.05)
    assert.ok(player.ended, '走不出鐵門')
    assert.equal(storage.getItem('kadori.save'), before)
    reload(storage, want, '走出鐵門')
  })
})

// Where someone could walk to from the booth, on a grid finer than any gate.
const cell = 0.2, west = -70, north = -110, across = 1100, down = 800
const index = (x, z) => Math.round((z - north) / cell) * across + Math.round((x - west) / cell)
function reach({ walls }) {
  const map = new Uint8Array(across * down), body = 0.24
  for (const wall of walls) {
    const w = (wall.radius ?? wall.width / 2) + body, d = (wall.radius ?? wall.depth / 2) + body
    for (let j = Math.max(0, Math.ceil((wall.z - d - north) / cell)); j <= Math.min(down - 1, (wall.z + d - north) / cell); j++)
      for (let i = Math.max(0, Math.ceil((wall.x - w - west) / cell)); i <= Math.min(across - 1, (wall.x + w - west) / cell); i++)
        if (!wall.radius || Math.hypot(west + i * cell - wall.x, north + j * cell - wall.z) < w) map[j * across + i] = 1
  }
  const { x, z } = checkpoints.find(({ name }) => name === '售票亭'), queue = [index(x, z)]
  assert.equal(map[queue[0]], 0)
  map[queue[0]] = 2
  while (queue.length) {
    const at = queue.pop(), i = at % across
    for (const next of [i && at - 1, i < across - 1 && at + 1, at - across, at + across])
      if (next !== false && map[next] === 0) {
        map[next] = 2
        queue.push(next)
      }
  }
  // Within a step of the place.
  return ({ x, z }) => {
    for (let dx = -0.4; dx <= 0.41; dx += cell) for (let dz = -0.4; dz <= 0.41; dz += cell)
      if (map[index(x + dx, z + dz)] === 2) return true
    return false
  }
}

test('每個階段該去的地方都走得到，鎖著的地方走不到', () => {
  const street = { x: -4, z: 23 }
  const progress = searching()
  const look = () => {
    rebuilt.player.load(structuredClone(progress))
    const reaches = reach(rebuilt)
    assert.equal(reaches(spots.house), progress.hasLamp)
    for (const name of [...rides.slice(0, 4), 'board']) assert.ok(reaches(spots[name]), `走不到 ${name}`)
    assert.equal(reaches(spots.office), worldOf(progress).officeOpen, '辦公室')
    assert.equal(reaches(street), worldOf(progress).exitOpen, '門外')
    return reaches
  }
  for (const piece of [...rides, 'office']) {
    const reaches = look()
    if (piece === 'house') { progress.hasLamp = true; look() }
    for (const ride of rides.slice(0, 4)) assert.ok(reaches(pointAfter({ pieces: [ride] })), ride)
    progress.pieces.push(piece)
  }
  look()
  progress.remembered = true
  look()
  progress.posted = true
  look()
})

test('方向鍵與 WASD 走得一樣，同時按不會更快', () => {
  const walked = (...codes) => {
    const { player, camera } = park()
    player.place({ x: 19, z: -5, yaw: 0, pitch: 0 })
    for (const code of codes) player.key(code, true)
    for (let i = 0; i < 20; i++) player.step(0.05)
    return [camera.position.x, camera.position.z].map(v => v.toFixed(4)).join()
  }
  const still = walked()
  for (const [arrow, letter] of [['ArrowUp', 'KeyW'], ['ArrowDown', 'KeyS'], ['ArrowLeft', 'KeyA'], ['ArrowRight', 'KeyD']]) {
    assert.notEqual(walked(arrow), still)
    assert.equal(walked(arrow), walked(letter))
    assert.equal(walked(arrow, letter), walked(letter))
  }
})

test('踩出來的小路：每條都能順著走完，沒有東西擋住，路上也沒有草', () => {
  const { player, camera } = park()
  // With the side door of the office open.
  player.load({ ...searching(), hasLamp: true, ticket: true, pieces: [...rides, 'office'], shaken: true, posted: false })
  player.gates.release()
  for (const points of trails) for (const way of [points, [...points].reverse()]) {
    const [first, ...rest] = way
    player.place({ x: first[0], z: first[1], yaw: 0, pitch: 0 })
    for (const [x, z] of rest) {
      for (let i = 0; i < 700 && Math.hypot(x - camera.position.x, z - camera.position.z) > 0.3; i++) {
        player.place({ x: camera.position.x, z: camera.position.z, yaw: Math.atan2(camera.position.x - x, camera.position.z - z), pitch: 0 })
        player.setStick(0, 0.5)
        player.step(0.05)
      }
      assert.ok(Math.hypot(x - camera.position.x, z - camera.position.z) <= 0.3, `走不到 ${x}, ${z}`)
      assert.ok(deepAt(x, z) < -0.5, `路上有草 ${x}, ${z}`)
    }
  }
  for (const { name, x, z } of checkpoints) {
    assert.ok(deepAt(x, z) < 0, name)
  }
})

test('散落的舊票：都在路上或草根邊，越靠近票箱越密', () => {
  const all = lostTickets()
  assert.ok(all.length >= 400 && all.length <= 460, `${all.length} 張`)
  for (const { x, z } of all) assert.ok(deepAt(x, z) < 0.35 || Math.hypot(x - spill.x, z - spill.z) < spill.r, `在草叢裡 ${x}, ${z}`)
  const near = (from, to) => all.filter(({ z }) => z < from && z >= to).length
  assert.ok(near(9, 1) < near(1, -7) && near(1, -7) < near(-7, -15))
})

// The ways between all places, the way someone would go who never sets foot in
// the grass. Shortest along what is open, a step at a time.
// `open` keeps what does not change from one state of the park to the next.
function wayFinder({ walls }, open) {
  const step = 0.4, x0 = -36, z0 = -74, wide = 372, high = 284, body = 0.32
  const clear = new Uint8Array(wide * high)
  const place = at => [x0 + at % wide * step, z0 + Math.floor(at / wide) * step]
  for (let at = 0; at < clear.length; at++) {
    const [x, z] = place(at)
    // Nothing is built under the climb, but its edges stop whoever is up there.
    if (x > 34 && z < -63 && Math.abs(z - climbZ) > 0.6) continue
    clear[at] = (open[at] ??= deepAt(x, z) < 0) && !walls.some(wall => wall.radius ? Math.hypot(x - wall.x, z - wall.z) < wall.radius + body
      : Math.abs(x - wall.x) < wall.width / 2 + body && Math.abs(z - wall.z) < wall.depth / 2 + body)
  }
  const nearest = ({ x, z }) => {
    let best = -1, least = 0.9
    for (let at = 0; at < clear.length; at++) {
      const [px, pz] = place(at), away = Math.hypot(px - x, pz - z)
      if (clear[at] && away < least) [best, least] = [at, away]
    }
    assert.ok(best >= 0, `${x}, ${z} 旁邊沒有路`)
    return best
  }
  return from => {
    const start = nearest(from), before = new Int32Array(clear.length).fill(-1), far = new Float32Array(clear.length).fill(Infinity)
    far[start] = 0
    // Good enough without a heap: the ring being worked on is never large.
    let ring = [start]
    while (ring.length) {
      const next = []
      for (const at of ring) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const to = at + dz * wide + dx, long = far[at] + step * Math.hypot(dx, dz)
        // No cutting across corners.
        if (!clear[to] || !clear[at + dx] || !clear[at + dz * wide] || long >= far[to] - 1e-4) continue
        far[to] = long
        before[to] = at
        next.push(to)
      }
      ring = next
    }
    return to => {
      let at = nearest(to)
      assert.ok(far[at] < Infinity, `只走小路到不了 ${to.x}, ${to.z}`)
      const long = far[at], points = []
      for (; at >= 0; at = before[at]) points.unshift(place(at))
      return { long, points }
    }
  }
}

test('24 種順序：每一段都只走小路就到得了，玩家實際走完', () => {
  const world = park(), { player, camera } = world
  const booth = checkpoints.find(({ name }) => name === '售票亭')
  const legs = new Map(), open = [], finders = new Map(), ways = new Map()
  const walk = (name, progress, from, to) => {
    player.load(structuredClone(progress))
    // Doors that swing are fully open.
    world.gates.release()
    player.sync()
    world.gates.open()
    const doors = progress.pieces.length, start = `${doors} ${from.x} ${from.z}`
    if (!finders.has(doors)) finders.set(doors, wayFinder(world, open))
    if (!ways.has(start)) ways.set(start, finders.get(doors)(from))
    const { long, points } = ways.get(start)(to)
    player.place({ x: points[0][0], z: points[0][1], yaw: 0, pitch: 0 })
    for (const [x, z] of points.slice(1)) {
      let tries = 0
      while (Math.hypot(x - camera.position.x, z - camera.position.z) > 0.2) {
        assert.ok(tries++ < 80, `${name}：卡在 ${camera.position.x.toFixed(1)}, ${camera.position.z.toFixed(1)}`)
        player.place({ x: camera.position.x, z: camera.position.z, yaw: Math.atan2(camera.position.x - x, camera.position.z - z), pitch: 0 })
        player.setStick(0, 0.5)
        player.step(0.05)
      }
    }
    // Where the piece itself can be reached for.
    assert.ok(Math.hypot(to.x - camera.position.x, to.z - camera.position.z) < 1.1, name)
    legs.set(name, long)
  }
  const none = searching(), four = { ...none, hasLamp: true, pieces: rides.slice(0, 4) }
  const five = { ...four, pieces: [...rides] }, six = { ...five, pieces: [...rides, 'office'] }
  for (const ride of rides.slice(0, 4)) {
    walk(`start ${ride}`, none, booth, spots[ride])
    for (const other of rides.slice(0, 4)) if (other !== ride) walk(`${ride} ${other}`, none, spots[ride], spots[other])
    walk(`${ride} house`, four, spots[ride], spots.house)
  }
  walk('house office', five, spots.house, spots.office)
  walk('office board', six, spots.office, spots.board)
  const longs = orders(rides.slice(0, 4)).map(order => [...order, 'house']).map(order => {
    const stops = ['start', ...order, 'office', 'board']
    return [stops.slice(1).reduce((sum, to, i) => sum + legs.get(`${stops[i]} ${to}`), 0), order]
  }).sort(([a], [b]) => a - b)
  assert.equal(longs.length, 24)
  if (process.env.WAYS) {
    for (const [name, long] of legs) console.log(name, Math.round(long))
    console.log('最短', Math.round(longs[0][0]), longs[0][1].join(), '最長', Math.round(longs[23][0]), longs[23][1].join())
  }
})

test('紙人與牛頭馬面：互不重疊，走廊、判官殿與員工通道中間都走得過去', () => {
  const all = [...crowd.flat(), ...wardens]
  for (const [i, a] of all.entries()) for (const b of all.slice(i + 1))
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.7, `${a.x}, ${a.z} 與 ${b.x}, ${b.z}`)
  const { player, camera } = park()
  player.load({ ...searching(), hasLamp: true, pieces: rides.slice(0, 4) })
  const way = [[52, 29], [52, 18.2], [60.3, 17.9], [66.1, 17.8], [66.1, 14], [40, 14], [30, 14]]
  for (const points of [way, [...way.slice(1).reverse(), [52, 26.5]]]) {
    player.place({ x: points[0][0], z: points[0][1], yaw: 0, pitch: 0 })
    for (const [x, z] of points.slice(1)) {
      for (let i = 0; i < 900 && Math.hypot(x - camera.position.x, z - camera.position.z) > 0.3; i++) {
        player.place({ x: camera.position.x, z: camera.position.z, yaw: Math.atan2(camera.position.x - x, camera.position.z - z), pitch: 0 })
        player.setStick(0, 0.5)
        player.step(0.05)
      }
      assert.ok(Math.hypot(x - camera.position.x, z - camera.position.z) <= 0.3, `走不到 ${x}, ${z}`)
    }
  }
  player.place({ x: 52, z: 26.5, yaw: Math.PI, pitch: 0 })
  player.setStick(0, 1)
  for (let i = 0; i < 30; i++) player.step(0.05)
  assert.ok(camera.position.z < 27 && player.progress.enteredHouse)
})

test('紙人：從門口只看到正面，右轉後回頭看得到西側四尊空的背後', () => {
  const paper = crowd[0], west = paper.filter(({ x }) => x < 52)
  assert.equal(paper.length, 6)
  assert.equal(west.length, 4)
  // Four boys and two girls, the second and the fourth on the west side.
  assert.deepEqual(west.map(({ kind }) => kind), ['boy', 'girl', 'boy', 'girl'])
  assert.ok(paper.every(({ x, kind }) => x < 52 || kind === 'boy'))
  const { walls } = park().player
  // Nothing but another figure stands this close to one.
  const clear = (from, to) => {
    for (let t = 0; t < 0.95; t += 0.005) {
      const x = from.x + (to.x - from.x) * t, z = from.z + (to.z - from.z) * t
      if (walls.some(w => !('radius' in w) && Math.abs(x - w.x) < w.width / 2 && Math.abs(z - w.z) < w.depth / 2)) return false
    }
    return true
  }
  // Away from where it faces, in degrees.
  const round = (stand, from) => {
    const turn = Math.atan2(from.x - stand.x, from.z - stand.z) - stand.turn
    return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) * 180 / Math.PI
  }
  for (const x of [51.5, 52, 52.5]) for (const stand of paper) assert.ok(round(stand, { x, z: 26.5 }) < 60, `${stand.x}, ${stand.z}`)
  // Just past the line where the shutter comes down.
  for (const from of [{ x: 54.2, z: 18 }, { x: 55, z: 18 }]) for (const stand of west) {
    assert.ok(clear(from, stand), `${from.x} 看不到 ${stand.z}`)
    assert.ok(round(stand, from) > shell * 180 / Math.PI + 25, `${from.x} 看 ${stand.z} 是 ${round(stand, from)}`)
  }
  // Two people wide all the way.
  for (const a of west) for (const b of paper.filter(({ x }) => x > 52)) assert.ok(b.x - a.x - 2 * 0.27 > 2)
})

test('走廊壁畫：只有東牆空著一個孩子的位置，在兩尊紙人中間，不被柱子擋住', () => {
  // Hands held out with no child in front of them.
  const alone = people => people.filter(({ x, hand }) => hand && !people.some(one => one.tall < 0.7 && one.x > x && one.x < x + 0.6))
  const [left, ...more] = alone(eastRow)
  assert.equal(more.length, 0)
  const next = Math.min(...eastRow.filter(({ x }) => x > left.x).map(({ x }) => x))
  assert.ok(next - left.x > 1, `${next - left.x}`)
  // 26.9 is where the wall starts, by the door.
  const free = 26.9 - (left.x + 0.45), [near, far] = crowd[0].filter(stand => stand.x > 52).map(({ z }) => z)
  assert.ok(free < near - 0.5 && free > far + 0.5, `${free}`)
  for (const { x } of eastRow) for (const post of [26.8, 24, 21.2]) assert.ok(Math.abs(26.9 - x - post) > 0.15, `${x}`)
})

test('員工通道：紙人越往裡越不完整，最後一尊又是完整的', () => {
  const kinds = ['blank', 'half', 'bones'], inward = crowd[2].toSorted((a, b) => b.x - a.x), last = inward.pop()
  const steps = inward.map(({ kind }) => kinds.indexOf(kind))
  assert.deepEqual(steps, steps.toSorted())
  assert.equal(new Set(steps).size, 3)
  assert.equal(last.kind, 'boy')
})

test('布景：案桌上的東西不超出桌面，鏈條高過頭頂，通道兩側的木料貼著牆', () => {
  const each = (mesh, check) => {
    const place = mesh.geometry.getAttribute('position')
    for (let i = 0; i < place.count; i++) {
      const [x, y, z] = [place.getX(i), place.getY(i), place.getZ(i)]
      assert.ok(check(x, y, z), `${x.toFixed(3)}, ${y.toFixed(3)}, ${z.toFixed(3)}`)
    }
  }
  each(desk(), (x, y, z) => x > 57.4 && x < 60.6 && z > 18.9 && z < 19.9 && y > 0.89 && y < 1.3)
  each(machinery(), (x, y, z) => (y < 0.06 || y > 2.1) && x > 50.05 && x < 53.95)
  each(backstage(), (x, y, z) => z > 12.13 && z < 15.9 && (y < 0.05 || z < 12.5 || z > 15.55))
})

test('腳步：主要設施前是水泥地，草地上不是', () => {
  const { areas } = createEntrance()
  for (const name of ['售票亭', '旋轉木馬', '咖啡杯', '八爪章魚', '出口']) {
    const { x, z } = checkpoints.find(point => point.name === name)
    assert.ok(pavedAt(areas, x, z) > 0, name)
  }
  assert.ok(pavedAt(areas, -2, -30) < 0)
})

test('碰撞：擦到門柱或圍欄端頭會滑過去，正面撞牆不會穿過', () => {
  const { player, camera } = park()
  const walk = (x, z, yaw, seconds) => {
    player.place({ x, z, yaw, pitch: 0 })
    player.held.add('KeyW')
    for (let t = 0; t < seconds; t += 0.02) player.step(0.02)
    player.held.clear()
    return camera.position
  }
  // The post beside the house's inner door, then the end of the fence by the ramp.
  // Stuck on the post it would stop at 65.17; past it the canvas of doorcloth.ts stops it.
  assert.ok(walk(66, 15.69, Math.PI / 2, 2).x < 64.7)
  assert.ok(walk(30.72, -41, 0, 2).z < -43.5)
  // Straight at the middle of the house's long wall.
  const { x, z } = walk(50, 10.5, south, 3)
  assert.ok(Math.abs(x - 50) < 0.01 && z < 11.7)
})

test('咖啡杯的皮球：杯子一轉開就掉，停在碎片旁的轉台上，讀檔後也在那裡', () => {
  const { machines: [, cups], at, camera } = park(), { ball } = cups
  const where = () => ball.place.toArray()
  // Behind the middle of the cup until the cup has been rolled.
  assert.ok(where()[2] < cups.cup.position.z - 0.5)
  at('cups')
  cups.press()
  for (let t = 0; cups.share < 1; t += 0.05) {
    assert.ok(t < 8 && !ball.falling && where()[1] > 1.7, '杯子還沒轉開')
    cups.step(0.05)
  }
  assert.ok(ball.falling && where()[2] > cups.cup.position.z, '轉到面前就掉')
  let hits = 0
  for (let t = 0; t < settled + 0.1; t += 0.05) {
    if (ball.falling) assert.equal(cups.action, '', '掉完才能拿碎片')
    cups.step(0.05)
    if (cups.landed) hits++
    const [x, y, z] = where()
    assert.ok(y >= 0.68 && y < 1.95, `高度 ${y}`)
    assert.ok(Math.hypot(x - camera.position.x, z - camera.position.z) > 0.9, '不碰到玩家')
  }
  assert.equal(hits, 3)
  assert.ok(settled < 1.6, '不讓玩家久等')
  assert.equal(cups.action, '拿碎片')
  const rest = where(), [x, y, z] = rest
  assert.ok(Math.abs(y - 0.685) < 0.001)
  assert.ok(Math.hypot(x - 52, z + 19) < 6.7, '留在轉台上')
  assert.ok(Math.hypot(x - cups.cup.position.x, z - cups.cup.position.z) > 1.2, '不碰盤子')
  assert.ok(x - 0.145 > new Box3().setFromObject(cups.paper).max.x, '不壓到碎片')
  assert.ok(cups.press())
  cups.step(1)
  assert.deepEqual(where(), rest)
  cups.load(true)
  assert.deepEqual(where(), rest)
  cups.load(false)
  assert.ok(where()[1] > 1.7)
  // Never through the rim on the way, and no jumps.
  for (let t = 0, last = fall(0); t < settled; t += 0.01) {
    const now = fall(t)
    assert.ok(Math.hypot(now.out - last.out, now.up - last.up) < 0.07, `${t}`)
    assert.ok(Math.hypot(now.out - 1.03, now.up - 1.62) > 0.13, `杯緣 ${t}`)
    last = now
  }
})

test('紅布與布景的破洞：沿著員工通道都疊成一個孩子，轉彎時分開', () => {
  const eye = 1.18
  // Where the hole appears on the plane of the cloth, as seen by the player.
  const seen = (x, z) => {
    const share = (x - cloth.x) / (x - hole.x)
    return { off: z + (hole.z - z) * share - cloth.z, half: hole.wide / 2 * share,
      low: eye + (hole.y - hole.high / 2 - eye) * share, high: eye + (hole.y + hole.high / 2 - eye) * share }
  }
  // Anywhere a player can walk from far off, and near the middle to the last steps.
  for (let x = 66; x > 31.2; x -= 0.5) for (const z of x > 45 ? [13.75, 14, 14.25] : x > 36 ? [13.85, 14, 14.15] : [13.98, 14.02]) {
    const { off, half, low, high } = seen(x, z)
    assert.ok(Math.abs(off) < half, `${x}, ${z} 頭在領口上`)
    assert.ok(low < cloth.top, `${x}, ${z} 頭與領口之間沒有空隙`)
    assert.ok(high > 1.15 && high < 1.3, `${x}, ${z} 身高 ${high}`)
  }
  const { off, half } = seen(29.2, 14.8)
  assert.ok(Math.abs(off) > 2 * half, '轉彎前頭已經滑開')
  // The way past stays open, the railing does not.
  const { player, camera } = park()
  const walk = z => {
    player.place({ x: 32, z, yaw: Math.PI / 2, pitch: 0 })
    player.setStick(0, 0.5)
    for (let i = 0; i < 200; i++) player.step(0.05)
    return camera.position.x
  }
  assert.ok(walk(13.5) > 28.2)
  assert.ok(walk(14.8) < 26)
})

test('通道入口的門簾：只能從中間穿過，穿過前看不到紅衣，穿過時正面對著', () => {
  const { player, camera } = park(), free = doorway.gap / 2 - 0.24
  for (let z = 12.5; z < 15.6; z += 0.1) {
    player.place({ x: 65.8, z, yaw: Math.PI / 2, pitch: 0 })
    player.setStick(0, 0.5)
    for (let i = 0; i < 60; i++) {
      player.step(0.05)
      // Wherever someone starts, this is where they cross.
      if (Math.abs(camera.position.x - doorway.x) < 0.1) assert.ok(Math.abs(camera.position.z - 14) <= free + 0.02, `${z}`)
    }
    if (Math.abs(z - 14) > 0.5) assert.ok(camera.position.x > doorway.x, `${z} 被門簾擋住`)
  }
  // From the curtain of lost property the line to the cloth runs into the canvas.
  for (const [x, z] of [[66, 17.5], [66.5, 16.8], [66, 16], [66, 15]]) {
    const at = z + (cloth.z - z) * (x - doorway.x) / (x - cloth.x)
    assert.ok(Math.abs(at - 14) > doorway.gap / 2 + 0.24, `${x}, ${z}`)
  }
  // In the gap, as far to one side as it goes, the head is still on the cloth.
  const off = free * (cloth.x - hole.x) / (doorway.x - hole.x)
  assert.ok(off < 0.04)
})

// From the top down to the platform at a steady walk, as main.ts runs it.
function descend({ player, camera }, quake, facing = Math.PI / 2) {
  const seen = { blows: [], stuck: 0, low: 0, roll: 0 }
  player.place({ x: climbEnd - 0.5, z: climbZ, yaw: facing, pitch: 0 })
  player.setStick(0, facing > 0 ? 0.5 : -0.5)
  for (let i = 0; i < 1600 && camera.position.x > 33; i++) {
    const { x } = camera.position, floor = camera.position.y - quake.sway.drop
    player.step(1 / 60)
    if (camera.position.x === x) seen.stuck += 1 / 60
    if (quake.arrived(camera.position, player.climbing) && player.jolt()) {
      seen.blows.push(camera.position.x)
      quake.start()
    }
    if (quake.step(1 / 60)) player.toss(quake.sway)
    seen.low = Math.min(seen.low, quake.sway.drop)
    seen.roll = Math.max(seen.roll, Math.abs(camera.rotation.z))
    assert.ok(Math.abs(camera.position.y - floor) < 1.5)
  }
  assert.ok(camera.position.x <= 33, '走不下來')
  return seen
}

test('下坡的大震動：拿到碎片才有，只有一次，停步到懸住為止，之後站姿完全復原', () => {
  const world = park(), { player, camera } = world, storage = disk(), save = new Save(() => storage, 'test')
  const quake = new Quake(createEntrance().span)
  player.saved = progress => save.write(progress)
  player.load(searching())
  quake.load(false)
  assert.equal(descend(world, quake).blows.length, 0, '沒拿碎片')
  take(world, 'climb', () => {})
  const first = descend(world, quake)
  assert.equal(first.blows.length, 1)
  assert.ok(Math.abs(first.blows[0] - quakeAt) < 0.1)
  assert.ok(Math.abs(first.stuck - unsteady) < 0.1, `停了 ${first.stuck} 秒`)
  assert.ok(first.low < -1 && first.low > -1.35 && first.roll > 0.4 && first.roll < 0.6, JSON.stringify(first))
  assert.equal(camera.rotation.z, 0)
  assert.equal(player.aside, 0)
  assert.equal(new Save(() => storage, 'test').find().progress.shaken, true)
  assert.equal(descend(world, quake).blows.length, 0, '第二次')
  // A save from before this existed, and coming down backwards.
  const { shaken, ...old } = structuredClone(player.progress)
  storage.setItem('kadori.save', JSON.stringify({ format: 2, game: 'old', progress: old }))
  player.load(new Save(() => storage, 'test').find().progress)
  quake.load(player.progress.shaken)
  assert.equal(descend(world, quake, -Math.PI / 2).blows.length, 1, '舊存檔')
})

test('大震動：前後坡道都在原位，震動中才移動', () => {
  const { span } = createEntrance(), quake = new Quake(span)
  const pose = () => [span.frame, span.plate, span.rails].flatMap(part => {
    part.updateMatrix()
    return part.matrix.elements.map(value => +value.toFixed(6) + 0)
  })
  const rest = pose()
  assert.ok(rest.every(Number.isFinite))
  for (const done of [false, true]) {
    quake.load(done)
    assert.deepEqual(pose(), rest, `讀檔 ${done}`)
  }
  quake.start()
  for (let t = 0; t < hushed + 0.1; t += 1 / 60) {
    quake.step(1 / 60)
    const now = pose()
    assert.ok(now.every(Number.isFinite), `${t} 秒`)
    if (Math.abs(t - 1.8) < 0.01) assert.notDeepEqual(now, rest)
  }
  assert.deepEqual(pose(), rest, '震完')
})

test('大震動：中途回到檢查點就停止，走上坡不會觸發', () => {
  const world = park(), { player, camera } = world, quake = new Quake(createEntrance().span)
  player.load({ ...searching(), pieces: ['climb'] })
  for (let x = 34.1; x < quakeAt + 0.9; x += 0.1) assert.equal(quake.arrived({ x }, true), false)
  assert.equal(quake.arrived({ x: quakeAt - 0.1 }, true), false)
  assert.ok(player.jolt())
  quake.start()
  quake.step(0.05)
  player.toss(quake.sway)
  assert.ok(quake.hushed && camera.rotation.z !== 0)
  player.reset()
  quake.load(player.progress.shaken)
  assert.equal(camera.rotation.z, 0)
  assert.ok(!quake.hushed)
  player.setStick(0, 0.5)
  assert.equal(player.step(0.05), true)
  assert.ok(hushed > shaking && swayAt(shaking).drop === 0)
})

test('鬼屋門口：升到頂才可拿燈，無燈擋在門內，途中重載直接開門', () => {
  const world = park(), { player, camera, gates } = world
  const progress = { ...searching(), pieces: rides.slice(0, 3) }
  player.load(progress)
  const atDoor = () => player.place({ x: 52, z: 27.6, yaw: 0, pitch: 0 })
  const advance = () => {
    player.setStick(0, 0.7)
    for (let i = 0; i < 40; i++) player.step(0.05)
    player.stop()
  }
  atDoor()
  advance()
  assert.ok(camera.position.z > 27 && !player.action)
  world.at('climb')
  player.interact()
  atDoor()
  gates.step(4)
  assert.equal(player.action, '')
  advance()
  assert.ok(camera.position.z > 27)
  rebuilt.player.load(structuredClone(progress))
  assert.ok(rebuilt.gates.lampReady)
  gates.step(1.1)
  advance()
  assert.ok(camera.position.z > 26 && camera.position.z < 27)
  assert.equal(player.action, '拿起手電筒')
  player.interact()
  assert.ok(progress.hasLamp && !gates.lampReady)
  advance()
  assert.ok(camera.position.z < 25)
})

test('拿燈轉過彎就落門，重載或回安全點都在門內', () => {
  const world = park(), { player, gates, camera } = world
  let closedTimes = 0
  player.closedBehind = () => closedTimes++
  const progress = { ...searching(), pieces: rides.slice(0, 4), hasLamp: true }
  player.load(progress)
  player.place({ x: 53.8, z: 18.3, yaw: -Math.PI / 2, pitch: 0 })
  player.key('KeyW', true)
  for (let i = 0; i < 14; i++) player.step(0.05)
  assert.equal(progress.enteredHouse, true)
  assert.equal(closedTimes, 1)
  assert.ok(gates.opening)
  player.reset()
  assert.ok(camera.position.z < 26)
  player.load(structuredClone(progress))
  assert.ok(closed(world, 52, 27))
  assert.ok(camera.position.z < 26)
  assert.equal(gates.opening, false)
  assert.equal(player.action, '')
  world.at('house')
  assert.equal(player.action, '按住抽出碎片')
})

test('手電筒：同一支從地上拿起，掃過腳邊，停在第一尊紙人的臉上，之後只剩光，看不到手也看不到燈', () => {
  const group = new Group(), lamp = new Flashlight(group), torch = lamp.torch
  const view = new PerspectiveCamera(70, 2, 0.1, 420)
  view.position.set(52, 1.18, 27.8)
  lamp.step(view, false, true)
  assert.ok(group.getObjectById(torch.id))
  assert.ok(torch.visible && torch.position.equals(dropped))
  lamp.pick(view, false)
  const y = [], seen = [], off = []
  let last
  for (let i = 0; i < 21; i++) {
    lamp.step(view, true, false, 0.1)
    seen.push(torch.visible)
    lamp.pickView.updateMatrixWorld()
    // Out of the picture by the time it is gone.
    if (torch.visible) last = torch.position.clone().project(lamp.pickView)
    y.push(lantern.lampTo.value.y)
    off.push(firstFace.clone().sub(lantern.lampAt.value).angleTo(lantern.lampTo.value) * 180 / Math.PI)
    assert.equal(lantern.lampLevel.value, 1)
    assert.equal(lamp.torch, torch)
    assert.equal(view.position.y, 1.18)
  }
  assert.ok(y[0] > 0 && y[9] < -0.25 && y[20] > 0)
  // On its feet first, a quarter of a second on its face, then ahead.
  assert.ok(off[9] > 15 && off[13] < 2 && off[15] < 2 && off[20] > 8, `${off.map(Math.round)}`)
  assert.ok(crowd[0].some(({ x, z, kind }) => kind === 'boy' && x === firstFace.x && Math.abs(z - firstFace.z) < 0.2))
  assert.ok(seen[0] && !seen.slice(10).includes(true))
  assert.ok(last.y < -1, `消失時還在畫面裡 ${last.y}`)
  assert.ok(!lamp.lifting && !torch.visible)
  assert.equal(group.getObjectById(torch.id), undefined)
  view.rotation.y = 0.9
  lamp.step(view, true, false, 1 / 60)
  const lagged = lantern.lampTo.value.clone()
  lamp.pick(view, true)
  assert.equal(lamp.lifting, false)
  assert.ok(lagged.distanceTo(lantern.lampTo.value) > 0.05)
  const still = lantern.lampAt.value.clone()
  lamp.step(view, true, false, 0.1, true)
  assert.ok(still.equals(lantern.lampAt.value))
  assert.equal(torch.visible, false)
})

function searching() { return { ...newProgress(), entry: 'search' } }

test('出口兩次試門與原位取紙，逐步存讀、碰撞、重試與設施順序', () => {
  const world = park(), { player, corner, at, gates, camera } = world
  const storage = disk(), save = new Save(() => storage, 'test')
  const events = []
  player.saved = p => save.write(p)
  player.entryChanged = action => events.push(action)
  const faceGate = () => player.place({ x: -4, z: 17.6, yaw: south, pitch: 0 })
  const checkStage = (entry, onBoard, title, checkpoint) => {
    const read = new Save(() => storage, 'test').find()
    assert.equal(read.kind, 'ok')
    player.load(read.progress)
    assert.equal(player.progress.entry, entry)
    assert.equal(player.checkpoint.name, checkpoint)
    assert.equal(player.goal.title, title)
    assert.equal(corner.visible, onBoard)
    assert.deepEqual(player.items, onBoard ? ['ticket'] : ['notice', 'ticket'])
    assert.deepEqual(player.progress.pieces, [])
    assert.equal(worldOf(player.progress).houseOpen, false)
    assert.equal(doors(world).exit, false)
    at('climb')
    assert.equal(player.action, entry === 'search' ? '拿碎片' : '')
    if (entry !== 'search') player.interact()
  }
  player.load(newProgress())
  assert.deepEqual(player.items, [])
  player.pocketTicket()
  checkStage('exit', true, '離開樂園。', '售票亭')
  at('board')
  player.interact()
  assert.equal(player.progress.entry, 'exit')
  faceGate()
  player.interact()
  assert.equal(gates.opening, false)
  checkStage('locked', true, '看看公告欄。', '出口')
  faceGate()
  player.interact()
  at('board')
  player.interact()
  player.interact()
  checkStage('scrap', false, '再試一次鐵門。', '出口')
  faceGate()
  player.interact()
  assert.equal(gates.opening, true)
  player.key('KeyW', true)
  for (let i = 0; i < 32; i++) {
    gates.step(0.05)
    player.step(0.05)
    assert.equal(doors(world).exit, false)
    assert.ok(camera.position.z < 19)
  }
  assert.equal(gates.opening, false)
  checkStage('search', false, '尋找散落在園區內的尋人啟事。', '售票亭')
  at('board')
  player.interact()
  assert.deepEqual(events, ['試門', '取下紙角', '再試門'])
})

test('走失告示：回程從哪個方向來都讀得到，去程、背面與已貼回的舊檔都不觸發', () => {
  const { player, camera } = park()
  const facing = (x, z) => {
    player.place({ x, z, yaw: Math.atan2(x - signAt.x, z - signAt.z), pitch: 0 })
    return player.action
  }
  const whole = { ...searching(), hasLamp: true, ticket: true, pieces: [...rides, 'office'], shaken: true }
  // Along the wall from the booth, straight on, and across the plaza from the office.
  const ways = [[-8.6, 16.2], [-6.75, 15.2], [-4.9, 15.9], [-7.8, 15.6], [-5.6, 15.4]]
  player.load(searching())
  for (const way of ways) assert.equal(facing(...way), '', '去程')
  player.load(structuredClone(whole))
  for (const way of ways) assert.equal(facing(...way), '看告示牌', way.join())
  // Looking away, and round at the side of the post.
  player.place({ x: -6.75, z: 15.2, yaw: 0, pitch: 0 })
  assert.equal(player.action, '')
  assert.equal(facing(-5.2, 18), '')
  // Beside the board, so nobody who comes to put the notice up walks past it.
  assert.ok(Math.hypot(signAt.x - boardAt.x, signAt.z - boardAt.z) < 1)
  player.load({ ...structuredClone(whole), posted: true })
  for (const way of ways) assert.equal(facing(...way), '', '已貼回')
  assert.ok(camera)
})

// Where a point comes out in the picture: both from -1 to 1 when it is inside.
function framed({ at, x, y, z, yaw, pitch, fov }, point, aspect) {
  const camera = new PerspectiveCamera(fov, aspect, 0.1, 400)
  camera.position.set(...at ?? [x, y, z])
  camera.rotation.set(pitch, yaw, 0, 'YXZ')
  camera.updateMatrixWorld()
  const seen = camera.position.clone().set(...point).project(camera)
  return seen.z < 1 ? seen : { x: 9, y: 9 }
}
const inside = ({ x, y }, edge = 1) => Math.abs(x) < edge && Math.abs(y) < edge

test('貼回啟事：停在照片與姓名上，聽見門鎖才回頭，正對鐵門時門才開', () => {
  const near = ['near', 'found', 'gone', 'lock', 'back', 'over'].map(name => posting[name])
  assert.deepEqual(near, [...near].sort((a, b) => a - b))
  assert.ok(posting.found - posting.near > 2, '先只看照片')
  assert.ok(gateAfter >= posting.over && gateAfter < posting.over + 1)
  // From all over the place the notice can be put up from, however narrow.
  for (const [x, z] of [[-4, 17.6], [-5.7, 18.1], [-4.4, 16.2], [-5.6, 15.5]]) for (const aspect of [16 / 9, 844 / 390, 4 / 3, 390 / 844, 360 / 800]) for (const calm of [false, true]) {
    const from = { x, y: 1.18, z, yaw: Math.PI / 2, pitch: 0.1, fov: fovFor(70, aspect) }
    for (const time of [posting.near, posting.found, posting.lock]) {
      const pose = poseAt(time, from, calm)
      for (const [px, py] of [[photo.x, photo.y], [photo.x + photo.width, photo.y + photo.height], [96, 440], [352, 440]])
        assert.ok(inside(framed(pose, onBoardAt(px, py).toArray(), aspect)), `${x},${z} ${aspect} ${time}`)
    }
    const after = poseAt(posting.over, from, calm)
    assert.ok(Math.hypot(after.x - x, after.z - z) < 1e-6, '回到原地')
    assert.ok(Math.abs(framed(after, [-4, 1.5, 19], aspect).x) < (aspect < 1 ? 0.6 : 0.35), '看得到門')
  }
})

test('三段空景：入口看得到兩扇開著的門與整張啟事，摩天輪像標題那樣大、在右側', () => {
  assert.equal(views.length, 3)
  const [, gate, wheel] = views, last = gate.from + 5
  const notice = [-1, 1].flatMap(a => [-1, 1].map(b => [boardAt.x, boardAt.y + a * sheetSize.height / 2, boardAt.z + b * sheetSize.width / 2]))
  for (const aspect of [16 / 9, 844 / 390, 4 / 3, 390 / 844, 360 / 800]) for (const t of [gate.from + 0.5, last]) for (const calm of [false, true])
    for (const corner of notice) assert.ok(inside(framed(viewAt(t, aspect, calm), corner, aspect)), `${aspect} ${t}`)
  // The far ends of both leaves, as they stand open.
  const wide = 78 * Math.PI / 180
  for (const side of [-1, 1]) {
    const leaf = [-4 + side * 2.3 - side * 2.29 * Math.cos(wide), 1.4, 19 + 2.29 * Math.sin(wide)]
    for (const aspect of [16 / 9, 390 / 844, 360 / 800])
      assert.ok(inside(framed(viewAt(gate.from + 0.5, aspect), leaf, aspect)), `門 ${side} ${aspect}`)
  }
  // Large enough to see that it is whole.
  const tall = (top, foot) => (top.y - foot.y) / 2
  const at = viewAt(last, 16 / 9)
  assert.ok(tall(framed(at, notice[2], 16 / 9), framed(at, notice[0], 16 / 9)) > 0.2)
  const hub = [wheelAt.x, terrace + 19.2, wheelAt.z], rim = [wheelAt.x, terrace + 19.2 + 13.2, wheelAt.z]
  const view = viewAt(wheel.from + 2, 16 / 9), middle = framed(view, hub, 16 / 9)
  assert.ok(middle.x > 0.25 && middle.x < 0.5 && inside(framed(view, rim, 16 / 9)))
  // Held upright the whole of it is in the middle.
  for (const aspect of [390 / 844, 360 / 800]) for (const t of [wheel.from, 22]) for (const [across, up] of [[0, 13.2], [0, -13.2], [13.2, 0], [-13.2, 0]]) {
    const edge = [wheelAt.x + across * Math.cos(Math.PI / 6), hub[1] + up, wheelAt.z - across * Math.sin(Math.PI / 6)]
    assert.ok(inside(framed(viewAt(t, aspect), edge, aspect)), `摩天輪 ${across},${up} ${aspect} ${t}`)
  }
})

test('視野：橫向照設定，直向看得更高，左右也不會窄成一條縫', () => {
  for (const setting of [55, 70, 90]) {
    assert.equal(fovFor(setting, 16 / 9), setting)
    assert.ok(Math.abs(fovFor(setting, 0.999) - setting) < 0.1, '轉過去沒有跳一下')
  }
  const across = aspect => 2 * Math.atan(Math.tan(fovFor(70, aspect) * Math.PI / 360) * aspect) * 180 / Math.PI
  assert.ok(across(390 / 844) > 50 && across(360 / 800) > 50)
  assert.ok(fovFor(90, 390 / 844) <= 105)
})
