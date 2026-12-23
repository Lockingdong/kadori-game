import * as T from 'three'

// The hand-cranked lamp is worked out inside the park's own materials rather
// than as a scene light, so carrying it never recompiles them. The same patch
// darkens the inside of the haunted house and lets the mirror throw the beam
// back into the room.
export const glass = { x: 67.72, y: 1.3, z: 18.15, width: 1.7, height: 2.2 }

export const lantern = {
  lampAt: { value: new T.Vector3() },
  lampTo: { value: new T.Vector3(0, 0, -1) },
  lampLevel: { value: 0 },
  // What is left of the night's light deep inside the house.
  gloom: { value: 0.07 },
}

const n = (value: number) => value.toFixed(3)
const parts = /* glsl */`
  varying vec3 vPlace;
  uniform vec3 lampAt, lampTo;
  uniform float lampLevel, gloom;
  float within(float v, float a, float b) { return step(a, v) * step(v, b); }
  float shadeAt(vec3 p) {
    if (p.y < -0.1 || p.y > 3.2 || p.z < 11.95 || p.z > 26.9) return 1.0;
    // The hall by the door keeps some light, the turn at its end does not.
    float hall = mix(1.0, 0.6, smoothstep(27.0, 23.0, p.z));
    if (p.z > 20.05) return within(p.x, 49.9, 54.1) > 0.0 ? hall : 1.0;
    if (p.z > 16.05) return within(p.x, 49.9, 67.95) > 0.0 ? mix(0.6, gloom, smoothstep(53.0, 57.0, p.x)) : 1.0;
    return within(p.x, 23.6, 67.95) > 0.0 ? mix(1.0, gloom, smoothstep(24.0, 30.0, p.x)) : 1.0;
  }
  float beam(vec3 from, vec3 to, vec3 p, vec3 facing, float reach) {
    vec3 ray = p - from;
    float far2 = dot(ray, ray);
    ray /= sqrt(far2);
    float along = dot(ray, to);
    float cone = smoothstep(0.8, 0.97, along) + 0.16 * smoothstep(0.1, 0.9, along);
    float slant = dot(facing, facing) > 0.0 ? 0.2 + 0.8 * max(0.0, -dot(facing, ray)) : 1.0;
    return cone * slant * reach / (4.0 + far2);
  }
  vec3 lampOn(vec3 p, vec3 facing) {
    if (lampLevel <= 0.0) return vec3(0.0);
    float light = beam(lampAt, lampTo, p, facing, 7.0);
    // Seen from the lamp's own image behind the glass, through its frame.
    if (lampAt.x > 54.0 && lampAt.x < ${n(glass.x)} && lampAt.z > 16.0 && lampAt.z < 20.0 && p.x < ${n(glass.x - 0.1)}
      && p.z > 16.05 && p.z < 20.05) {
      vec3 image = vec3(${n(glass.x * 2)} - lampAt.x, lampAt.yz);
      vec3 cross = mix(image, p, (image.x - ${n(glass.x)}) / (image.x - p.x));
      vec2 off = abs(cross.zy - vec2(${n(glass.z)}, ${n(glass.y)}));
      float open = smoothstep(${n(glass.width / 2)}, ${n(glass.width / 2 - 0.12)}, off.x)
        * smoothstep(${n(glass.height / 2)}, ${n(glass.height / 2 - 0.12)}, off.y);
      light += open * beam(image, vec3(-lampTo.x, lampTo.yz), p, facing, 9.0);
    }
    return lampLevel * light * vec3(1.0, 0.85, 0.62);
  }
`

export function litByLamp<M extends T.MeshLambertMaterial | T.MeshBasicMaterial>(material: M) {
  const facing = material instanceof T.MeshLambertMaterial ? 'inverseTransformDirection(normal, viewMatrix)' : 'vec3(0.0)'
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, lantern)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlace;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 place = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          place = instanceMatrix * place;
        #endif
        vPlace = (modelMatrix * place).xyz;`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + parts)
      .replace('#include <opaque_fragment>', `
        outgoingLight = outgoingLight * shadeAt(vPlace) + diffuseColor.rgb * lampOn(vPlace, ${facing});
        #include <opaque_fragment>`)
  }
  material.customProgramCacheKey = () => 'lamp ' + facing
  return material
}
