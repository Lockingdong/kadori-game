import * as T from 'three'

export type Wall = { x: number; z: number } & (
  { width: number; depth: number } | { radius: number }
)
type Point = [number, number]

export const iron = 0x293944, red = 0xa34436, ivory = 0xf3daac, gold = 0xe3aa59
export const teal = 0x497778, stone = 0x82756e, paving = 0xa58e78

// All dimensions are metres. Keep static pieces batched by shape, including
// the plantings and railings. Tickets and readable signs stay separate.
export function createGreybox() {
  const group = new T.Group()
  const walls: Wall[] = []
  const cube = new T.BoxGeometry()
  const drum = new T.CylinderGeometry(1, 1, 1, 32)
  const crown = new T.DodecahedronGeometry(1)
  const batches = new Map<T.BufferGeometry, { part: T.Object3D; color: number }[]>()
  function piece(shape: T.BufferGeometry, x: number, y: number, z: number,
    w: number, h: number, d: number, color: number) {
    const part = new T.Object3D()
    part.position.set(x, y, z)
    part.scale.set(w, h, d)
    if (!batches.has(shape)) batches.set(shape, [])
    batches.get(shape)!.push({ part, color })
    return part
  }
  function finish() {
    const material = new T.MeshLambertMaterial()
    for (const [shape, parts] of batches) {
      const mesh = new T.InstancedMesh(shape, material, parts.length)
      parts.forEach(({ part, color }, i) => {
        part.updateMatrix()
        mesh.setMatrixAt(i, part.matrix)
        mesh.setColorAt(i, new T.Color(color))
      })
      group.add(mesh)
    }
    batches.clear()
    return { group, walls }
  }
  function box(x: number, y: number, z: number, w: number, h: number, d: number, color: number) {
    return piece(cube, x, y, z, w, h, d, color)
  }
  function cylinder(x: number, y: number, z: number, r: number, h: number, color: number) {
    return piece(drum, x, y, z, r, h, r, color)
  }
  function solid(x: number, z: number, width: number, depth: number, h: number, color: number) {
    walls.push({ x, z, width, depth })
    box(x, h / 2 - 0.04, z, width, h + 0.08, depth, color)
  }
  function foliage(x: number, y: number, z: number, r: number, h: number, color: number) {
    piece(crown, x, y, z, r, h, r, color)
  }
  // A planar ribbon keeps path junctions level and bends the same width.
  const pathMaterial = new T.MeshLambertMaterial({ color: paving })
  function path(width: number, ...points: Point[]) {
    const curve = new T.CatmullRomCurve3(points.map(([x, z]) => new T.Vector3(x, 0, z)))
    const vertices = [], indices = []
    const count = points.length * 8
    for (let i = 0; i <= count; i++) {
      const { x, z } = curve.getPoint(i / count)
      const tangent = curve.getTangent(i / count)
      for (const side of [-width / 2, width / 2]) {
        vertices.push(x + side * tangent.z, 0, z - side * tangent.x)
      }
      const a = i * 2
      if (i) indices.push(a - 2, a, a - 1, a, a + 1, a - 1)
    }
    const road = new T.BufferGeometry()
    road.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    road.setIndex(indices)
    road.computeVertexNormals()
    group.add(new T.Mesh(road, pathMaterial))
  }
  function label(text: string, x: number, y: number, z: number, angle = 0, width = 2.6) {
    const sign = document.createElement('canvas')
    sign.width = 512
    sign.height = 128
    const ctx = sign.getContext('2d')!
    ctx.fillStyle = '#252b31'
    ctx.fillRect(0, 0, 512, 128)
    ctx.strokeStyle = ctx.fillStyle = '#ffdf9c'
    ctx.lineWidth = 4
    ctx.strokeRect(7, 7, 498, 114)
    ctx.font = 'bold 78px serif'
    ctx.textAlign = 'center'
    ctx.fillText(text, 256, 93, 466)
    const map = new T.CanvasTexture(sign)
    map.colorSpace = T.SRGBColorSpace
    const board = new T.Mesh(new T.PlaneGeometry(width, width / 4), new T.MeshBasicMaterial({ map }))
    board.position.set(x + 0.055 * Math.sin(angle), y, z + 0.055 * Math.cos(angle))
    board.rotation.y = angle
    group.add(board)
    box(x, y, z, width, width / 4, 0.1, iron).rotation.y = angle
  }
  function sign(text: string, x: number, z: number, angle = 0) {
    solid(x, z, 0.14, 0.14, 1.7, iron)
    label(text, x, 2, z, angle)
  }
  return { group, walls, box, solid, cylinder, foliage, path, label, sign, finish }
}

export type Greybox = ReturnType<typeof createGreybox>
