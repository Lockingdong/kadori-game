import * as T from 'three'
import { litByLamp } from './lantern'

// What plain blocks are covered with, made by surfaces.py. Every block keeps
// its own colour. The picture says how light it is, where the paint came off
// and where dirt gathered, and stands still in the park, so it runs on from
// one block to the next. Even and flat until surfaces.glb is here.
export type Surface = 'concrete' | 'plaster' | 'boards' | 'sheet' | 'tiles' | 'quarry' | 'leaves'
// Metres one picture covers, as in surfaces.py, and what is under the paint.
const kinds: Record<Surface, { metres: number; under: number }> = {
  concrete: { metres: 3, under: 0x8a8175 }, plaster: { metres: 2.5, under: 0x857d72 }, boards: { metres: 2, under: 0x77695a },
  sheet: { metres: 2, under: 0x5c4736 }, tiles: { metres: 2.4, under: 0x6d655b },
  quarry: { metres: 1.2, under: 0x7a7063 }, leaves: { metres: 2.6, under: 0x3a4634 },
}

function even(r: number, g: number, b: number) {
  const picture = new T.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1)
  picture.needsUpdate = true
  return picture as T.Texture
}
const looks = Object.fromEntries(Object.entries(kinds).map(([name, { metres, under }]) => [name, {
  cover: { value: even(158, 0, 40) }, coverRelief: { value: even(128, 128, 255) },
  coverSize: { value: 1 / metres }, coverUnder: { value: new T.Color(under) }, coverDeep: { value: new T.Vector2(1, 1) },
} as Record<string, T.IUniform>])) as Record<Surface, Record<string, T.IUniform>>

// `map` for paint that is more than one colour.
export function clad(surface: Surface, map?: T.Texture) {
  const material = litByLamp(new T.MeshLambertMaterial(map && { map }))
  const lit = material.onBeforeCompile
  material.onBeforeCompile = (shader, renderer) => {
    lit(shader, renderer)
    Object.assign(shader.uniforms, looks[surface])
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', /* glsl */`
        uniform sampler2D cover, coverRelief;
        uniform float coverSize;
        uniform vec3 coverUnder;
        uniform vec2 coverDeep;
        void main() {`)
      .replace('#include <color_fragment>', /* glsl */`
        #include <color_fragment>
        // The one side it is seen from. Boards stand upright on a wall.
        vec3 out_ = inverseTransformDirection(normalize(vNormal), viewMatrix), far = abs(out_);
        vec3 along = vec3(1.0, 0.0, 0.0), upward = vec3(0.0, 1.0, 0.0);
        vec2 spot;
        if (far.y > max(far.x, far.z)) { spot = vec2(vPlace.x, -vPlace.z); upward = vec3(0.0, 0.0, -1.0); }
        else if (far.x > far.z) { along = vec3(0.0, 0.0, -sign(out_.x)); spot = vec2(vPlace.z * along.z, vPlace.y); }
        else { along.x = sign(out_.z); spot = vec2(vPlace.x * along.x, vPlace.y); }
        spot *= coverSize;
        vec3 marks = texture2D(cover, spot).rgb;
        diffuseColor.rgb = mix(diffuseColor.rgb, coverUnder, marks.g) * marks.r * marks.r * 2.75;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.043, 0.032), 0.85 * marks.b);`)
      .replace('#include <normal_fragment_maps>', /* glsl */`
        vec3 bump = texture2D(coverRelief, spot).xyz * 2.0 - 1.0;
        bump.xy *= coverDeep;
        normal = normalize((viewMatrix * vec4(along * bump.x + upward * bump.y + out_ * bump.z, 0.0)).xyz);`)
  }
  material.customProgramCacheKey = () => 'clad'
  return material
}

export function setCladding(part: (name: string) => T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>) {
  for (const surface of Object.keys(kinds) as Surface[]) {
    const { map, normalMap } = part(surface).material
    map!.colorSpace = T.NoColorSpace
    map!.needsUpdate = true
    for (const picture of [map!, normalMap!]) {
      picture.wrapS = picture.wrapT = T.RepeatWrapping
      picture.anisotropy = 4
    }
    looks[surface].cover.value = map
    looks[surface].coverRelief.value = normalMap
  }
}
