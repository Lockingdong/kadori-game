import * as T from 'three'
import type { Outline } from './greybox'

// A comparison uses the same vertical view angle as the player, so the drawing made from
// the target spot matches the player's view at any screen shape. Wider screens
// only add to the sides.
export const viewFov = 70
export type Spot = { x: number; y: number; z: number; yaw: number; pitch: number }

const reach = 2
const tolerance = T.MathUtils.degToRad(15)
// Share of the screen height. Leaving is looser than arriving, against flicker.
const litWithin = 0.04, litUntil = 0.06
const narrowest = 16 / 10
const drawingHeight = 900
const black = new T.MeshBasicMaterial({ color: 0, fog: false })

const idMaterial = (id: T.Vector3, boxy: boolean) => new T.ShaderMaterial({
  uniforms: { id: { value: id } },
  // Boxes also separate their faces. Curved pieces keep only the outline.
  vertexShader: `varying float face;
    void main() {
      face = ${boxy ? 'abs(normal.x) + 2. * abs(normal.y) + 3. * abs(normal.z)' : '1.'};
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    }`,
  fragmentShader: `uniform vec3 id; varying float face;
    void main() { gl_FragColor = vec4(id.xy, floor(face + .5) / 4., 1.); }`,
  side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
})

const quadVertex = `varying vec2 at;
  void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }`

function quad(material: T.ShaderMaterial) {
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), material)
  mesh.frustumCulled = false
  return new T.Scene().add(mesh)
}

// Up to three named parts of the scene, drawn as lines from one target spot.
// Redrawn from the live scene, so replacing models needs no exported picture.
export class Comparison {
  readonly lit: boolean[]
  private eye = new T.PerspectiveCamera(viewFov, 1, 0.1, 320)
  private points: T.Vector3[][]
  private pieces = new T.Scene()
  private lines?: T.WebGLRenderTarget
  private drawn = ''
  private flat = new T.OrthographicCamera()
  private tracing = new T.ShaderMaterial({
    uniforms: { ids: { value: null }, pixel: { value: new T.Vector2() } },
    vertexShader: quadVertex,
    // Each channel stores closeness to an edge of one part, full on the edge.
    fragmentShader: `uniform sampler2D ids; uniform vec2 pixel; varying vec2 at;
      vec3 part(float r) { return vec3(equal(ivec3(int(r * 3. + .5)), ivec3(1, 2, 3))); }
      void main() {
        vec4 own = texture2D(ids, at);
        vec3 found = vec3(0.);
        for (int y = -5; y <= 5; y++) for (int x = -5; x <= 5; x++) {
          vec2 d = vec2(x, y);
          vec4 other = texture2D(ids, at + d * pixel);
          if (distance(own, other) < .003) continue;
          float near = max(0., 1. - (length(d) - .5) / 5.5);
          found = max(found, near * max(part(own.r), part(other.r)));
        }
        gl_FragColor = vec4(found, 1.);
      }`,
    depthTest: false, depthWrite: false,
  })
  private paper = new T.ShaderMaterial({
    uniforms: { lines: { value: null }, lit: { value: new T.Vector3() }, weight: { value: 1 } },
    vertexShader: quadVertex,
    fragmentShader: `uniform sampler2D lines; uniform vec3 lit; uniform float weight; varying vec2 at;
      void main() {
        // A slight waver, as if traced by hand.
        vec2 waver = .0004 * vec2(sin(at.y * 47.) + sin(at.y * 113.), sin(at.x * 61.) + sin(at.x * 131.));
        vec3 near = texture2D(lines, at + waver).rgb;
        vec3 wide = mix(vec3(1.3), vec3(2.8), lit) * weight / 5.5;
        vec3 line = smoothstep(1. - wide - .12, 1. - wide + .12, near);
        vec3 edge = smoothstep(1. - wide - .36, 1. - wide, near);
        float on = max(line.r, max(line.g, line.b));
        float shade = max(edge.r, max(edge.g, edge.b)) * .5;
        float gold = max(line.r * lit.r, max(line.g * lit.g, line.b * lit.b));
        vec3 ink = mix(vec3(1., .95, .84), vec3(1., .78, .2), step(.01, gold));
        vec3 sheet = vec3(.93, .83, .62);
        vec3 colour = mix(mix(sheet, vec3(.1, .08, .06), shade), ink, on);
        gl_FragColor = vec4(colour, max(.13, max(shade, on * .92)));
      }`,
    transparent: true, depthTest: false, depthWrite: false,
  })
  private tracingScene = quad(this.tracing)
  private paperScene = quad(this.paper)

