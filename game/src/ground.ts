import * as T from 'three'
import { litByLamp, lantern } from './lantern'

// Everything the park stands on, drawn as one flat sheet. What is paved comes
// from a small plan of the park, painted once from the same shapes that the
// plain paths are made of, so weeds can creep over every edge.
export type Paving = 'path' | 'plaza' | 'road'
// `edge` on each corner is how many metres it lies inside the paving.
export type Area = { shape: T.BufferGeometry; kind: Paving }

const plan = { x: -40, z: -78, width: 156, depth: 118 }
// Under the paving and what stands on it, over the wide field it lies in.
const level = -0.004
// Metres that one picture covers. PAVING and GRASS in ground.py.
const paving = 4, grass = 3
// How far outside its edge a path is still drawn on the plan.
export const verge = 1

export function strip(points: T.Vector3[], tangents: T.Vector3[], width: number) {
  const place: number[] = [], edge: number[] = [], index: number[] = []
  points.forEach(({ x, z }, i) => {
    for (const side of [-1, 0, 1]) {
      const out = side * (width / 2 + verge)
      place.push(x + out * tangents[i].z, 0, z - out * tangents[i].x)
      edge.push(side ? -verge : width / 2)
    }
    const a = i * 3
    if (i) for (const k of [0, 1]) index.push(a + k - 3, a + k, a + k - 2, a + k, a + k + 1, a + k - 2)
  })
  return area(place, edge, index)
}
export function disc(x: number, z: number, radius: number) {
  const place = [x, 0, z], edge = [radius], index: number[] = [], count = 48
  for (let i = 0; i <= count; i++) {
    const angle = 2 * Math.PI * i / count
    place.push(x + (radius + verge) * Math.sin(angle), 0, z + (radius + verge) * Math.cos(angle))
    edge.push(-verge)
    if (i) index.push(0, i, i + 1)
  }
  return area(place, edge, index)
}
export function slab(x: number, z: number, width: number, depth: number) {
  const place: number[] = [], edge: number[] = [], w = width / 2, d = depth / 2, inside = Math.min(w, d, 3)
  for (const by of [-verge, inside]) for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    place.push(x + sx * (w - by), 0, z + sz * (d - by))
    edge.push(by)
  }
  const index = [4, 6, 5, 4, 7, 6]
  for (let i = 0; i < 4; i++) {
    const n = (i + 1) % 4
    index.push(i, i + 4, n, n, i + 4, n + 4)
  }
  return area(place, edge, index)
}
// How far inside the paving a spot is, or below 0 in the grass.
export function pavedAt(areas: Area[], x: number, z: number) {
  let most = -verge
  for (const { shape } of areas) {
    const at = shape.getAttribute('position'), edge = shape.getAttribute('edge'), index = shape.index!
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]
      const bx = at.getX(b) - at.getX(a), bz = at.getZ(b) - at.getZ(a), cx = at.getX(c) - at.getX(a), cz = at.getZ(c) - at.getZ(a)
      const px = x - at.getX(a), pz = z - at.getZ(a), all = bx * cz - cx * bz
      const v = (px * cz - cx * pz) / all, w = (bx * pz - px * bz) / all
      if (v < 0 || w < 0 || v + w > 1) continue
      most = Math.max(most, edge.getX(a) * (1 - v - w) + edge.getX(b) * v + edge.getX(c) * w)
    }
  }
  return most
}
function area(place: number[], edge: number[], index: number[]) {
  const shape = new T.BufferGeometry()
  shape.setAttribute('position', new T.Float32BufferAttribute(place, 3))
  shape.setAttribute('edge', new T.Float32BufferAttribute(edge, 1))
  shape.setIndex(index)
  return shape
}

// Red, green and blue hold how far inside each kind of paving a place is, from
// `verge` outside to three metres in.
function drawPlan(renderer: T.WebGLRenderer, areas: Area[]) {
  const target = new T.WebGLRenderTarget(1248, 944, { depthBuffer: false })
  const from = new T.OrthographicCamera(-plan.width / 2, plan.width / 2, plan.depth / 2, -plan.depth / 2, 0, 10)
  from.position.set(plan.x + plan.width / 2, 5, plan.z + plan.depth / 2)
  from.rotation.x = -Math.PI / 2
  const scene = new T.Scene()
  const kinds: Paving[] = ['path', 'plaza', 'road']
  const inks = kinds.map((_, i) => new T.ShaderMaterial({
    uniforms: { ink: { value: new T.Vector3().setComponent(i, 1) } },
    vertexShader: 'attribute float edge; varying float inside; void main() { inside = edge; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying float inside; uniform vec3 ink; void main() { gl_FragColor = vec4(ink * clamp((inside + 1.0) / 4.0, 0.0, 1.0), 1.0); }`,
    side: T.DoubleSide, depthTest: false, depthWrite: false,
    // Where two paths meet, the one further inside counts.
    blending: T.CustomBlending, blendEquation: T.MaxEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor,
  }))
  for (const { shape, kind } of areas) {
    const mesh = new T.Mesh(shape, inks[kinds.indexOf(kind)])
    mesh.frustumCulled = false
    scene.add(mesh)
  }
  const before = renderer.getClearColor(new T.Color()), alpha = renderer.getClearAlpha()
  renderer.setRenderTarget(target)
  renderer.setClearColor(0x000000, 1)
  renderer.clear()
  renderer.render(scene, from)
  renderer.setRenderTarget(null)
  renderer.setClearColor(before, alpha)
  for (const ink of inks) ink.dispose()
  return target.texture
}

