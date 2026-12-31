import * as T from 'three'
import type { SkyUniforms } from './daylight'
import { buildCoaster } from './coaster'
import { woods } from './forest'
import { gold, teal, type Greybox } from './greybox'
import { haze, ridge } from './haze'
import { hill } from './hill'
import { litByLamp, mistParts } from './lantern'
import { clump, swaying } from './reeds'
import { buildRaceway } from './raceway'
import { Wheel } from './wheel'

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
      uniform float moon, sun, air;
      ${mistParts}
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
        vec3 end = cameraPosition + ray * 400.0;
        gl_FragColor = vec4(mix(sky * air, mistColor, mistOver(cameraPosition, end)) + beamOver(cameraPosition, end), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const sky = new T.Mesh(new T.SphereGeometry(1, 32, 16), material)
  sky.frustumCulled = false
  sky.renderOrder = 1
  return sky
}

// Behind the title: wooded hills in the mist, and silvergrass close by. In the
// wheel's own smaller units, and gone once the park is entered.
function createBackdrop() {
  const backdrop = new T.Group()
  const lit = new T.MeshBasicMaterial({ vertexColors: true })
  const wave = (a: number, b: number, c: number) => (x: number) => a + b * Math.sin(x * 0.11 + c) + 0.45 * b * Math.sin(x * 0.27 + 2 * c)
  for (const [z, high, crowns, top, foot, seed] of [
    [-46, wave(7.2, 2.6, 0.4), 0.55, 0x2c3a49, 0x46545f, 3], [-26, wave(4.4, 1.7, 2.1), 0.8, 0x1f2a35, 0x3c4953, 5], [-11, wave(1.7, 0.9, 4), 1.25, 0x141c23, 0x2f3b44, 8],
  ] as const) backdrop.add(new T.Mesh(ridge({ from: -110, to: 110, z, low: -14, high, crowns, top, foot, seed }), lit))
  // Paler where it runs out under the last trees.
  const field = new T.PlaneGeometry(220, 34, 1, 4).rotateX(-Math.PI / 2), tone = new T.Color(), tones: number[] = []
  for (let i = 0; i < field.attributes.position.count; i++) {
    tone.set(0x232d34).lerp(new T.Color(0x12181a), T.MathUtils.smoothstep(field.attributes.position.getZ(i), -17, 4)).toArray(tones, i * 3)
  }
  field.setAttribute('color', new T.Float32BufferAttribute(tones, 3))
  const ground = new T.Mesh(field, lit)
  ground.position.set(0, -0.02, 6.2)
  backdrop.add(ground)
  backdrop.add(haze([
    { x: -14, y: 3.4, z: -36, wide: 90, high: 9, thick: 0.6 }, { x: 22, y: 2.6, z: -18, wide: 80, high: 7, thick: 0.55 },
    { x: -8, y: 1.9, z: -9.5, wide: 80, high: 4.6, thick: 0.8 }, { x: 10, y: 1.3, z: -5, wide: 70, high: 3, thick: 0.6 }, { x: 0, y: 1.1, z: 3.4, wide: 60, high: 2.4, thick: 0.42 },
  ]))
  // The moon from behind, and the sky for everything turned away from it.
  const moon = new T.DirectionalLight(0xb9caea, 2.2), above = new T.HemisphereLight(0x8fa3bd, 0x39434c, 1.5)
  moon.position.set(6, 5, 3)
  backdrop.add(moon, above)
  return backdrop
}

// Low along the lower edge of the picture, wherever that is.
function createForeground(time: { value: number }) {
  const material = swaying(time, { value: new T.Vector3(0, -99, 0) }, new T.MeshBasicMaterial({ color: 0x4a5560, vertexColors: true, side: T.DoubleSide }))
  const group = new T.Group(), spot = new T.Object3D(), tint = new T.Color()
  let seed = 811
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  for (const [shape, count] of [[clump(31, { count: 20, wide: 0.03, spread: 0.3, lean: 0.6, plumes: 2 }), 110], [clump(32, { count: 26, wide: 0.032, spread: 0.36, lean: 0.7, plumes: 0 }), 150]] as const) {
    const mesh = new T.InstancedMesh(shape, material, count)
    for (let i = 0; i < count; i++) {
      const near = random(), x = 34 * (random() - 0.5)
      // Higher towards both sides, so the feet of the wheel stay in sight.
      const size = 1.15 + 0.7 * random() + 0.5 * Math.min(1, Math.abs(x - 1) / 13)
      spot.position.set(x, -0.62 - 0.35 * near - 0.25 * random(), -6 + 2.2 * near)
      spot.rotation.y = 6.28 * random()
      spot.scale.set(size, size, size)
      spot.updateMatrix()
      mesh.setMatrixAt(i, spot.matrix)
      mesh.setColorAt(i, tint.setScalar(0.5 + 0.5 * (1 - near) * random()))
    }
    mesh.frustumCulled = false
    group.add(mesh)
  }
  return group
}

export function createPark(uniforms: SkyUniforms, fog: T.FogExp2) {
  const scene = new T.Scene()
  scene.add(createSky(uniforms))
  const wheel = new Wheel(scene), backdrop = createBackdrop(), time = { value: 0 }, front = createForeground(time)
  backdrop.add(front)
  scene.add(backdrop)
  function enterPark() {
    backdrop.visible = false
    wheel.enter()
    scene.fog = fog
  }
  // Where the lower edge of the title's picture lies.
  function frameTitle({ position, fov }: T.PerspectiveCamera) {
    front.position.set(position.x, position.y - Math.tan(fov * Math.PI / 360) * 12, position.z - 7)
  }
  // The title only. Everything in the park has its own clock.
  function breathe(seconds: number, camera: T.Camera) {
    time.value += seconds
    wheel.step(seconds, camera)
  }
  return { scene, wheel, enterPark, frameTitle, breathe }
}

