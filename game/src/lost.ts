import * as T from 'three'
import { join, satchel, slab, tube, type Part } from './leftovers'

// What children left in the park, kept behind the wire of the haunted house and
// on its counter. The shoes stand in one straight row, toes to the wire, and
// the rest is heaped between the dummies. Nothing moves, has a name on it or can
// be picked up. The wire and the counter already stop whoever walks here.
const chrome = 0x77756c, rubber = 0x2b2826, cream = 0x9c9278, wood = 0x8a7048
// Fifteen years of dust on all of it.
const red = 0x74493d, blue = 0x4c5f66, yellow = 0x8a7844, green = 0x56614c, brown = 0x54402f

const ball = (r: number, x: number, y: number, z: number, color: number, sx = 1, sy = 1, sz = 1): Part =>
  ({ shape: new T.SphereGeometry(r, 10, 7).scale(sx, sy, sz).translate(x, y, z), color })
const drum = (top: number, bottom: number, high: number, y: number, color: number): Part =>
  ({ shape: new T.CylinderGeometry(top, bottom, high, 14).translate(0, y + high / 2, 0), color })

// All of these stand on the ground and face +z.
function bottle(color: number, lid: number): Part[] {
  return [
    drum(0.043, 0.041, 0.13, 0, color), drum(0.026, 0.043, 0.025, 0.13, color), drum(0.031, 0.033, 0.04, 0.15, lid),
    drum(0.0445, 0.0445, 0.012, 0.1, lid), drum(0.0445, 0.0445, 0.012, 0.018, lid),
    // The strap has slipped down beside it.
    tube([[-0.044, 0.11, 0], [-0.062, 0.06, 0.015], [-0.07, 0.006, 0.05], [0, 0.005, 0.085], [0.068, 0.006, 0.045], [0.06, 0.06, 0.01], [0.044, 0.11, 0]], 0.0045, rubber),
  ]
}
function shoe(color: number): Part[] {
  const long = (r: number, y: number, tall: number, tint: number): Part =>
    ({ shape: new T.CapsuleGeometry(r, 0.1, 3, 10).rotateX(Math.PI / 2).scale(1, tall, 1).translate(0, y, 0), color: tint })
  return [
    long(0.035, 0.011, 0.32, cream), long(0.031, 0.026, 0.8, color),
    ball(0.03, 0, 0.036, -0.045, color, 1, 1.05, 1.1), ball(0.023, 0, 0.056, -0.042, rubber, 1, 0.6, 1.35),
    { shape: new T.SphereGeometry(0.032, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.8, 0.85).translate(0, 0.013, 0.053), color: cream },
    slab([0.058, 0.007, 0.016], [0, 0.05, 0.006], cream),
  ]
}
function pair(color: number): Part[] {
  return [-0.042, 0.042].flatMap(x => moved(shoe(color), x, 0, 0))
}
function bear(): Part[] {
  const fur = 0x7a6144, pale = 0x9a8562
  return [
    ball(0.075, 0, 0.075, 0, fur, 1, 1.12, 0.9), ball(0.05, 0, 0.075, 0.03, pale, 1, 1.1, 0.9),
    ball(0.062, 0.012, 0.19, 0.016, fur, 1.06, 0.95, 0.95), ball(0.027, 0.016, 0.177, 0.068, pale, 1, 0.8, 0.8),
    ball(0.008, 0.016, 0.187, 0.09, rubber), ball(0.007, -0.008, 0.203, 0.07, rubber), ball(0.007, 0.04, 0.202, 0.068, rubber),
    ...[-0.04, 0.066].map(x => ball(0.023, x, 0.242, 0.006, fur, 1, 1, 0.6)),
    ...[-1, 1].flatMap(x => [ball(0.03, x * 0.078, 0.1, 0.022, fur, 0.85, 1.6, 0.9), ball(0.034, x * 0.05, 0.032, 0.088, fur, 0.9, 0.9, 1.6)]),
  ]
}
function car(color: number): Part[] {
  return [
    slab([0.078, 0.034, 0.17], [0, 0.038, 0], color), slab([0.068, 0.034, 0.085], [0, 0.07, -0.01], color),
    slab([0.07, 0.02, 0.07], [0, 0.07, -0.01], rubber), slab([0.08, 0.01, 0.012], [0, 0.026, 0.086], chrome),
    ...[-0.04, 0.04].flatMap(x => [-0.052, 0.052].map((z): Part =>
      ({ shape: new T.CylinderGeometry(0.02, 0.02, 0.014, 12).rotateZ(Math.PI / 2).translate(x, 0.02, z), color: rubber }))),
  ]
}
// The yellow cap that schoolchildren wear.
function cap(): Part[] {
  return [
    { shape: new T.SphereGeometry(0.088, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.86, 1.08), color: yellow },
    { shape: new T.CylinderGeometry(0.088, 0.088, 0.006, 16, 1, false, -1.05, 2.1).scale(1, 1, 1.75).rotateX(0.09).translate(0, 0.016, 0.012), color: yellow },
    ball(0.007, 0, 0.074, 0, brown, 1, 0.5),
  ]
}
function pinwheel(): Part[] {
  const sail = (i: number): Part => {
    const shape = new T.BufferGeometry().setFromPoints([[0, 0, 0], [0.085, 0.02, 0.004], [0.03, 0.075, 0.03]].map(p => new T.Vector3(...p)))
    shape.setAttribute('uv', new T.Float32BufferAttribute(6, 2))
    shape.computeVertexNormals()
    return { shape: shape.rotateZ(i * Math.PI / 2).translate(0, 0.38, 0.016), color: i % 2 ? red : cream }
  }
  return [tube([[0, 0, 0], [0, 0.39, 0]], 0.0045, wood), ball(0.008, 0, 0.38, 0.018, chrome), ...[0, 1, 2, 3].map(sail)]
}
function bag(color: number): Part[] {
  const [leather, trim] = satchel()
  return [{ shape: leather, color }, { shape: trim }]
}
const block = (color: number): Part[] => [slab([0.045, 0.045, 0.045], [0, 0.0225, 0], color)]