type Look = T.MeshStandardMaterial
export function layGround(renderer: T.WebGLRenderer, areas: Area[], stone: Look, weeds: Look) {
  const sheet = new T.PlaneGeometry(plan.width, plan.depth, 12, 9).rotateX(-Math.PI / 2)
    .translate(plan.x + plan.width / 2, level, plan.z + plan.depth / 2)
  const at = sheet.attributes.position, places = sheet.attributes.uv
  for (let i = 0; i < at.count; i++) places.setXY(i, at.getX(i) / paving, at.getZ(i) / paving)
  for (const { map, normalMap } of [stone, weeds]) for (const picture of [map!, normalMap!]) {
    picture.wrapS = picture.wrapT = T.RepeatWrapping
    // Always seen at a slant.
    picture.anisotropy = 8
  }
  const material = litByLamp(new T.MeshLambertMaterial({ map: stone.map, normalMap: stone.normalMap, normalScale: stone.normalScale }))
  const uniforms = {
    plan: { value: drawPlan(renderer, areas) },
    planAt: { value: new T.Vector4(plan.x, plan.z + plan.depth, 1 / plan.width, -1 / plan.depth) },
    weeds: { value: weeds.map }, weedsRelief: { value: weeds.normalMap },
  }
  const lit = material.onBeforeCompile
  material.onBeforeCompile = (shader, renderer) => {
    lit(shader, renderer)
    Object.assign(shader.uniforms, uniforms)
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', /* glsl */`
        uniform sampler2D plan, weeds, weedsRelief;
        uniform vec4 planAt;
        void main() {`)
      .replace('#include <map_fragment>', /* glsl */`
        vec2 spot = vPlace.xz;
        vec3 kinds = texture2D(plan, (spot - planAt.xy) * planAt.zw).rgb * 4.0 - 1.0;
        float inside = max(kinds.r, max(kinds.g, kinds.b));
        // Lumps of a few metres and of a hand, so that no square looks like the next.
        float broad = texture2D(wear, spot * 0.031).g, lump = texture2D(wear, spot * 0.23).g;
        float paved = smoothstep(-0.12, 0.16, inside - 0.34 + 1.5 * (lump - 0.33));
        vec3 stone = texture2D(map, vMapUv).rgb;
        float road = step(max(kinds.r, kinds.g), kinds.b);
        stone *= mix(vec3(1.0), vec3(0.52, 0.55, 0.6), road);
        // Earth washed over the edges.
        stone *= mix(vec3(0.5, 0.47, 0.38), vec3(1.0), smoothstep(0.05, 1.1, inside + 0.8 * (lump - 0.33)));
        vec3 field = texture2D(weeds, vMapUv * ${(paving / grass).toFixed(4)}).rgb;
        float pool = paved * smoothstep(0.47, 0.62, texture2D(wear, spot * 0.057 + 0.31).g + 0.12 * (lump - 0.33));
        diffuseColor.rgb *= mix(field, stone, paved) * (0.72 + 0.85 * broad) * (1.0 - 0.42 * pool);`)
      .replace('#include <normal_fragment_maps>', /* glsl */`
        vec3 mapN = mix(texture2D(weedsRelief, vMapUv * ${(paving / grass).toFixed(4)}).xyz, texture2D(normalMap, vNormalMapUv).xyz, paved) * 2.0 - 1.0;
        mapN.xy *= normalScale * (1.0 - 0.85 * pool);
        normal = normalize(tbn * mapN);`)
      // Standing water holds a little of the sky, and nothing else.
      .replace('#include <opaque_fragment>', /* glsl */`
        #ifdef USE_FOG
          float glance = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 4.0);
          outgoingLight = mix(outgoingLight, fogColor * 0.75, 0.7 * pool * glance);
        #endif
        #include <opaque_fragment>`)
  }
  material.customProgramCacheKey = () => 'ground'
  return new T.Mesh(sheet, material)
}

// Laid over whatever has no picture of its own, from three sides.
export function setWear({ map }: Look) {
  map!.colorSpace = T.NoColorSpace
  map!.wrapS = map!.wrapT = T.RepeatWrapping
  map!.anisotropy = 4
  map!.needsUpdate = true
  lantern.wear.value = map!
}
