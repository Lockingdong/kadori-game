import * as T from 'three'
import { lantern } from './lantern'

// Mist that hangs between things far away, as upright sheets with soft edges
// that drift past each other. The fog close by is worked out in lantern.ts.
export const drift = { value: 0 }

type Sheet = { x: number; y: number; z: number; wide: number; high: number; thick: number; turn?: number }
export function haze(sheets: Sheet[], colour: { value: T.Color } = lantern.mistColor) {
  const geometry = new T.PlaneGeometry(1, 1)
  geometry.setAttribute('thick', new T.InstancedBufferAttribute(new Float32Array(sheets.map(sheet => sheet.thick)), 1))
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    uniforms: { drift, colour, outside: lantern.outside },
    vertexShader: /* glsl */`
      attribute float thick;
      varying vec2 spot;
      varying float dense, seed, wide;
      void main() {
        spot = uv;
        dense = thick;
        vec4 place = modelMatrix * instanceMatrix * vec4(position, 1.0);
        seed = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.61;
        wide = length(instanceMatrix[0].xyz) / length(instanceMatrix[1].xyz);
        gl_Position = projectionMatrix * viewMatrix * place;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 spot;
      varying float dense, seed, wide;
      uniform float drift, outside;
      uniform vec3 colour;
      float dice(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float lumps(vec2 p) {
        vec2 low = floor(p), t = p - low;
        t = t * t * (3.0 - 2.0 * t);
        return mix(mix(dice(low), dice(low + vec2(1.0, 0.0)), t.x), mix(dice(low + vec2(0.0, 1.0)), dice(low + 1.0), t.x), t.y);
      }
      void main() {
        vec2 p = vec2(spot.x * wide * 1.1 + seed + drift * 0.02, spot.y * 1.6 + seed);
        float cloud = 0.6 * lumps(p) + 0.28 * lumps(p * 2.3 + 4.0 - drift * 0.03) + 0.12 * lumps(p * 5.1);
        float edge = smoothstep(0.0, 0.25, spot.x) * smoothstep(1.0, 0.75, spot.x) * smoothstep(0.0, 0.3, spot.y) * smoothstep(1.0, 0.35, spot.y);
        gl_FragColor = vec4(colour * 1.25, dense * outside * edge * smoothstep(0.18, 0.75, cloud));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.InstancedMesh(geometry, material, sheets.length), spot = new T.Object3D()
  sheets.forEach(({ x, y, z, wide, high, turn = 0 }, i) => {
    spot.position.set(x, y, z)
    spot.rotation.y = turn
    spot.scale.set(wide, high, 1)
    spot.updateMatrix()
    mesh.setMatrixAt(i, spot.matrix)
  })
  mesh.frustumCulled = false
  mesh.renderOrder = 2
  return mesh
}

// A line of wooded hills seen from far off: dark along the tops, where every
// crown shows, and lost in mist further down.
export function ridge({ from, to, z, round, low, high, crowns, top, foot, seed }: {
  // Straight across at `z`, or this far round a place, with the middle to the
  // north. Then `from` and `to` are metres along it.
  from: number; to: number; z: number; round?: { x: number; z: number }; low: number; high: (x: number) => number
  // How large the trees on it look, in the same units.
  crowns: number; top: number; foot: number; seed: number
}) {
  const place: number[] = [], colour: number[] = [], index: number[] = []
  const dark = new T.Color(top), pale = new T.Color(foot), now = new T.Color()
  const dice = (i: number) => { const v = Math.sin(i * 91.7 + seed * 17.3) * 43758.5453; return v - Math.floor(v) }
  // The small ones sit on top of the large.
  const under = (x: number) => 0.5 + 0.5 * Math.sin(x / crowns * 2.1 + seed) * Math.sin(x / crowns * 1.3)
  const steps = Math.round((to - from) / (crowns * 0.1))
  for (let i = 0; i <= steps; i++) {
    const x = from + (to - from) * i / steps
    // Round heads in several sizes, no two alike, and twigs over all of it.
    let crown = 0
    for (const [size, shift] of [[1, 0], [0.62, 31], [0.33, 57], [0.15, 83]]) {
      const at = x / (crowns * size) + shift, k = Math.floor(at)
      for (const n of [k - 1, k, k + 1]) {
        const off = (at - n - 0.2 - 0.6 * dice(n + shift)) / (0.55 + 0.35 * dice(n + 7 + shift))
        if (Math.abs(off) < 1) crown = Math.max(crown, size * (0.4 + 0.8 * dice(n + 3 + shift)) * Math.sqrt(1 - off * off) + (size < 0.4 ? 0.62 * under(x) : 0))
      }
    }
    const y = high(x) + crowns * (crown + 0.07 * dice(i)), deep = y - low
    for (const [share, mix] of [[0, 0], [0.18, 0.18], [0.5, 0.62], [1, 1]]) {
      if (round) place.push(round.x + z * Math.sin(x / z), y - deep * share, round.z - z * Math.cos(x / z))
      else place.push(x, y - deep * share, z)
      now.copy(dark).lerp(pale, mix)
      colour.push(now.r, now.g, now.b)
    }
    if (i) for (let k = 0; k < 3; k++) {
      const a = i * 4 + k
      index.push(a - 4, a - 3, a, a, a - 3, a + 1)
    }
  }
  const shape = new T.BufferGeometry()
  shape.setAttribute('position', new T.Float32BufferAttribute(place, 3))
  shape.setAttribute('color', new T.Float32BufferAttribute(colour, 3))
  shape.setIndex(index)
  return shape
}
