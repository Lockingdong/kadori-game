import * as T from 'three'
import { chance } from './aged'
import { litByLamp } from './lantern'

// An old rubber ball, left on a tin on the seat of the cup that rolls. A child is
// lower than the rim and cannot see what holds it up. From where the path comes in
// it is the dark head of somebody in there. Closer to, it sinks behind the rim.
// Rolling the cup brings it round to the front with its star showing. As soon as
// the cup stops it tips over the rim, bounces across the deck and comes to lie
// beside the piece. It never moves again.

// Everything is measured in the cup, straight out from its middle.
const tin = { out: 0.72, seat: 1.15, height: 0.5, radius: 0.1 }
const radius = 0.145, rim = 1.04, deck = 0.54
const start = tin.seat + tin.height + Math.sqrt(radius ** 2 - tin.radius ** 2)
const over = 1.63 + radius, low = deck + radius
// Which way that is in the cup. It points at the player once the cup has stopped.
const heading = -2.13

// It is already rolling when the cup stops short, and drops off the rim. Each bounce is lower and slower.
const tip = 0.3, gravity = 9.8
const leaving = 1.2, pushed = 2 * (rim - tin.out) / tip - leaving
const drop = Math.sqrt(2 * (over - low) / gravity)
const bounces = [{ up: 1.6, along: 1.1 }, { up: 0.7, along: 0.9 }]
const last = 0.8, roll = 0.3

// When it hits the boards, and how hard.
export const landings = (() => {
  let at = tip + drop
  const all = [{ at, hard: 1 }]
  for (const { up } of bounces) all.push({ at: at += 2 * up / gravity, hard: up / 2.3 * 0.5 })
  return all
})()
export const settled = landings[landings.length - 1].at + roll

// Where it touches the boards it keeps the light off them.
function shade() {
  const face = document.createElement('canvas'), size = face.width = face.height = 64, ctx = face.getContext('2d')!
  const dark = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  dark.addColorStop(0, 'rgba(0,0,0,.85)')
  dark.addColorStop(0.35, 'rgba(0,0,0,.6)')
  dark.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = dark
  ctx.fillRect(0, 0, size, size)
  return new T.MeshBasicMaterial({ map: new T.CanvasTexture(face), transparent: true, depthWrite: false })
}

// How far out and how high it is after so many seconds.
export function fall(time: number) {
  let t = Math.max(0, time)
  if (t < tip) return { out: tin.out + pushed * t + (leaving - pushed) * t * t / tip / 2, up: start + (over - start) * t / tip }
  if ((t -= tip) < drop) return { out: rim + leaving * t, up: over - gravity * t * t / 2 }
  t -= drop
  let out = rim + leaving * drop
  for (const { up, along } of bounces) {
    const long = 2 * up / gravity
    if (t < long) return { out: out + along * t, up: low + up * t - gravity * t * t / 2 }
    t -= long
    out += along * long
  }
  const left = 1 - Math.min(1, t / roll)
  return { out: out + last * roll / 2 * (1 - left * left), up: low }
}
const end = fall(settled).out
// Nearly two turns, so that the star ends up on top, leaning towards the player.
const turns = 4 * Math.PI - 0.75

// Six panels round the ball, all of them dark, or it would never pass for hair.
// The star is in the middle of the picture's first half, the side it falls towards.
function skin() {
  const face = document.createElement('canvas'), W = face.width = 768, H = face.height = 384
  const ctx = face.getContext('2d')!, random = chance(311)
  const panels = ['#211d1d', '#3a1d1a', '#211d1d', '#3a1d1a', '#211d1d', '#3a1d1a'], wide = W / 6
  panels.forEach((color, i) => {
    ctx.fillStyle = color
    ctx.fillRect(i * wide, 0, wide + 1, H)
  })
  // Moulded seams, black with dirt.
  ctx.fillStyle = 'rgba(20,18,18,.6)'
  for (let i = 0; i < 6; i++) ctx.fillRect(i * wide - 2, 0, 4, H)
  ctx.fillRect(W - 2, 0, 2, H)
  // A star, half rubbed off.
  ctx.fillStyle = 'rgba(196,180,138,.75)'
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const far = i % 2 ? 17 : 42, turn = i * Math.PI / 5
    ctx.lineTo(1.5 * wide + far * Math.sin(turn), H * 0.4 - far * Math.cos(turn))
  }
  ctx.fill()
  for (let i = 0; i < 150; i++) {
    const x = W * random(), y = H * random(), r = 10 + 46 * random()
    const spot = ctx.createRadialGradient(x, y, 0, x, y, r), tone = random() < 0.7 ? '24,20,17' : '104,92,78'
    spot.addColorStop(0, `rgba(${tone},.28)`)
    spot.addColorStop(1, `rgba(${tone},0)`)
    ctx.fillStyle = spot
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  // Rubber cracks when it dries.
  ctx.strokeStyle = 'rgba(14,12,11,.65)'
  for (let i = 0; i < 170; i++) {
    let x = W * random(), y = H * random()
    ctx.beginPath()
    ctx.moveTo(x, y)
    for (let k = 0; k < 4; k++) ctx.lineTo(x += 12 * random() - 6, y += 12 * random() - 6)
    ctx.stroke()
  }
  return face
}

export class Ball {
  readonly group = new T.Group()
  private ball: T.Mesh
  private shadow = new T.Mesh(new T.PlaneGeometry(0.4, 0.4).rotateX(-Math.PI / 2), shade())
  private time = -Infinity

  constructor() {
    const { out, seat, height } = tin
    this.group.name = 'ball'
    this.group.rotation.y = heading
    const metal = litByLamp(new T.MeshLambertMaterial({ color: 0x3f474a, side: T.DoubleSide }))
    this.group.add(
      new T.Mesh(new T.CylinderGeometry(tin.radius, tin.radius, height, 20, 1, true).translate(0, seat + height / 2, out), metal),
      new T.Mesh(new T.TorusGeometry(tin.radius, 0.005, 6, 20).rotateX(Math.PI / 2).translate(0, seat + height, out), metal))
    const map = new T.CanvasTexture(skin())
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 8
    this.ball = new T.Mesh(new T.SphereGeometry(radius, 32, 20), litByLamp(new T.MeshLambertMaterial({ map })))
    this.group.add(this.ball, this.shadow)
    this.set(false)
  }

  get place() { return this.ball.getWorldPosition(new T.Vector3()) }

  // Straight to where it was before it fell, or after.
  set(fallen: boolean) {
    this.time = fallen ? settled : -Infinity
    this.show()
  }

  drop() { this.time = 0 }
  get falling() { return this.time >= 0 && this.time < settled }

  // How hard it has just landed, if it has, and whether it moved.
  step(seconds: number) {
    if (!this.falling) return { moved: false, hard: 0 }
    const before = this.time
    this.time = Math.min(settled, before + seconds)
    this.show()
    return { moved: true, hard: landings.find(({ at }) => before < at && this.time >= at)?.hard ?? 0 }
  }

  private show() {
    const { out, up } = fall(this.time)
    this.ball.position.set(0, up, out)
    const near = Math.max(0, 1 - (up - low) / 0.5)
    this.shadow.visible = near > 0 && out > rim
    this.shadow.position.set(0, deck + 0.006, out)
    this.shadow.material.opacity = near
    this.ball.rotation.x = turns * (out - tin.out) / (end - tin.out)
  }
}
