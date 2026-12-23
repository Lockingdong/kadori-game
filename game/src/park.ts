import * as T from 'three'
import type { SkyUniforms } from './daylight'
import { buildCoaster, climbEnd, climbHeight, climbZ, nearTrack } from './coaster'
import { gold, iron, ivory, red, teal, type Greybox, type Outline } from './greybox'

// Height of the hillside behind the fence. The wheel stands on the western
// shoulder. The raceway lies on a low, even slope, so the top of the climb
// looks down on it, and the saddle behind it keeps the horizon in view.
function hill(x: number, z: number) {
  const back = -78 - z
  if (back <= 0) return 0
  const { smoothstep } = T.MathUtils
  const west = 17 * smoothstep(back, 0, 36) + 0.1 * Math.max(0, back - 36) + 1.6 * Math.sin(x * 0.09) * smoothstep(back, 30, 70)
  const east = Math.min(14, 2 * smoothstep(back, 0, 12) + 0.2 * Math.max(0, back - 12))
  return T.MathUtils.lerp(west, east, smoothstep(x, 34, 62))
}

// World directions. The moon stands over the hills to the north, right of the
// wheel. The sun rises past the exit gate, ahead of anyone walking out.
const moonAt = [0.42, 0.3, -1].map(n => n.toFixed(2))
const sunAt = [0.45, 0.3, 1].map(n => n.toFixed(2))

