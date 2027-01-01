import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { iron, red, type Wall } from './greybox'
import { litByLamp } from './lantern'

// Seconds for both leaves of the exit to swing out to the street.
export const swingTime = 1.5
const wide = T.MathUtils.degToRad(78)

export function createGates(group: T.Group, walls: Wall[]) {
  const cube = new T.BoxGeometry(), round = new T.CylinderGeometry(0.5, 0.5, 1, 10)
  const tip = new T.ConeGeometry(0.5, 1, 8)
  const metal = litByLamp(new T.MeshLambertMaterial({ color: iron }), true)
  const stripe = litByLamp(new T.MeshLambertMaterial({ color: red }), true)
  function block(wall: Wall, on: boolean) {
    const index = walls.indexOf(wall)
    if (on && index < 0) walls.push(wall)
    if (!on && index >= 0) walls.splice(index, 1)
  }
  // Round bars under a row of points, between two rails and a painted plate.
  function railing(to: T.Group, from: number, span: number, height: number, plate: number) {
    const parts: T.BufferGeometry[] = []
    const add = (shape: T.BufferGeometry, x: number, y: number, w: number, h: number, d: number) => {
      parts.push(shape.clone().scale(w, h, d).translate(x, y, 0))
    }
    const count = Math.round(span / 0.21), step = (span - 0.09) / count
    for (let i = 0; i <= count; i++) {
      const end = i % count === 0, wide = end ? 0.09 : 0.036
      add(end ? cube : round, from + 0.045 + i * step, height / 2 - (end ? 0 : 0.05), wide, height - (end ? 0 : 0.1), wide)
      if (!end) add(tip, from + 0.045 + i * step, height - 0.05, 0.062, 0.12, 0.062)
    }
    for (const y of [0.1, height - 0.2]) add(cube, from + span / 2, y, span, 0.05, 0.05)
    const painted = new T.Mesh(cube, stripe)
    painted.scale.set(span, 0.18, 0.06)
    painted.position.set(from + span / 2, plate, 0)
    to.add(new T.Mesh(mergeGeometries(parts), metal), painted)
  }
  function gate(x: number, z: number, span: number, height: number, sideways = false) {
    const bars = new T.Group()
    bars.position.set(x, 0, z)
    if (sideways) bars.rotation.y = Math.PI / 2
    group.add(bars)
    const wall = { x, z, width: sideways ? 0.16 : span, depth: sideways ? span : 0.16 }
    railing(bars, -span / 2, span, height, height > 2 ? 0.3 : 0.85)
    return (locked: boolean) => {
      bars.visible = locked
      block(wall, locked)
    }
  }
  // The shutter rolls into its housing. Compress its slats under the lintel.
  const entrance = { x: 52, z: 27, width: 4.1, depth: 0.14 }
  const threshold = { ...entrance, z: 26.05 }
  const shutter = new T.Group()
  shutter.position.set(52, 0, 27)
  const slats: T.BufferGeometry[] = []
  for (let i = 0; i < 22; i++) {
    slats.push(cube.clone().scale(4, 0.133, 0.075).rotateX(-0.15).translate(0, 0.064 + i * 0.13, 0))
  }
  shutter.add(new T.Mesh(mergeGeometries(slats), litByLamp(new T.MeshLambertMaterial({ color: 0x938a7d }), true)))
  const rim = new T.Mesh(cube, stripe)
  rim.scale.set(4, 0.08, 0.13)
  shutter.add(rim)
  group.add(shutter)
  let waiting = false
  let lift = 0, target = 0
  function position(value: number) {
    lift = value
    const up = T.MathUtils.smoothstep(lift, 0, 1)
    shutter.position.y = 0.15 + 2.7 * up
    shutter.scale.y = 1 - 0.96 * up
    block(entrance, lift < 1 || !target)
  }
  function house(open: boolean, carried: boolean, animate = false) {
    target = Number(open)
    waiting = open && !carried
    block(threshold, !carried)
    position(animate ? lift : target)
  }
  house(false, false)
  // The way in, never a way out.
  gate(-14.15, 19, 3.9, 1.1)(true)
  // From the staff passage, then from the office to the entrance.
  const officeBars = gate(26, 17, 3, 2.5)
  const sideBars = gate(20, 23.5, 2, 2.5, true)
  // Both doors of the office, until what follows the last piece is over.
  let held = false

  const leaves = [-1, 1].map(side => {
    const leaf = new T.Group()
    leaf.position.set(-4 + side * 2.3, 0, 19)
    group.add(leaf)
    // The plate is low enough to see the wall outside over it.
    railing(leaf, side > 0 ? -2.29 : 0, 2.29, 2.9, 0.3)
    return { leaf, side }
  })
  const barrier = { x: -4, z: 19, width: 4.6, depth: 0.16 }
  function swing(open: number) {
    for (const { leaf, side } of leaves) leaf.rotation.y = side * wide * open
    block(barrier, open < 1)
  }

  function release() {
    held = false
    officeBars(false)
    sideBars(false)
  }

  let tugLeft = 0
  let time = swingTime
  return {
    house,
    get lampReady() { return waiting && lift === 1 },
    office(locked: boolean) { officeBars(locked || held) },
    side(locked: boolean) { sideBars(locked || held) },
    // Shut whatever progress says, from the next time it is followed.
    hold() { held = true },
    get held() { return held },
    release,
    tug() { tugLeft = 0.72 },
    get opening() { return tugLeft > 0 || time < swingTime || lift !== target },
    // `after` some seconds.
    open(after = 0) {
      time = -after
      swing(0)
    },
    // Follows progress, except while it is swinging there by itself.
    exit(open: boolean) { if (time >= swingTime) swing(Number(open)) },
    step(seconds: number) {
      if (tugLeft > 0) {
        tugLeft = Math.max(0, tugLeft - seconds)
        // A few centimetres of play in the latch. The collider stays in place.
        swing(0.026 * Math.sin(Math.PI * (tugLeft / 0.72) ** 3))
      }
      if (lift !== target) position(T.MathUtils.clamp(target, lift - seconds / 5, lift + seconds / 5))
      if (time >= swingTime) return
      time = Math.min(swingTime, time + seconds)
      swing(T.MathUtils.smoothstep(time / swingTime, 0, 1))
    },
    finish() {
      tugLeft = 0
      position(target)
      time = swingTime
      if (held) release()
    },
  }
}
export type Gates = ReturnType<typeof createGates>
