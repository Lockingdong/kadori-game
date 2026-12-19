import * as T from 'three'
import { gold, iron, ivory, red, teal, type Greybox } from './greybox'

// Height of the hillside behind the fence. The wheel stands on the western
// shoulder. The raceway lies on an even slope facing the platform, and the
// low eastern saddle behind it keeps the setting sun in view.
function hill(x: number, z: number) {
  const back = -78 - z
  if (back <= 0) return 0
  const { smoothstep } = T.MathUtils
  const west = 17 * smoothstep(back, 0, 36) + 0.1 * Math.max(0, back - 36) + 1.6 * Math.sin(x * 0.09) * smoothstep(back, 30, 70)
  const east = Math.min(19, 8 * smoothstep(back, 0, 12) + 0.24 * Math.max(0, back - 12))
  return T.MathUtils.lerp(west, east, smoothstep(x, 30, 72))
}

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
    wheel.position.set(-4, hill(-4, -112) - 0.5, -112)
    wheel.scale.setScalar(2.65)
    wheel.rotation.y = 0.72
    scene.fog = new T.FogExp2(0x938288, 0.0036)
  }
  return { scene, enterPark }
}

function coaster({ group, box }: Greybox) {
  const steel = new T.MeshLambertMaterial({ color: 0xab5436 })
  const yellow = new T.MeshLambertMaterial({ color: 0xd9a032 })
  const frame = 0x39556a
  const z = -69, loopX = 84, loopRadius = 8
  // One shuttle line: west tower, station, loop, then a steep spike that stops
  // in mid-air. The level run east of the station is kept clear for C02.
  const line = new T.CatmullRomCurve3([
    [-58, 24], [-50, 24], [-40, 21], [-22, 11.5], [-6, 6.4], [8, 5.5], [24, 5.5], [40, 5.5], [54, 5],
    [70, 3.2], [84, 2.8], [98, 3.2], [108, 5.5], [116, 11], [123, 20], [128.5, 31], [132, 42],
  ].map(([x, y]) => new T.Vector3(x, y, z)), false, 'centripetal')
  for (const dz of [-0.85, 0.85]) {
    const track = new T.Mesh(new T.TubeGeometry(line, 200, 0.2, 6), steel)
    track.position.z = dz
    const loop = new T.Mesh(new T.TorusGeometry(loopRadius, 0.26, 6, 64), yellow)
    loop.position.set(loopX, 2.8 + loopRadius, z + dz)
    group.add(track, loop)
  }
  const points = line.getSpacedPoints(170)
  for (const [i, p] of points.entries()) {
    box(p.x, p.y, z, 0.12, 0.12, 1.95, iron)
    if (i % 3 || (p.x > -12.5 && p.x < 38.5)) continue
    for (const dz of [-0.85, 0.85]) {
      box(p.x, p.y / 2, z + dz, 0.24, p.y, 0.24, frame)
      // Lean each brace toward the higher side so it never clears the rail.
      if (p.x > 122) continue
      box(p.x, p.y / 2, z + dz, 0.14, p.y, 0.14, frame).rotation.z = p.x < loopX ? 0.23 : -0.12
    }
  }
  // Inside the fence, portals straddle the route: one leg behind the north
  // fence, the other on the ramp parapet. Neither adds a collision.
  for (const x of [-2, 4, 10, 16, 21]) {
    const { y } = points.reduce((a, b) => Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a)
    for (const leg of [-74.4, -67]) box(x, y / 2, leg, 0.24, y, 0.24, frame)
    box(x, y - 0.3, -70.7, 0.22, 0.26, 7.6, frame)
  }
  // Lattice tower under the spike.
  for (let y = 4; y < 40; y += 4) {
    const { x } = points.find(p => p.x > 108 && p.y > y)!
    for (const dz of [-0.85, 0.85]) box((x + 132) / 2, y, z + dz, 132 - x, 0.14, 0.14, frame)
    box(132, y, z, 0.14, 0.14, 1.8, frame)
  }
  for (let i = 0; i < 28; i++) {
    const angle = i * Math.PI / 14
    box(loopX + loopRadius * Math.cos(angle), 2.8 + loopRadius + loopRadius * Math.sin(angle), z,
      0.14, 0.14, 2, iron)
  }
}