function createSky(uniforms: SkyUniforms) {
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
    uniforms,
    fragmentShader: `
      varying vec3 direction;
      uniform vec3 zenith, middle, horizon, glow;
      uniform float moon, sun;
      void main() {
        vec3 ray = normalize(direction);
        vec3 sky = mix(horizon, middle, smoothstep(0.0, 0.27, ray.y));
        sky = mix(sky, zenith, smoothstep(0.15, 0.62, ray.y));
        // Slow bands of cloud left by the rain.
        float cloud = 0.5 + 0.5 * sin(ray.y * 34.0 + 2.2 * sin(ray.x * 4.1 + 1.0) + 1.6 * sin(ray.z * 5.3));
        cloud *= smoothstep(0.02, 0.2, ray.y) * (1.0 - smoothstep(0.3, 0.8, ray.y));
        sky *= 1.0 - 0.2 * cloud;

        float east = dot(ray, normalize(vec3(${sunAt.join()})));
        sky += glow * smoothstep(-0.2, 1.0, east) * (1.0 - smoothstep(-0.05, 0.45, ray.y));
        float fromSun = max(0.0, 2.0 - 2.0 * east);
        sky += sun * vec3(0.75, 0.45, 0.2) * (exp(-9.0 * fromSun) + exp(-120.0 * fromSun)) * (1.0 - 0.45 * cloud);
        sky = mix(sky, vec3(1.0, 0.94, 0.76), sun * (1.0 - smoothstep(0.0008, 0.0016, fromSun)));

        float fromMoon = max(0.0, 2.0 - 2.0 * dot(ray, normalize(vec3(${moonAt.join()}))));
        sky += moon * vec3(0.13, 0.17, 0.24) * (0.6 * exp(-14.0 * fromMoon) + exp(-190.0 * fromMoon));
        sky = mix(sky, vec3(0.76, 0.82, 0.88), moon * (1.0 - smoothstep(0.0002, 0.0004, fromMoon)));
        sky = mix(0.2 * horizon, sky, smoothstep(-0.22, 0.0, ray.y));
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

// Facing north from the broken end, the wheel fills the left half of the view
// and the raceway the right. Moving either one changes the second comparison.
const wheelAt = { x: 22, z: -128 }
export const summitSpot = { x: climbEnd - 0.8, y: 1.18 + climbHeight(climbEnd - 0.8), z: climbZ, yaw: 0, pitch: 0.08 }

export function createPark(uniforms: SkyUniforms, fog: T.FogExp2) {
  const scene = new T.Scene()
  scene.add(createSky(uniforms))
  const wheel = new T.Group()
  scene.add(wheel)
  const steel = new T.MeshBasicMaterial({ color: 0x19232b })
  // The power has been off for years. Pale cabins only catch the moon.
  // Each third of them had its own colour once.
  const cabins = [0xb8483c, 0xc99a3c, 0x4d8d5b].map(bright => ({
    bright: new T.Color(bright),
    body: new T.MeshBasicMaterial({ color: 0x8593a0 }), base: new T.MeshBasicMaterial({ color: 0x19232b }),
  }))
  const pale = new T.Color(0xa3afba), dull = new T.Color(0x5c6c7b)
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
  const drawn: T.Mesh[] = []
  for (const z of [-0.55, 0.55]) {
    for (const radius of [0.6, 5.1, 5.5]) {
      const rim = new T.Mesh(new T.TorusGeometry(radius, 0.05, 6, 96), steel)
      rim.position.set(0, hub, z)
      wheel.add(rim)
      drawn.push(rim)
    }
    for (const side of [-1, 1]) {
      const leg = box(side * 1.6, 4, z, 0.22, 8.65, 0.22)
      leg.rotation.z = side * Math.atan(0.4)
      drawn.push(leg)
    }
  }
  for (let i = 0; i < 20; i++) {
    const angle = i * Math.PI / 10
    const x = 5.5 * Math.cos(angle)
    const y = 5.5 * Math.sin(angle)
    box(x / 2, hub + y / 2, 0, 5.5, 0.043, 0.05).rotation.z = angle
    box(x, hub + y, 0, 0.1, 0.45, 1.25)
    box(x, hub + y - 0.23, 0, 0.84, 0.1, 1)
    drawn.push(box(x, hub + y - 0.51, 0, 0.68, 0.5, 0.9, cabins[i % 3].body))
    box(x, hub + y - 0.83, 0, 0.76, 0.33, 1, cabins[i % 3].base)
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
      new T.MeshBasicMaterial({ color: [0x34465c, 0x24323f, 0x141d27][layer], side: T.DoubleSide }))
    hill.position.z = -18 + layer * 8
    backdrop.add(hill)
  }
  const base = box(0, -11, 1, 160, 22, 1)
  backdrop.add(base)
  const placed = new T.Object3D()
  placed.position.set(wheelAt.x, hill(wheelAt.x, wheelAt.z) - 0.5, wheelAt.z)
  placed.scale.setScalar(2.4)
  placed.rotation.y = 0.35
  placed.updateMatrix()
  // Where the wheel stands in the park, whatever the title shows.
  const outlines: Outline[] = drawn.map(mesh => {
    mesh.updateMatrix()
    return { name: 'wheel', shape: mesh.geometry, matrix: placed.matrix.clone().multiply(mesh.matrix) }
  })
  // 0 as found, 1 as remembered. Paint, never light.
  function restoreWheel(amount: number) {
    for (const { body, base, bright } of cabins) {
      body.color.lerpColors(pale, bright, amount)
      base.color.lerpColors(dull, bright, amount)
    }
  }
  function enterPark() {
    backdrop.visible = false
    wheel.position.copy(placed.position)
    wheel.scale.copy(placed.scale)
    wheel.rotation.copy(placed.rotation)
    // Pale enough to stand out against the night from the top of the climb.
    steel.color.copy(dull)
    restoreWheel(0)
    scene.fog = fog
  }
  return { scene, enterPark, restoreWheel, outlines }
}

const track = { x: 82, z: -124, w: 26, d: 18 }
function onTrack(x: number, z: number) {
  return ((x - track.x) / track.w) ** 2 + ((z - track.z) / track.d) ** 2 < 1
}

// The wedge between the top of the climb and the raceway stays clear of trees.
function blocksTrack(x: number, z: number) {
  const ahead = climbZ - z, across = x - climbEnd
  return z > track.z - track.d && across > 0.02 * ahead && across < 1.15 * ahead
}

function raceway({ group, box, outline }: Greybox) {
  const circuit = new T.CatmullRomCurve3([
    [-21, 2.5], [-13.6, -9.9], [3.7, -13.6], [18.6, -7.4], [21.1, 3.7], [13.6, 12.4],
    [12.4, -2.5], [3.7, -6.2], [-7.4, -2.5], [2.5, 1.2], [3.7, 8.7], [-7.4, 9.9],
    [-3.7, 5], [-12.4, 1.2], [-14.9, 9.9],
  ].map(([x, z]) => new T.Vector3(track.x + x, 0, track.z + z)), true)
  // Drape a flattened tube over the slope.
  const road = new T.TubeGeometry(circuit, 192, 1.9, 8, true)
  const at = road.attributes.position
  for (let i = 0; i < at.count; i++) {
    at.setY(i, at.getY(i) * 0.06 + hill(at.getX(i), at.getZ(i)) + 0.15)
  }
  road.computeVertexNormals()
  outline('raceway', road)
  group.add(new T.Mesh(road, new T.MeshLambertMaterial({ color: 0x888380 })))
  for (let i = 0; i < 14; i++) {
    const x = track.x - 10 + i * 1.2, z = track.z + 14
    box(x, hill(x, z) + 0.4, z, 1.1, 0.7, 0.75, i % 2 ? ivory : red)
  }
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
  buildCoaster(layout)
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
    // The far range dips behind the raceway.
    const dip = 1 - 0.45 * Math.exp(-(((x - 95) / 55) ** 2))
    foliage(x, 4, -225 - random() * 10, 46, (26 + random() * 18) * dip, 0x465363)
  }
  function grove(x: number, z: number, width: number, depth: number, count: number, height: number) {
    for (let i = 0; i < count; i++) {
      const r = 2 + 3.4 * random(), h = (0.4 + 0.6 * random()) * height
      const tx = x + random() * width, tz = z + random() * depth
      if (nearTrack(tx, tz, r + 2)) continue
      if (onTrack(tx, tz) || (tz < -97 && blocksTrack(tx, tz)) || Math.hypot(tx - wheelAt.x, tz - wheelAt.z) < 10) continue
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
  // Tall trees behind the station leave only the top of the wheel in sight from
  // the path, the platform and the foot of the climb. They stop short of the
  // view from the top, so the wheel comes clear on the way up.
  for (let x = -8; x <= 37; x += 2.2) {
    const z = -84 - 4 * random(), ground = hill(x, z)
    const top = (x < 18 ? 18.5 : 15) + 1.5 * random()
    box(x, (ground + top) / 2, z, 0.35, top - ground, 0.35, 0x40372f)
    for (const [drop, r] of [[5.8, 2.9], [2.6, 2.3]]) {
      foliage(x + random() - 0.5, top - drop, z + random() - 0.5, r, drop, random() < 0.5 ? 0x293f38 : 0x364d41)
    }
  }
}
