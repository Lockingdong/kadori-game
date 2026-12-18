import * as T from 'three'

export type Wall = { x: number; z: number; width: number; depth: number }

export function createEntrance() {
  const group = new T.Group()
  const walls: Wall[] = []
  const geometry = new T.BoxGeometry()
  const materials = new Map<number, T.Material>()
  function box(x: number, y: number, z: number, w: number, h: number, d: number, color: number) {
    if (!materials.has(color)) materials.set(color, new T.MeshLambertMaterial({ color }))
    const part = new T.Mesh(geometry, materials.get(color))
    part.scale.set(w, h, d)
    part.position.set(x, y, z)
    group.add(part)
    return part
  }

  const red = 0xab4335, ivory = 0xffe1ad, iron = 0x263443
  const sun = new T.DirectionalLight(0xffd7a9, 2.1)
  sun.position.set(4, 5, -2)
  group.add(sun, new T.HemisphereLight(0xffedd7, 0x767b9d, 1.65))
  box(-3, -0.06, 17, 90, 0.1, 90, 0x46404a)
  box(-3, -0.03, 17, 4, 0.06, 14, 0x786a65)
  for (let z = 11; z < 24; z += 2) {
    box(-3, 0.001, z, 4, 0.002, 0.018, 0x51464a)
  }
  for (const x of [-4.84, -1.16]) box(x, 0.003, 17, 0.045, 0.005, 14, 0xd8aa69)

  // Perimeter rails and their continuous collision surfaces.
  for (const side of [-1, 1]) {
    const x = -3 + side * 7, z = 17 + side * 7
    walls.push({ x, z: 17, width: 0.14, depth: 14 }, { x: -3, z, width: 14, depth: 0.14 })
    for (const y of [0.35, 0.85]) {
      box(x, y, 17, 0.08, 0.08, 14, iron)
      box(-3, y, z, 14, 0.08, 0.08, iron)
    }
    for (let i = -7; i <= 7; i += 2) {
      box(x, 0.5, 17 + i, 0.12, 1, 0.12, iron)
      box(-3 + i, 0.5, z, 0.12, 1, 0.12, iron)
    }
  }

  // Ticket booth with a low counter and striped awning.
  walls.push({ x: -5, z: 15.1, width: 2.6, depth: 2.2 })
  box(-5, 1.2, 15, 2.5, 2.4, 2, red)
  box(-5, 1.48, 16, 2.15, 1.15, 0.05, iron)
  box(-5, 0.88, 16.12, 2.6, 0.09, 0.4, ivory)
  for (const x of [-6.15, -5.65, -4.35, -3.85]) box(x, 1.48, 16.05, 0.06, 1.16, 0.08, ivory)
  box(-5, 2.44, 15, 2.84, 0.12, 2.24, iron)
  for (let i = 0; i < 11; i++) {
    const x = -6.3 + i * 0.26, color = i % 2 ? ivory : red
    box(x, 2.31, 16.38, 0.26, 0.08, 0.92, color).rotation.x = 0.34
    box(x, 2.08, 16.8, 0.26, 0.2, 0.06, color)
  }
  const sign = document.createElement('canvas')
  sign.width = 512
  sign.height = 128
  const ctx = sign.getContext('2d')!
  ctx.fillStyle = '#282931'
  ctx.fillRect(0, 0, 512, 128)
  ctx.fillStyle = '#ffdb91'
  ctx.font = 'bold 80px serif'
  ctx.textAlign = 'center'
  ctx.fillText('售 票 亭', 256, 94)
  const map = new T.CanvasTexture(sign)
  map.colorSpace = T.SRGBColorSpace
  box(-5, 2.79, 15.96, 2.24, 0.56, 0.1, iron).material = new T.MeshBasicMaterial({ map })

  function ticket(x: number, y: number, z: number) {
    const paper = box(x, y, z, 0.34, 0.015, 0.17, ivory)
    paper.material = new T.MeshBasicMaterial({ color: 0xffdf92 })
    paper.rotation.y = -0.22
    for (const offset of [-0.39, 0.24]) {
      const stripe = new T.Mesh(geometry, materials.get(red))
      stripe.position.set(offset, 0.52, 0)
      stripe.scale.set(0.07, 0.1, 1)
      paper.add(stripe)
    }
    return paper
  }
  const tickets = [ticket(-3, 0.014, 17.55), ticket(-5, 0.99, 16.2)]
  tickets[1].rotation.x = 0.7
  return { group, walls, tickets }
}