// At night the haze over the far hills goes dark with them. It would make them
// brighter than the sky above.
function farOff() {
  const material = litByLamp(new T.MeshBasicMaterial({ vertexColors: true })), lit = material.onBeforeCompile
  material.onBeforeCompile = (shader, renderer) => {
    lit(shader, renderer)
    shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', /* glsl */`
      float hazy = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
      gl_FragColor.rgb = mix(gl_FragColor.rgb * mix(0.3, 1.0, dusk), fogColor, hazy * dusk * dusk);`)
  }
  material.customProgramCacheKey = () => 'far off'
  return material
}

// Weeds, bare earth and dead grass in patches of a few metres.
function slope({ group }: Greybox) {
  const west = -130, east = 230, north = -240, south = -78
  const ground = new T.PlaneGeometry(east - west, south - north, 120, 54).rotateX(-Math.PI / 2)
    .translate((east + west) / 2, 0, (north + south) / 2)
  const at = ground.attributes.position, tones: number[] = [], tone = new T.Color()
  const weeds = new T.Color(0x3a4832), dry = new T.Color(0x6a6344), earth = new T.Color(0x4c4134)
  const lumps = (x: number, z: number) => Math.sin(x * 0.31 + 2 * Math.sin(z * 0.17)) * Math.sin(z * 0.27 + 1.6 * Math.sin(x * 0.13))
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), z = at.getZ(i), broad = lumps(x, z), small = lumps(x * 2.7 + 9, z * 2.7)
    at.setY(i, hill(x, z) - 0.06)
    tone.copy(weeds).lerp(dry, T.MathUtils.smoothstep(broad + 0.5 * small, -0.1, 0.9)).lerp(earth, T.MathUtils.smoothstep(-broad + 0.7 * small, 0.35, 0.9))
    tone.multiplyScalar(0.9 + 0.2 * small).toArray(tones, i * 3)
  }
  ground.setAttribute('color', new T.Float32BufferAttribute(tones, 3))
  ground.computeVertexNormals()
  group.add(new T.Mesh(ground, litByLamp(new T.MeshLambertMaterial({ vertexColors: true }), true)))
}

// These shapes are all behind the fence. The two playable paths up to
// the station and their collision surfaces live together in route.ts.
export function buildHillside(layout: Greybox) {
  const { group, box, cylinder, foliage, mark } = layout
  const span = buildCoaster(layout)
  slope(layout)
  buildRaceway(layout)
  // West pavilion below the wheel.
  const terrace = hill(-12, -89)
  for (const x of [-16, -8]) for (const z of [-92, -86]) box(x, terrace + 2, z, 0.18, 8, 0.18, teal)
  for (let i = 0; i < 5; i++) cylinder(-12, terrace + 6 + i * 0.56, -89, 5.5 - i, 0.6, i % 2 ? gold : teal)

  // Wooded hills one behind the other, each further into the mist. They dip
  // behind the raceway.
  const paint = farOff()
  const round = { x: 60, z: -62 }
  for (const [z, base, swell, crowns, top, foot, seed] of [
    [205, 24, 7, 3.4, 0x33403f, 0x56646c, 2], [245, 36, 10, 3, 0x3b4955, 0x5f6d78, 6], [288, 49, 13, 2.6, 0x46546a, 0x687684, 9],
  ]) group.add(new T.Mesh(ridge({
    from: -2.1 * z, to: 2.1 * z, z, round, low: -8, crowns, top, foot, seed,
    // Down behind the trees at both ends, where the park and the town lie.
    high: x => T.MathUtils.lerp(-7, (base + swell * (0.6 * Math.sin(x * 0.021 + seed) + 0.4 * Math.sin(x * 0.047 + 2 * seed))) * (1 - 0.5 * Math.exp(-((x / z - 0.2) ** 2) / 0.07)), T.MathUtils.smoothstep(2.1 - Math.abs(x / z), 0, 1.1)),
  }), paint))
  // The ground goes on to the foot of them on every side.
  const plain = new T.CircleGeometry(300, 48).rotateX(-Math.PI / 2).translate(round.x, -0.6, round.z)
  group.add(new T.Mesh(plain, litByLamp(new T.MeshLambertMaterial({ color: 0x3f4a35 }))))
  // What lies in the hollow after the rain.
  group.add(haze([
    { x: 84, y: 19, z: -152, wide: 130, high: 13, thick: 0.75 }, { x: 60, y: 25, z: -186, wide: 170, high: 22, thick: 0.75 },
    { x: 118, y: 13, z: -128, wide: 60, high: 9, thick: 0.5, turn: -0.5 }, { x: 34, y: 21, z: -119, wide: 46, high: 7, thick: 0.24, turn: 0.35 },
    { x: 78, y: 8, z: -101, wide: 74, high: 6, thick: 0.22 },
  ]))

  // Plain ones until the model is here.
  mark('forest', () => {
    for (const { x, y, z, high, wide, kind } of woods) {
      if (kind !== 'dead') foliage(x, y + high * 0.36, z, wide * high * 0.42, high * 0.66, [0x364d41, 0x293f38, 0x47573c][(x * 7 & 3) % 3])
    }
  })
  return span
}
