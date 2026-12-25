import * as T from 'three'
import { drift } from './haze'
import { terrace, wheelAt } from './hill'
import { lantern, litByLamp } from './lantern'

// The big wheel, behind the title and on the hill in the park. The power has
// been off for years: it never turns, but the wind still moves the cabins.
// Everything is in metres. The title is composed in larger units.
const hub = 19.2, radius = 13.2, count = 20
const titleScale = 1 / 2.4
// Faded red, yellow and teal.
const coats = [0x9c594b, 0xb19c66, 0x5b8481]
// The glass is gone from two of them, and two doors never closed again.
const broken = [7, 18]
const ajar = new Map([[7, -1.15], [1, -0.4]])
// The hinge, below the middle of the bar. DOOR and D in wheel.py.
const hinge = new T.Vector3(-0.355, 0, 1.105)
const sway = 0.03

type Part = (name: string) => T.Mesh<T.BufferGeometry, T.Material>

export class Wheel {
  readonly group = new T.Group()
  private time = 40
  private since = 0
  private hung: { mesh: T.InstancedMesh; which: number[]; door?: boolean }[] = []

  constructor(parent: T.Object3D) {
    parent.add(this.group)
    this.group.scale.setScalar(titleScale)
    this.group.add(plain())
  }

  // Up on the hill from here on.
  enter() {
    this.group.position.set(wheelAt.x, terrace, wheelAt.z)
    this.group.rotation.y = wheelAt.turn
    this.group.scale.setScalar(1)
  }

  // Far off, it has to stand out against the sky however dark the park gets.
  // Pale paint holds what light there is. By day it is only itself.
  private lift(...materials: T.MeshLambertMaterial[]) {
    return () => {
      const night = this.group.scale.x === 1 ? 1 - lantern.dusk.value : 0
      for (const { color } of materials) color.setScalar(1 + 6.5 * night ** 3)
    }
  }

  // The finished pieces, from wheel.py. `steel` is worn paint.
  dress(part: Part, steel: T.MeshLambertMaterial) {
    const all: T.Object3D[] = [], spot = new T.Object3D(), tint = new T.Color()
    const many = (name: string, places: number, put: (i: number) => void, material: T.Material = steel) => {
      const mesh = new T.InstancedMesh(part(name).geometry, material, places)
      for (let i = 0; i < places; i++) {
        spot.position.set(0, 0, 0)
        spot.rotation.set(0, 0, 0)
        put(i)
        spot.updateMatrix()
        mesh.setMatrixAt(i, spot.matrix)
      }
      all.push(mesh)
      return mesh
    }
    const pane = litByLamp(new T.MeshLambertMaterial({ vertexColors: true }))
    // Chips of paint on bars this thin would break them into dots from afar.
    const sectors = many('sector', count, i => {
      spot.position.y = hub
      spot.rotation.z = i * 2 * Math.PI / count
    }, pane)
    // No two stretches have faded alike.
    for (let i = 0; i < count; i++) sectors.setColorAt(i, tint.setScalar(0.86 + 0.24 * (i * 7 % 11) / 10))
    many('side', 2, i => { spot.rotation.y = i * Math.PI })
    all.push(new T.Mesh(part('deck').geometry, steel))

    const everyone = Array.from({ length: count }, (_, i) => i)
    const hang = (name: string, which: number[], material: T.Material = steel, coloured = false, door = false) => {
      const mesh = many(name, which.length, () => {}, material)
      if (coloured) which.forEach((i, n) => mesh.setColorAt(n, tint.set(coats[i % 3]).multiplyScalar(0.88 + 0.2 * (i * 3 % 7) / 6)))
      // They swing a little out of what was measured.
      mesh.frustumCulled = false
      this.hung.push({ mesh, which, door })
    }
    hang('trim', everyone)
    hang('shell', everyone, steel, true)
    hang('door', everyone, steel, true, true)
    hang('glass', everyone.filter(i => !broken.includes(i)), pane)
    hang('shards', broken, pane)
    const lift = this.lift(steel, pane)
    for (const mesh of all) mesh.onBeforeRender = lift
    this.group.add(...all)
    this.place()
    return all
  }

  private place() {
    const cabin = new T.Matrix4(), door = new T.Matrix4(), turn = new T.Quaternion(), out = new T.Vector3(0, 0, 1), at = new T.Vector3(), one = new T.Vector3(1, 1, 1)
    for (const { mesh, which, door: hinged } of this.hung) {
      which.forEach((i, n) => {
        const angle = i * 2 * Math.PI / count, own = 0.62 + 0.013 * (i * 7 % 20)
        // Each at its own pace, in gusts that cross the wheel from the west.
        const gust = 0.55 + 0.45 * Math.sin(this.time * 0.21 - 0.9 * Math.cos(angle))
        const swing = sway * gust * (Math.sin(this.time * own * 1.9 + i * 2.3) + 0.35 * Math.sin(this.time * own * 3.1 + i))
        cabin.compose(at.set(radius * Math.cos(angle), hub + radius * Math.sin(angle), 0), turn.setFromAxisAngle(out, swing), one)
        if (hinged) cabin.multiply(door.makeRotationY(ajar.get(i) ?? 0).setPosition(hinge))
        mesh.setMatrixAt(n, cabin)
      })
      mesh.instanceMatrix.needsUpdate = true
    }
  }

  // Returns whether anything moved that `camera` could see.
  private ahead = new T.Vector3()
  private way = new T.Vector3()
  step(seconds: number, camera: T.Camera) {
    this.time += seconds
    drift.value += seconds
    this.since += seconds
    if (this.since < 1 / 31 || !this.hung.length) return false
    this.group.getWorldPosition(this.way).sub(camera.position).setY(0).normalize()
    if (camera.getWorldDirection(this.ahead).dot(this.way) < 0.25) return false
    this.since = 0
    this.place()
    return true
  }
}

// Until the model is here: two rims with crossbars, spokes, legs and boxes.
function plain() {
  const group = new T.Group()
  group.name = 'wheel'
  const steel = litByLamp(new T.MeshBasicMaterial({ color: 0x3a4650 })), pale = litByLamp(new T.MeshBasicMaterial({ color: 0x77838e }))
  const cube = new T.BoxGeometry()
  function box(x: number, y: number, z: number, w: number, h: number, d: number, material = steel) {
    const mesh = new T.Mesh(cube, material)
    mesh.position.set(x, y, z)
    mesh.scale.set(w, h, d)
    group.add(mesh)
    return mesh
  }
  for (const z of [-1.32, 1.32]) {
    for (const r of [1.45, 12.2, radius]) {
      const rim = new T.Mesh(new T.TorusGeometry(r, 0.12, 6, 96), steel)
      rim.position.set(0, hub, z)
      group.add(rim)
    }
    for (const side of [-1, 1]) box(side * 3.84, 9.6, z, 0.53, 20.8, 0.53).rotation.z = side * Math.atan(0.4)
  }
  for (let i = 0; i < count; i++) {
    const angle = i * 2 * Math.PI / count, x = radius * Math.cos(angle), y = radius * Math.sin(angle)
    box(x / 2, hub + y / 2, 0, radius, 0.1, 0.12).rotation.z = angle
    box(x, hub + y, 0, 0.24, 1.08, 3)
    box(x, hub + y - 0.55, 0, 2, 0.24, 2.2)
    box(x, hub + y - 1.22, 0, 1.63, 1.2, 2, pale)
    box(x, hub + y - 2, 0, 1.8, 0.8, 2.2)
  }
  return group
}
