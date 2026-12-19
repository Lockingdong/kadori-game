import * as T from 'three'
import { gold, iron, ivory, red, teal, type Greybox } from './greybox'

function createSky() {
  const material = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 direction;
      void main() {
        // View rotation only. Keep the sky at the far plane at every position.
        direction = position;
        vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position = clip.xyww;
      }
    `,
    fragmentShader: `
      varying vec3 direction;
      void main() {
        vec3 ray = normalize(direction);
        vec3 sun = normalize(vec3(0.42, 0.13, -1.0));
        float alignment = dot(ray, sun);
        float west = smoothstep(-0.6, 1.0, alignment);
        vec3 horizon = mix(vec3(0.14, 0.105, 0.15), vec3(0.74, 0.20, 0.10), west);
        vec3 dusk = mix(vec3(0.035, 0.045, 0.08), vec3(0.16, 0.085, 0.105), west);
        vec3 sky = mix(horizon, dusk, smoothstep(0.0, 0.27, ray.y));
        sky = mix(sky, vec3(0.006, 0.018, 0.034), smoothstep(0.15, 0.62, ray.y));
        sky = mix(vec3(0.008, 0.017, 0.025), sky, smoothstep(-0.22, 0.0, ray.y));
        float distanceSq = max(0.0, 2.0 - 2.0 * alignment);
        sky += vec3(0.6, 0.40, 0.19) * exp(-10.0 * distanceSq);
        sky += vec3(0.6, 0.35, 0.16) * exp(-170.0 * distanceSq);
        sky = mix(sky, vec3(1.0, 0.94, 0.72), 1.0 - smoothstep(0.00028, 0.0004, distanceSq));
        gl_FragColor = vec4(sky, 1.0);
        #include <colorspace_fragment>
      }
    `,
  })
  const sky = new T.Mesh(new T.SphereGeometry(1, 32, 16), material)
  sky.frustumCulled = false
  sky.renderOrder = 1
  return sky
}

export function createPark() {
  const scene = new T.Scene()
  scene.add(createSky())
  const wheel = new T.Group()
  scene.add(wheel)
  const steel = new T.MeshBasicMaterial({ color: 0x19232b })
  const light = new T.MeshBasicMaterial({ color: 0xffda8a })
  const cube = new T.BoxGeometry()
  function box(x: number, y: number, z: number, w: number, h: number, d: number, material = steel) {
    const mesh = new T.Mesh(cube, material)
    mesh.position.set(x, y, z)
    mesh.scale.set(w, h, d)
    wheel.add(mesh)
    return mesh
  }

  // Two rims with crossbars, radial spokes and suspended cabins.
  const hub = 8
  for (const z of [-0.55, 0.55]) {
    for (const radius of [0.6, 5.1, 5.5]) {
      const rim = new T.Mesh(new T.TorusGeometry(radius, 0.05, 6, 96), steel)
      rim.position.set(0, hub, z)
      wheel.add(rim)
    }
    for (const side of [-1, 1]) {
      box(side * 1.6, 4, z, 0.22, 8.65, 0.22).rotation.z = side * Math.atan(0.4)
    }
  }
  for (let i = 0; i < 20; i++) {
    const angle = i * Math.PI / 10
    const x = 5.5 * Math.cos(angle)
    const y = 5.5 * Math.sin(angle)
    box(x / 2, hub + y / 2, 0, 5.5, 0.043, 0.05).rotation.z = angle
    box(x, hub + y, 0, 0.1, 0.45, 1.25)
    box(x, hub + y - 0.23, 0, 0.84, 0.1, 1)
    box(x, hub + y - 0.51, 0, 0.68, 0.5, 0.9, i % 3 ? light : steel)
    box(x, hub + y - 0.83, 0, 0.76, 0.33, 1)
  }

  // Title composition remains independent of the in-game horizon.
  const backdrop = new T.Group()
  scene.add(backdrop)
  for (let layer = 0; layer < 3; layer++) {
    const ridge = new T.Shape()
    ridge.moveTo(-100, -60)
    for (let x = -100; x <= 100; x++) {
      ridge.lineTo(x, 4 - layer * 2 + Math.sin(x * 0.24 + layer) + 0.25 * Math.cos(x * 2))
    }
    ridge.lineTo(100, -60)
    const hill = new T.Mesh(new T.ShapeGeometry(ridge),
      new T.MeshBasicMaterial({ color: [0x855451, 0x493d44, 0x19232b][layer], side: T.DoubleSide }))
    hill.position.z = -18 + layer * 8
    backdrop.add(hill)
  }
  const base = box(0, -11, 1, 160, 22, 1)
  backdrop.add(base)
  function enterPark() {
    backdrop.visible = false
    wheel.position.set(-4, 6, -112)
    wheel.scale.setScalar(2.65)
    wheel.rotation.y = 0.72
    scene.fog = new T.FogExp2(0x938288, 0.0036)
  }
  return { scene, enterPark }
}

function coaster({ group, box }: Greybox) {
  const rail = new T.MeshLambertMaterial({ color: 0xab5436 })
  const frame = 0x39556a
  // The high west crest falls behind the station. The nearer run sweeps
  // in front of the raceway, completing a loop before climbing east.
  const curves = [
    [[-65, 6, -58], [-36, 28, -72], [-4, 12, -62], [28, 12, -54],
      [56, 4, -46], [88, 2.2, -48], [116, 6, -52], [138, 15, -64], [146, 22, -74]],
    [[-65, 6, -58], [-34, 14, -78], [0, 7, -76], [20, 5.5, -69], [36, 5.5, -69],
      [68, 4.5, -58], [108, 6.5, -62], [138, 15, -76], [146, 22, -74]],
  ]
  for (const [index, points] of curves.entries()) {
    const line = new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z)))
    const tube = new T.TubeGeometry(line, 144, 0.2, 6)
    for (const dz of [-0.85, 0.85]) {
      const track = new T.Mesh(tube, rail)
      track.position.z = dz
      group.add(track)
      if (!index) {
        const loop = new T.Mesh(new T.TorusGeometry(10.5, 0.22, 6, 64), rail)
        loop.position.set(88, 12.7, -48 + dz)
        group.add(loop)
      }
    }
    for (const [i, p] of line.getSpacedPoints(144).entries()) {
      box(p.x, p.y, p.z, 0.12, 0.12, 1.95, iron)
      if (i % 3 || (p.x > -12.5 && p.x < 38.5 && p.z > -74)) continue
      for (const dz of [-0.85, 0.85]) {
        box(p.x, p.y / 2, p.z + dz, 0.24, p.y, 0.24, frame)
        box(p.x, p.y / 2, p.z + dz, 0.14, p.y, 0.14, frame).rotation.z = 0.23
      }
    }
  }
  for (let i = 0; i < 36; i++) {
    const angle = i * Math.PI / 18
    box(88 + 10.5 * Math.cos(angle), 12.7 + 10.5 * Math.sin(angle), -48, 0.14, 0.14, 2, iron)
  }
}

function raceway({ group, cylinder, box }: Greybox) {
  const hill = cylinder(112, 6, -114, 1, 12, 0x596649)
  hill.scale.set(44, 12, 30)
  const circuit = new T.CatmullRomCurve3([
    [78, -110], [90, -130], [118, -136], [142, -126], [146, -108], [134, -94],
    [132, -118], [118, -124], [100, -118], [116, -112], [118, -100], [100, -98],
    [106, -106], [92, -112], [88, -98],
  ].map(([x, z]) => new T.Vector3(x, 0, z)), true)
  const road = new T.Mesh(new T.TubeGeometry(circuit, 192, 2.4, 8, true),
    new T.MeshLambertMaterial({ color: 0x888380 }))
  road.scale.y = 0.06
  road.position.y = 12
  group.add(road)
  for (let i = 0; i < 14; i++) box(88 + i * 1.2, 12.28, -92, 1.1, 0.55, 0.75, i % 2 ? ivory : red)
}

// These shapes are all behind the fence. The two playable paths up to
// the station and their collision surfaces live together in route.ts.
export function buildHillside(layout: Greybox) {
  const { box, cylinder, foliage } = layout
  coaster(layout)
  raceway(layout)
  // West pavilion below the wheel.
  for (const x of [-16, -8]) for (const z of [-92, -86]) box(x, 3, z, 0.18, 6, 0.18, teal)
  for (let i = 0; i < 5; i++) cylinder(-12, 6 + i * 0.56, -89, 5.5 - i, 0.6, i % 2 ? gold : teal)

  // Repeatable blocks of trees and foothills leave the public paths clear.
  let seed = 157
  function random() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  for (let i = 0; i < 24; i++) {
    const x = i * 20 - 180
    foliage(x, 0, -215 - random() * 14, 46, 22 + random() * 20, 0x465363)
    foliage(x, 0, -182, 36, 15 + random() * 14, 0x36484a)
  }
  function grove(x: number, z: number, width: number, depth: number, count: number, height: number) {
    for (let i = 0; i < count; i++) {
      const r = 2 + 3.4 * random(), h = (0.4 + 0.6 * random()) * height
      foliage(x + random() * width, h * 0.34, z + random() * depth, r, h * 0.7,
        [0x364d41, 0x293f38, 0x47573c, 0x3c5345][i % 4])
    }
  }
  grove(-70, -158, 250, 14, 240, 18)
  grove(-70, -142, 138, 44, 240, 13)
  grove(68, -86, 100, 8, 110, 9)
  grove(-64, -92, 46, 44, 120, 8)
  grove(46, -74, 96, 18, 130, 4.4)
  grove(44, -50, 96, 5, 95, 2.2)
  grove(-66, -82, 22, 122, 150, 16)
  grove(118, -134, 22, 174, 190, 14)
  grove(-44, 44, 170, 12, 170, 8)
}