const track = { x: 112, z: -114, w: 40, d: 27 }
function onTrack(x: number, z: number) {
  return ((x - track.x) / track.w) ** 2 + ((z - track.z) / track.d) ** 2 < 1
}

function raceway({ group, box }: Greybox) {
  const circuit = new T.CatmullRomCurve3([
    [78, -110], [90, -130], [118, -136], [142, -126], [146, -108], [134, -94],
    [132, -118], [118, -124], [100, -118], [116, -112], [118, -100], [100, -98],
    [106, -106], [92, -112], [88, -98],
  ].map(([x, z]) => new T.Vector3(x, 0, z)), true)
  // Drape a flattened tube over the slope.
  const road = new T.TubeGeometry(circuit, 192, 2.4, 8, true)
  const at = road.attributes.position
  for (let i = 0; i < at.count; i++) {
    at.setY(i, at.getY(i) * 0.06 + hill(at.getX(i), at.getZ(i)) + 0.15)
  }
  road.computeVertexNormals()
  group.add(new T.Mesh(road, new T.MeshLambertMaterial({ color: 0x888380 })))
  for (let i = 0; i < 14; i++) box(88 + i * 1.2, hill(96, -92) + 0.4, -92, 1.1, 0.7, 0.75, i % 2 ? ivory : red)
}

function slope({ group }: Greybox) {
  const west = -130, east = 230, north = -240, south = -78
  const ground = new T.PlaneGeometry(east - west, south - north, 45, 27).rotateX(-Math.PI / 2)
    .translate((east + west) / 2, 0, (north + south) / 2)
  const at = ground.attributes.position
  for (let i = 0; i < at.count; i++) at.setY(i, hill(at.getX(i), at.getZ(i)) - 0.06)
  group.add(new T.Mesh(ground, new T.MeshLambertMaterial({ color: 0x44563f, flatShading: true })))
}

// These shapes are all behind the fence. The two playable paths up to
// the station and their collision surfaces live together in route.ts.
export function buildHillside(layout: Greybox) {
  const { box, cylinder, foliage } = layout
  coaster(layout)
  slope(layout)
  raceway(layout)
  // West pavilion below the wheel.
  const terrace = hill(-12, -89)
  for (const x of [-16, -8]) for (const z of [-92, -86]) box(x, terrace + 2, z, 0.18, 8, 0.18, teal)
  for (let i = 0; i < 5; i++) cylinder(-12, terrace + 6 + i * 0.56, -89, 5.5 - i, 0.6, i % 2 ? gold : teal)

  // Repeatable blocks of trees and foothills leave the public paths clear.
  let seed = 157
  function random() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  for (let i = 0; i < 24; i++) {
    const x = i * 20 - 180
    // The far range dips where the sun goes down.
    const dip = 1 - 0.45 * Math.exp(-(((x - 95) / 55) ** 2))
    foliage(x, 4, -225 - random() * 10, 46, (26 + random() * 18) * dip, 0x465363)
  }
  function grove(x: number, z: number, width: number, depth: number, count: number, height: number) {
    for (let i = 0; i < count; i++) {
      const r = 2 + 3.4 * random(), h = (0.4 + 0.6 * random()) * height
      const tx = x + random() * width, tz = z + random() * depth
      if (onTrack(tx, tz) || Math.hypot(tx + 4, tz + 106) < 9) continue
      foliage(tx, hill(tx, tz) + h * 0.34, tz, r, h * 0.7,
        [0x364d41, 0x293f38, 0x47573c, 0x3c5345][i % 4])
    }
  }
  grove(-90, -200, 150, 40, 260, 10)
  grove(60, -176, 120, 34, 150, 5)
  grove(-70, -158, 138, 60, 300, 9)
  grove(150, -150, 60, 70, 120, 8)
  grove(-125, -150, 60, 70, 90, 10)
  grove(-20, -88, 66, 9, 50, 4)
  grove(50, -90, 110, 8, 90, 3.4)
  grove(-64, -92, 46, 16, 60, 7)
  grove(46, -66, 70, 10, 90, 4)
  grove(44, -50, 96, 5, 95, 2.2)
  grove(-66, -82, 22, 122, 150, 16)
  grove(118, -62, 22, 102, 130, 14)
  grove(-44, 44, 170, 12, 170, 8)
}
