import * as T from 'three'
import { lookIn } from './crowd'
import { lantern, litByLamp } from './lantern'

// The way behind the curtain stands open. There is no glass in here.
export class House {
  constructor(group: T.Group) {
    const cloth = litByLamp(new T.MeshLambertMaterial({ color: 0x9c3330 }))
    for (let i = 0; i < 9; i++) {
      const fold = new T.Mesh(new T.BoxGeometry(0.108, 2.62, 0.05), cloth)
      fold.position.set(65 + i * 0.02, 1.33, 16 + (i % 2 ? 0.045 : -0.045))
      fold.name = 'house'
      group.add(fold)
    }
  }

  // `light` once it is dawn outside. Returns whether the view changed.
  step(seconds: number, light: boolean, at: T.Vector3) {
    lookIn(at)
    const before = lantern.gloom.value
    lantern.gloom.value += T.MathUtils.clamp((light ? 0.8 : 0.3) - before, -0.5 * seconds, 0.5 * seconds)
    return before !== lantern.gloom.value
  }
}
