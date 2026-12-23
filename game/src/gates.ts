import * as T from 'three'
import { deck } from './coaster'
import { createTicket, iron, red, type Wall } from './greybox'

// One deposit, in seconds: the ticket slides in, the flap shuts, then after a
// beat both leaves swing out to the street.
export const deposit = { flap: 0.6, shut: 0.72, gate: 1.3, end: 2.8 }
const refusal = 0.9
const wide = T.MathUtils.degToRad(78)

export function createGates(group: T.Group, walls: Wall[]) {
  const cube = new T.BoxGeometry()
  const metal = new T.MeshLambertMaterial({ color: iron })
  const stripe = new T.MeshLambertMaterial({ color: red })
  function gate(x: number, z: number, span: number, height: number, sideways = false, floor = 0) {
    const bars = new T.Group()
    bars.position.set(x, floor, z)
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
    // Low enough on the tall gates to see the wall outside over it.
    bar(0, height > 2 ? 0.3 : 0.85, span, 0.18, stripe)
    return (locked: boolean) => {
      bars.visible = locked
      const index = walls.indexOf(wall)
      if (locked && index < 0) walls.push(wall)
      if (!locked && index >= 0) walls.splice(index, 1)
    }
  }
  gate(-14.15, 19, 3.9, 1.1)(true)
  // From the platform down the red-railed stairs.
  const side = gate(28.5, -62, 5, 2.2, false, deck)
  const house = gate(52, 27, 4, 2.9)
  // Stands in for the sealed passage behind the curtain until E02.
  const staff = gate(66, 16, 2.2, 2.5)
  const office = gate(20, 23.5, 2, 2.5, true)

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
  // Leaves stand clear of the low wall outside, and are never walked past.
  function swing(open: number) {
    for (const { leaf, side } of leaves) leaf.rotation.y = side * wide * open
    const index = walls.indexOf(barrier)
    if (open < 1 && index < 0) walls.push(barrier)
    if (open >= 1 && index >= 0) walls.splice(index, 1)
  }

  const flap = new T.Mesh(cube, stripe)
  flap.scale.set(0.55, 0.17, 0.04)
  flap.position.set(-6, 0.93, 15.78)
  group.add(flap)
  const ticket = createTicket()
  ticket.position.set(-6, 0.93, 0)
  ticket.visible = false
  group.add(ticket)

  let time = Infinity
  let refusing = Infinity
  const ease = T.MathUtils.smoothstep
  function pose() {
    ticket.visible = time < deposit.flap || refusing < refusal
    ticket.position.z = time < deposit.flap ? 15.5 + 0.55 * ease(time, 0, deposit.flap)
      // Two taps against a flap that does not give.
      : 15.6 + 0.07 * Math.abs(Math.sin(refusing / refusal * Math.PI * 2))
    if (time > deposit.end) return
    const shut = ease(time, deposit.flap, deposit.shut)
    flap.visible = shut > 0
    flap.position.y = 1.08 - 0.15 * shut
    swing(ease(time, deposit.gate, deposit.end))
  }
  // Once open, the gate follows progress again.
  function settle() { if (time >= deposit.end) time = Infinity }
  return {
    side, house, staff, office,
    get opening() { return time < deposit.end },
    get moving() { return time < deposit.end || refusing < refusal },
    receive() {
      time = 0
      refusing = Infinity
      pose()
    },
    refuse() {
      refusing = 0
      pose()
    },
    // A running deposit arrives at the same state by itself.
    exit(open: boolean, flapOpen: boolean) {
      if (time < deposit.end) return
      swing(Number(open))
      flap.visible = !flapOpen
      flap.position.y = 0.93
    },
    step(seconds: number) {
      if (time < deposit.end) time = Math.min(deposit.end, time + seconds)
      refusing += seconds
      pose()
      settle()
    },
    finish() {
      if (time < deposit.end) time = deposit.end
      refusing = Infinity
      pose()
      settle()
    },
  }
}
