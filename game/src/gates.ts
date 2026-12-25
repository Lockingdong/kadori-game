import * as T from 'three'
import { iron, red, type Wall } from './greybox'
import { litByLamp } from './lantern'

// Seconds for both leaves of the exit to swing out to the street.
export const swingTime = 1.5
const wide = T.MathUtils.degToRad(78)

export function createGates(group: T.Group, walls: Wall[]) {
  const cube = new T.BoxGeometry()
  const metal = litByLamp(new T.MeshLambertMaterial({ color: iron }))
  const stripe = litByLamp(new T.MeshLambertMaterial({ color: red }))
  function block(wall: Wall, on: boolean) {
    const index = walls.indexOf(wall)
    if (on && index < 0) walls.push(wall)
    if (!on && index >= 0) walls.splice(index, 1)
  }
  function gate(x: number, z: number, span: number, height: number, sideways = false) {
    const bars = new T.Group()
    bars.position.set(x, 0, z)
    if (sideways) bars.rotation.y = Math.PI / 2
    group.add(bars)
    const wall = { x, z, width: sideways ? 0.16 : span, depth: sideways ? span : 0.16 }
    function bar(dx: number, y: number, w: number, h: number, material = metal) {
      const part = new T.Mesh(cube, material)
      part.scale.set(w, h, 0.14)
      part.position.set(dx, y, 0)
      bars.add(part)
    }
    for (let dx = 0.1; dx < span; dx += 0.23) bar(dx - span / 2, height / 2, 0.06, height)
    bar(0, height - 0.1, span, 0.1)
    bar(0, height > 2 ? 0.3 : 0.85, span, 0.18, stripe)
    return (locked: boolean) => {
      bars.visible = locked
      block(wall, locked)
    }
  }
  // The way in, never a way out.
  gate(-14.15, 19, 3.9, 1.1)(true)
  // From the staff passage, then from the office to the entrance.
  const office = gate(26, 17, 3, 2.5)
  const sideBars = gate(20, 23.5, 2, 2.5, true)
  // Seconds until the side door may open by itself.
  let wait = 0

  const leaves = [-1, 1].map(side => {
    const leaf = new T.Group()
    leaf.position.set(-4 + side * 2.3, 0, 19)
    group.add(leaf)
    const part = (dx: number, y: number, w: number, h: number, material = metal) => {
      const mesh = new T.Mesh(cube, material)
      mesh.scale.set(w, h, 0.14)
      mesh.position.set(-side * dx, y, 0)
      leaf.add(mesh)
    }
    for (let dx = 0.1; dx < 2.3; dx += 0.23) part(dx, 1.45, 0.06, 2.9)
    part(1.15, 2.8, 2.28, 0.1)
    // Low enough to see the wall outside over it.
    part(1.15, 0.3, 2.28, 0.18, stripe)
    return { leaf, side }
  })
  const barrier = { x: -4, z: 19, width: 4.6, depth: 0.16 }
  function swing(open: number) {
    for (const { leaf, side } of leaves) leaf.rotation.y = side * wide * open
    block(barrier, open < 1)
  }

  let time = swingTime
  return {
    office,
    side(locked: boolean) { sideBars(locked || wait > 0) },
    // Stays shut a little longer, whatever progress says.
    holdSide(seconds: number) { wait = seconds },
    get opening() { return time < swingTime || wait > 0 },
    // `after` some seconds.
    open(after = 0) {
      time = -after
      swing(0)
    },
    // Follows progress, except while it is swinging there by itself.
    exit(open: boolean) { if (time >= swingTime) swing(Number(open)) },
    step(seconds: number) {
      if (wait > 0 && (wait -= seconds) <= 0) sideBars(false)
      if (time >= swingTime) return
      time = Math.min(swingTime, time + seconds)
      swing(T.MathUtils.smoothstep(time / swingTime, 0, 1))
    },
    finish() {
      time = swingTime
      if (wait > 0) sideBars(false)
      wait = 0
    },
  }
}
export type Gates = ReturnType<typeof createGates>
