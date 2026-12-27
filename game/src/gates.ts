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
  // The way in, never a way out.
  gate(-14.15, 19, 3.9, 1.1)(true)
  // From the staff passage, then from the office to the entrance.
  const officeBars = gate(26, 17, 3, 2.5)
  const sideBars = gate(20, 23.5, 2, 2.5, true)
  // Both doors of the office, until the mirror has been looked into.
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

  let time = swingTime
  return {
    office(locked: boolean) { officeBars(locked || held) },
    side(locked: boolean) { sideBars(locked || held) },
    // Shut whatever progress says, from the next time it is followed.
    hold() { held = true },
    get held() { return held },
    release,
    get opening() { return time < swingTime },
    // `after` some seconds.
    open(after = 0) {
      time = -after
      swing(0)
    },
    // Follows progress, except while it is swinging there by itself.
    exit(open: boolean) { if (time >= swingTime) swing(Number(open)) },
    step(seconds: number) {
      if (time >= swingTime) return
      time = Math.min(swingTime, time + seconds)
      swing(T.MathUtils.smoothstep(time / swingTime, 0, 1))
    },
    finish() {
      time = swingTime
      if (held) release()
    },
  }
}
export type Gates = ReturnType<typeof createGates>
