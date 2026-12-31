import * as T from 'three'

// The flashlight is worked out inside the park's own materials rather than as a
// scene light, so carrying it never recompiles them. The same patch darkens the
// park and the inside of the haunted house, and lets the mirror throw the beam
// back into the room. Anything in the park without it stays bright in the dark.
// The mirror in the office, facing north.
export const glass = { x: 22.25, y: 1.1, z: 24.86, width: 1.24, height: 1.94 }

// Paint that came off, dirt and rust, as in ground.py. Even dirt until it is here.
const plain = new T.DataTexture(new Uint8Array([0, 82, 0, 255]), 1, 1)
plain.needsUpdate = true

// One repeating, bilinearly filtered noise tile. No particle layer or extra pass.
const cells = new Uint8Array(32 * 32)
let seed = 85
for (let i = 0; i < cells.length; i++) {
  seed = Math.imul(seed, 1664525) + 1013904223
  cells[i] = seed >>> 24
}
const banks = new T.DataTexture(cells, 32, 32, T.RedFormat)
banks.wrapS = banks.wrapT = T.RepeatWrapping
banks.minFilter = banks.magFilter = T.LinearFilter
banks.needsUpdate = true

export const lantern = {
  banks: { value: banks },
  drift: { value: 0 },
  variedMist: { value: false },
  wear: { value: plain as T.Texture },
  lampAt: { value: new T.Vector3() },
  lampTo: { value: new T.Vector3(0, 0, -1) },
  lampLevel: { value: 0 },
  // What is left of the night's light deep inside the house.
  lowBeam: { value: false },
  shadowMapLamp: { value: null as T.DepthTexture | null },
  shadowStep: { value: 0 },
  shadowView: { value: new T.Matrix4() },
  gloom: { value: 0 },
  // 1 while the mirror is uncovered and throws the beam back.
  mirrored: { value: 0 },
  // What is left of it everywhere. Set by daylight.ts, never by hand.
  dusk: { value: 1 },
  // The fog that lies on the ground: its colour, how thick it is, and how much
  // of it whoever looks is standing in. None indoors.
  mistColor: { value: new T.Color() },
  mist: { value: 0 },
  outside: { value: 1 },
}
// Metres over which it thins out upwards. Whatever is taller stands clear of it.
const mistHeight = 1.6
// How thick it has to be for the ground to be gone at this many metres.
export const mistFor = (metres: number) => 2.45 / metres

const n = (value: number) => value.toFixed(3)

// Also used by the sky in park.ts, so both end in the same fog.
export const mistParts = /* glsl */`
  uniform vec3 lampAt, lampTo, mistColor;
  uniform float lampLevel, mist, outside;
  uniform sampler2D banks;
  uniform float drift;
  uniform bool variedMist;
  // The share of the view that fog has taken, along the way to a place.
  float mistOver(vec3 from, vec3 to) {
    vec3 way = to - from;
    float rise = way.y / ${n(mistHeight)};
    float thin = abs(rise) < 0.001 ? 1.0 : (1.0 - exp(-rise)) / rise;
    float all = mist * outside * length(way) * exp(-max(0.0, from.y) / ${n(mistHeight)}) * thin;
    // Keep the near path clear and the tops of rides above the banks.
    // Only add density: reeds beyond the original fog limit are culled.
    float low = 1.0 - smoothstep(0.15, 1.45, to.y);
    float bank = 0.42;
    if (variedMist) {
      vec2 uv = to.xz / vec2(176.0, 96.0) - vec2(drift, drift * 0.5);
      bank = 0.08 + 0.72 * texture2D(banks, uv).r;
    }
    all *= 1.0 + low * bank * smoothstep(0.25, 0.85, all);
    return 1.0 - exp(-all * all);
  }
  // The beam itself, lit up by the fog between here and there.
  vec3 beamOver(vec3 from, vec3 to) {
    float light = 0.0;
    if (lampLevel * mist * outside > 0.0) {
      vec3 way = to - from;
      float far = length(way), before = 0.25, reach = 0.6;
      way /= far;
      for (int i = 0; i < 5; i++) {
        float stretch = max(0.0, min(far, reach) - before), middle = before + 0.5 * stretch;
        vec3 ray = from + way * middle - lampAt;
        float away = length(ray);
        light += stretch * smoothstep(0.87, 1.0, dot(ray, lampTo) / away) / (3.0 + away * away);
        before = reach;
        reach *= 2.2;
      }
    }
    return min(1.0, mist * 6.0) * lampLevel * outside * light * vec3(0.13, 0.12, 0.1);
  }
`