// Leaned over first, then turned, then put down.
function moved(parts: Part[], x: number, y: number, z: number, turn = 0, back = 0, side = 0) {
  for (const { shape } of parts) shape.rotateZ(side).rotateX(back).rotateY(turn).translate(x, y, z)
  return parts
}

const floor = 0.02, counter = 0.905
export function lostThings() {
  const parts = [
    // Six pairs, a hand apart.
    ...[red, cream, blue, brown, cream, red].flatMap((color, i) => moved(pair(color), 57.3 + i * 0.32, floor, 16.86)),
    // Between the third and the one that holds the paper.
    ...moved(bag(brown), 59.47, floor, 16.42, 0.12), ...moved(bag(0x5d3a33), 59.46, floor + 0.345, 16.4, -0.3, -0.05),
    ...moved(bear(), 59.5, floor, 16.66, 0.14), ...moved(bottle(blue, cream), 59.3, floor, 16.74, 0.5), ...moved(bottle(red, cream), 59.67, floor, 16.85, -0.6),
    // The corner past it.
    ...moved(bag(0x39454d), 60.52, floor, 16.36, 0.1), ...moved(bag(brown), 60.79, floor, 16.37, -0.16), ...moved(bag(green), 60.66, floor + 0.34, 16.36, 0.35),
    ...moved(bag(0x5d3a33), 60.75, floor + 0.137, 16.94, 0.08, -Math.PI / 2),
    ...moved(cap(), 60.67, floor + 0.67, 16.37, 0.3, 0.05), ...moved(bottle(yellow, rubber), 60.885, floor, 16.53, 0.3), ...moved(bottle(green, cream), 60.5, floor, 16.6, 1),
    ...moved(car(blue), 60.53, floor, 16.84, 0.5), ...moved(pinwheel(), 60.91, floor, 16.72, -0.2, 0.1, 0.04),
    ...moved(block(red), 60.43, floor, 16.9, 0.3), ...moved(block(wood), 60.36, floor, 16.83, 0.9), ...moved(block(yellow), 60.41, floor + 0.045, 16.87, 0.1),
    // Handed in last, and never put away. Clear of the notice behind it.
    ...[blue, yellow, red].flatMap((color, i) => moved(bottle(color, cream), 59.98 + i * 0.2, counter, 19.55, Math.PI)),
    ...moved(cap(), 60.1, counter, 19.2, Math.PI - 0.3), ...moved(car(red), 60.42, counter, 19.2, Math.PI - 0.9),
  ]
  return join(parts)
}
