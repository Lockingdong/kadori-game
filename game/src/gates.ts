import * as T from 'three'
import { iron, red, type Wall } from './greybox'

export function createGates(group: T.Group, walls: Wall[]) {
  const cube = new T.BoxGeometry()
  const metal = new T.MeshLambertMaterial({ color: iron })
  const stripe = new T.MeshLambertMaterial({ color: red })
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
  const exit = gate(-4, 19, 4.6, 2.9)
  const house = gate(52, 27, 4, 2.9)
  // Stands in for the sealed passage behind the curtain until E02.
  const staff = gate(66, 16, 2.2, 2.5)
  const office = gate(20, 23.5, 2, 2.5, true)
  const flap = new T.Mesh(cube, stripe)
  flap.scale.set(0.55, 0.17, 0.04)
  flap.position.set(-6, 0.93, 15.78)
  group.add(flap)
  return { exit, house, staff, office, flap }
}