const parts = /* glsl */`
  varying vec3 vPlace;
  uniform sampler2D wear;
  uniform bool lowBeam;
  uniform sampler2D shadowMapLamp;
  uniform mat4 shadowView;
  uniform float shadowStep;
  float shadeOfFigure(vec3 p) {
    if (shadowStep == 0.0) return 1.0;
    vec4 projected = shadowView * vec4(p, 1.0);
    if (projected.w <= 0.0) return 1.0;
    vec3 q = projected.xyz / projected.w * 0.5 + 0.5;
    if (max(abs(q.x - 0.5), abs(q.y - 0.5)) >= 0.5 || q.z >= 1.0) return 1.0;
    float depth = q.z - 0.00035 - shadowStep * 0.32 / projected.w;
    if (shadowStep > 0.003)
      return mix(0.2, 1.0, step(depth, texture2D(shadowMapLamp, q.xy).r));
    vec2 h = vec2(shadowStep * 0.65, shadowStep * -0.65);
    float lit = step(depth, texture2D(shadowMapLamp, q.xy + h.xx).r)
              + step(depth, texture2D(shadowMapLamp, q.xy + h.xy).r)
              + step(depth, texture2D(shadowMapLamp, q.xy + h.yx).r)
              + step(depth, texture2D(shadowMapLamp, q.xy + h.yy).r);
    return 0.1 + 0.225 * lit;
  }
  uniform float gloom, dusk, mirrored;
  ${mistParts}
  float within(float v, float a, float b) { return step(a, v) * step(v, b); }
  float shadeAt(vec3 p) {
    if (p.y < -0.1 || p.y > 3.2 || p.z < 11.95 || p.z > 26.9) return 1.0;
    // The hall by the door keeps some light, the turn at its end does not.
    float hall = mix(gloom, 1.0, smoothstep(25.8, 27.0, p.z));
    if (p.z > 20.05) return within(p.x, 49.9, 54.1) > 0.0 ? hall : 1.0;
    if (p.z > 16.05) return within(p.x, 49.9, 67.95) > 0.0 ? gloom : 1.0;
    return within(p.x, 23.6, 67.95) > 0.0 ? mix(1.0, gloom, smoothstep(24.0, 30.0, p.x)) : 1.0;
  }
  // A bright middle, a soft rim, and a little spill so near ground never vanishes.
  float beam(vec3 from, vec3 to, vec3 p, vec3 facing, float strength) {
    vec3 ray = p - from;
    float far2 = dot(ray, ray);
    ray /= sqrt(max(0.0001, far2));
    float along = dot(ray, to);
    // Broad tungsten spill around the hot spot and two faint reflector rings.
    float cone = 0.24 * smoothstep(0.835, 0.964, along) + 0.77 * smoothstep(0.94, 0.997, along);
    cone += 0.06 * (1.0 - smoothstep(0.0, 0.009, abs(along - 0.962)))
          + 0.035 * (1.0 - smoothstep(0.0, 0.012, abs(along - 0.907)));
    cone *= 1.0 - smoothstep(64.0, 144.0, far2);
    float slant = dot(facing, facing) > 0.0 ? 0.2 + 0.8 * max(0.0, -dot(facing, ray)) : 1.0;
    return cone * slant * strength / (20.0 + far2);
  }
  vec3 lampOn(vec3 p, vec3 facing) {
    if (lampLevel <= 0.0) return vec3(0.0);
    float light = beam(lampAt, lampTo, p, facing, 65.0);
    if (lowBeam) {
      if (p.z < 21.0 || p.x < 50.0 || p.x > 54.0) return vec3(0.0);
      light *= 1.0 - smoothstep(0.28, 0.78, p.y);
    }
    if (light > 0.0) light *= shadeOfFigure(p);
    // Seen from the lamp's own image behind the glass, through its frame.
    if (mirrored > 0.0 && lampAt.x > 20.0 && lampAt.x < 29.0 && lampAt.z > 17.0 && lampAt.z < ${n(glass.z)} && p.z < ${n(glass.z - 0.02)}
      && p.z > 16.9 && p.x > 19.9 && p.x < 29.0 && p.y < 3.6) {
      vec3 image = vec3(lampAt.xy, ${n(glass.z * 2)} - lampAt.z);
      vec3 cross = mix(image, p, (image.z - ${n(glass.z)}) / (image.z - p.z));
      vec2 off = abs(cross.xy - vec2(${n(glass.x)}, ${n(glass.y)}));
      float open = smoothstep(${n(glass.width / 2)}, ${n(glass.width / 2 - 0.12)}, off.x)
        * smoothstep(${n(glass.height / 2)}, ${n(glass.height / 2 - 0.12)}, off.y);
      light += open * beam(image, vec3(lampTo.xy, -lampTo.z), p, facing, 48.0);
    }
    return lampLevel * light * vec3(1.0, 0.73, 0.43);
  }
`

// For plain colours only. Seen from three sides, so it needs no places on a
// picture. Streaks run down the walls.
const worn = /* glsl */`
  vec3 side = pow(abs(inverseTransformDirection(normalize(vNormal), viewMatrix)), vec3(6.0));
  side /= side.x + side.y + side.z;
  vec3 marks = side.x * texture2D(wear, vec2(vPlace.z, -vPlace.y) * 0.47).rgb
    + side.y * texture2D(wear, vPlace.xz * 0.47).rgb + side.z * texture2D(wear, vec2(vPlace.x, -vPlace.y) * 0.47).rgb;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.45 + vec3(0.09, 0.08, 0.06), 0.8 * marks.r);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.075, 0.04), 0.6 * marks.b);
  diffuseColor.rgb = mix(diffuseColor.rgb * 1.2, vec3(0.06, 0.055, 0.04), 0.55 * marks.g);
`

export function litByLamp<M extends T.MeshLambertMaterial | T.MeshBasicMaterial>(material: M, wears = false) {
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
      .replace('#include <color_fragment>', '#include <color_fragment>' + (wears ? worn : ''))
      .replace('#include <opaque_fragment>', `
        outgoingLight = outgoingLight * dusk * shadeAt(vPlace) + diffuseColor.rgb * lampOn(vPlace, ${facing});
        // wet
        // Outdoor fog must not light up the unlit corridor behind the door.
        if (vPlace.z >= 27.0 || vPlace.z < 12.0 || vPlace.x < 50.0 || vPlace.x > 68.0)
          outgoingLight = mix(outgoingLight, mistColor, mistOver(cameraPosition, vPlace)) + beamOver(cameraPosition, vPlace);
        #include <opaque_fragment>`)
  }
  material.customProgramCacheKey = () => 'lamp ' + wears + facing
  return material
}
