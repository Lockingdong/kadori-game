import * as T from 'three'
import { createGreybox, gold, iron, ivory, red, stone, teal, type Greybox } from './greybox'
import { buildRoute } from './route'
import { buildHillside } from './park'

function ticketPlaza({ box, solid, walls, label }: Greybox) {
  // The tall west wing and three covered bays share the front of the park.
  solid(-25, 15, 10, 8, 15, red)
  solid(-35, 14, 10, 7, 6, red)
  box(-24.5, 9.5, 19, 7, 8.8, 0.15, ivory)
  box(-35, 3.7, 17.5, 8, 2, 0.12, iron)
  box(-10, -0.07, 21, 29, 0.1, 18, stone)
  box(-15, -0.01, 17, 4, 0.04, 14, 0x8a7970)
  for (let z = 11; z < 24; z += 2) box(-15, 0.012, z, 4, 0.004, 0.025, iron)
  for (const x of [-16.84, -13.16]) box(x, 0.014, 17, 0.055, 0.008, 14, gold)

  // Low window on the left of the queue.
  solid(-17.8, 19, 3.6, 2, 2.65, red)
  box(-17.8, 1.48, 18, 3.25, 1.15, 0.05, iron)
  solid(-17.8, 17.88, 3.45, 0.4, 0.88, red)
  box(-17.8, 0.88, 17.88, 3.45, 0.09, 0.4, ivory)
  for (const x of [-19.4, -18.8, -16.8, -16.2]) box(x, 1.48, 17.95, 0.06, 1.16, 0.08, ivory)
  box(-17.8, 2.44, 17.62, 3.65, 0.11, 1, iron).rotation.x = -0.34
  label('售 票 亭', -17.8, 2.98, 17.9, Math.PI)
  for (const x of [-20, -12.25, -6.75, -1.25]) solid(x, 19, 0.64, 3, 3.5, red)
  const stripes = [red, gold, teal, ivory]
  for (let bay = 0; bay < 3; bay++) {
    const cx = -15 + bay * 5.5
    for (let i = -5; i <= 5; i++) {
      const y = 4.25 - i * i * 0.035
      box(cx + 0.5 * i, y, 19, 0.62, 0.2, 4.6, stripes[(i + 5 + bay) % 4]).rotation.z = -i * 0.125
      box(cx + 0.5 * i, y - 0.21, 21.26, 0.52, 0.46, 0.1, stripes[(i + 5 + bay) % 4])
    }
  }
  for (const x of [-14.5, -10]) box(x, 4.5, 21, 0.1, 1, 0.1, iron)
  label('卡哆里遊樂園', -12.25, 5.1, 21, 0, 6)
  // The street ends at the canopy. The centre bay is a closed shutter.
  solid(-9.5, 19, 5.5, 0.35, 3.4, teal)
  for (let y = 0.2; y < 3.4; y += 0.3) box(-9.5, y, 19.2, 5.1, 0.05, 0.06, iron)
  label('入口 ↑', -14.2, 2.8, 21.2)
  label('禁止逆行', -14.2, 2.65, 17.2, Math.PI)
  label('出 口', -4, 3.1, 16.65, Math.PI, 3)
  label('出 口', -4, 3.1, 21.16)
  label('出 口', -0.91, 2.1, 19, Math.PI / 2, 2.2)
  for (const x of [-6.3, -1.7]) solid(x, 18.8, 0.24, 3.5, 1.05, teal)
  solid(-6, 16.2, 0.72, 0.72, 1.08, teal)
  label('回收票箱', -6, 0.65, 15.82, Math.PI, 0.7)
  box(-6, 0.93, 15.82, 0.48, 0.07, 0.03, iron)
  solid(-1.25, 26.5, 0.2, 15, 0.65, stone)
  for (let z = 20; z <= 34; z++) box(-1.25, 1, z, 0.08, 1, 0.08, iron)
  box(-1.25, 1.46, 27, 0.09, 0.09, 14, iron)
  box(-16.5, -0.042, 30, 30, 0.08, 8, 0x555458)
  for (let x = -30; x < -2; x += 4) box(x, 0.002, 30, 2.4, 0.008, 0.11, ivory)
  // Park-side bench faces northwest between the arch and wheel.
  walls.push({ x: 3, z: 23.5, width: 2.6, depth: 2.2 })
  for (const side of [-1, 1]) box(3 + side * 0.9, 0.21, 23.5 - side * 0.7, 0.12, 0.42, 0.62, iron).rotation.y = 0.66
  box(3, 0.4, 23.5, 3, 0.12, 0.68, gold).rotation.y = 0.66
  for (const y of [0.62, 0.86]) box(3.2, y, 23.75, 3, 0.2, 0.1, gold).rotation.y = 0.66

  solid(-11.3, 5.6, 3.4, 3.2, 2.65, teal)
  box(-13.02, 1.34, 5.6, 0.06, 2.4, 2.7, iron)
  for (const z of [4.7, 6.5]) box(-13.08, 1.34, z, 0.1, 2.2, 0.85, red)
  label('即拍即取', -13.12, 2.7, 5.6, -Math.PI / 2)
}

export function createEntrance() {
  const layout = createGreybox()
  const { group, box } = layout
  const sun = new T.DirectionalLight(0xffd7a9, 2.1)
  sun.position.set(4, 5, -2)
  group.add(sun, new T.HemisphereLight(0xffedd7, 0x767b9d, 1.65))
  box(40, -0.13, -34, 180, 0.1, 140, 0x465744)
  ticketPlaza(layout)
  buildRoute(layout)
  buildHillside(layout)

  const geometry = new T.BoxGeometry()
  const paperMaterial = new T.MeshBasicMaterial({ color: 0xffdf92 })
  const stripeMaterial = new T.MeshLambertMaterial({ color: red })
  function ticket(x: number, y: number, z: number) {
    const paper = new T.Mesh(geometry, paperMaterial)
    paper.position.set(x, y, z)
    paper.scale.set(0.34, 0.015, 0.17)
    paper.rotation.y = -0.22
    for (const offset of [-0.39, 0.24]) {
      const stripe = new T.Mesh(geometry, stripeMaterial)
      stripe.position.set(offset, 0.52, 0)
      stripe.scale.set(0.07, 0.1, 1)
      paper.add(stripe)
    }
    group.add(paper)
    return paper
  }
  const tickets = [ticket(-15, 0.03, 14.32), ticket(-17.8, 0.99, 17.8)]
  tickets[1].rotation.x = -0.7
  return { ...layout.finish(), tickets }
}
