import * as T from 'three'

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
  const steel = new T.MeshBasicMaterial({ color: 0x19232b })
  const light = new T.MeshBasicMaterial({ color: 0xffda8a })
  const cube = new T.BoxGeometry()
  function box(x: number, y: number, z: number, w: number, h: number, d: number, material = steel) {
    const mesh = new T.Mesh(cube, material)
    mesh.position.set(x, y, z)
    mesh.scale.set(w, h, d)
    scene.add(mesh)
    return mesh
  }

  // Two rims with crossbars, radial spokes and suspended cabins.
  const hub = 8
  for (const z of [-0.55, 0.55]) {
    for (const radius of [0.6, 5.1, 5.5]) {
      const rim = new T.Mesh(new T.TorusGeometry(radius, 0.05, 6, 96), steel)
      rim.position.set(0, hub, z)
      scene.add(rim)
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

  // Layered ridgelines behind the wheel.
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
    scene.add(hill)
  }
  box(0, -11, 1, 160, 22, 1)
  return scene
}