  // A narrower angle looks closer. The view has to use the same one.
  constructor(readonly spot: Spot, parts: string[], outlines: Outline[], bold: boolean, readonly fov = viewFov) {
    this.eye.fov = fov
    this.paper.uniforms.weight.value = bold ? 1.45 : 1.2
    this.eye.position.set(spot.x, spot.y, spot.z)
    this.eye.rotation.set(spot.pitch, spot.yaw, 0, 'YXZ')
    this.eye.updateMatrixWorld()
    this.lit = parts.map(() => false)
    this.points = parts.map(() => [])
    outlines.forEach(({ name, shape, matrix }, i) => {
      const part = parts.indexOf(name)
      if (part < 0) return
      const id = new T.Vector3((part + 1) / 3, (i % 80 + 1) / 85, 0)
      const mesh = new T.Mesh(shape, idMaterial(id, shape.type === 'BoxGeometry'))
      mesh.matrixAutoUpdate = false
      mesh.matrix.copy(matrix)
      this.pieces.add(mesh)
      shape.computeBoundingBox()
      const { min, max } = shape.boundingBox!
      for (let corner = 0; corner < 8; corner++) {
        const point = new T.Vector3(
          corner & 1 ? max.x : min.x, corner & 2 ? max.y : min.y, corner & 4 ? max.z : min.z,
        ).applyMatrix4(matrix)
        const at = this.project(point, this.eye)
        if (at && Math.abs(at.x) < narrowest / 2 && Math.abs(at.y) < 0.5) this.points[part].push(point)
      }
    })
  }

  // Screen position in units of the screen height, from the centre.
  private project(point: T.Vector3, camera: T.Camera) {
    const p = point.clone().applyMatrix4(camera.matrixWorldInverse)
    if (p.z > -0.1) return
    const scale = -1 / (2 * Math.tan(T.MathUtils.degToRad(this.fov / 2)) * p.z)
    return new T.Vector2(p.x * scale, p.y * scale)
  }

  private offset(camera: T.Camera) {
    const { position } = camera
    const { x, z } = this.spot
    const ahead = new T.Vector3(0, 0, -1)
    return {
      distance: Math.hypot(position.x - x, position.z - z),
      angle: ahead.clone().applyQuaternion(camera.quaternion).angleTo(ahead.applyQuaternion(this.eye.quaternion)),
    }
  }

  within(camera: T.Camera) {
    const { distance, angle } = this.offset(camera)
    return distance <= reach && angle <= tolerance
  }

  // 0 far away or turned aside, 1 at the spot. Drives the remembered voice.
  closeness(camera: T.Camera) {
    const { distance, angle } = this.offset(camera)
    return T.MathUtils.clamp(1 - (distance - 0.3) / 8, 0, 1) * T.MathUtils.clamp(1 - (angle - 0.05) / 1.2, 0, 1)
  }

  lower() { this.lit.fill(false) }

  update(camera: T.Camera) {
    camera.updateMatrixWorld()
    this.points.forEach((points, i) => {
      let total = 0
      for (const point of points) {
        const seen = this.project(point, camera)
        total += seen ? Math.min(1, seen.distanceTo(this.project(point, this.eye)!)) : 1
      }
      this.lit[i] = total / points.length < (this.lit[i] ? litUntil : litWithin)
    })
  }

  private trace(renderer: T.WebGLRenderer, scene: T.Scene) {
    const size = renderer.getDrawingBufferSize(new T.Vector2())
    const key = size.x + 'x' + size.y
    if (key === this.drawn) return
    this.drawn = key
    size.multiplyScalar(Math.min(1, drawingHeight / size.y)).round()
    const options = { minFilter: T.NearestFilter, magFilter: T.NearestFilter }
    const ids = new T.WebGLRenderTarget(size.x, size.y, options)
    this.lines?.dispose()
    this.lines = new T.WebGLRenderTarget(size.x, size.y, { depthBuffer: false })
    this.eye.aspect = size.x / size.y
    this.eye.updateProjectionMatrix()

    // Everything else hides what stands behind it, without adding lines.
    const { background, overrideMaterial } = scene
    const colour = renderer.getClearColor(new T.Color())
    const alpha = renderer.getClearAlpha()
    const { autoClear } = renderer
    scene.background = null
    scene.overrideMaterial = black
    renderer.setClearColor(0, 1)
    renderer.setRenderTarget(ids)
    renderer.autoClear = true
    renderer.render(scene, this.eye)
    renderer.autoClear = false
    renderer.render(this.pieces, this.eye)
    this.tracing.uniforms.ids.value = ids.texture
    this.tracing.uniforms.pixel.value.set(1 / size.x, 1 / size.y)
    renderer.setRenderTarget(this.lines)
    renderer.render(this.tracingScene, this.flat)
    renderer.setRenderTarget(null)
    renderer.setClearColor(colour, alpha)
    renderer.autoClear = autoClear
    Object.assign(scene, { background, overrideMaterial })
    ids.dispose()
    this.paper.uniforms.lines.value = this.lines.texture
  }

  // Call after the scene itself has been rendered.
  draw(renderer: T.WebGLRenderer, scene: T.Scene) {
    this.trace(renderer, scene)
    this.paper.uniforms.lit.value.fromArray([...this.lit.map(Number), 0, 0])
    const { autoClear } = renderer
    renderer.autoClear = false
    renderer.render(this.paperScene, this.flat)
    renderer.autoClear = autoClear
  }
}
