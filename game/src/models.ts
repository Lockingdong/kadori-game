import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Carousel } from './carousel'
import type { Cups } from './cups'
import { awnings, ground, pillars } from './entrance'
import { layGround, setWear, type Area } from './ground'
import type { Mark } from './greybox'
import { litByLamp } from './lantern'
import { hang, hub, loose, type Octopus } from './octopus'

type Made = T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
// ROWS['band'] in cups.py, as a share of the picture.
const bandShare = 208 / 1024
const none = new T.Matrix4().makeScale(0, 0, 0)

// The finished models, built by the scripts in assets/models. Only what is seen
// changes: walls and everything that can be done stay with the code. Until a
// model is here, or if it never comes, its plain blocks stand in its place.
// Those are the marks, and any single object, that carry the model's name.
export class Models {
  private sets: { plain: Mark[]; blocks: T.Object3D[]; finished: T.Object3D[] }[] = []
  private wanted = true

  constructor(private renderer: T.WebGLRenderer, private scene: T.Object3D, private marks: Mark[], private areas: Area[],
    private rides: { carousel: Carousel; cups: Cups; octopus: Octopus }) {}

  // Settles once each model is in place or has failed. `ready` after each one.
  load(version: string, ready: () => void) {
    return Promise.all((['ground', 'entrance', 'carousel', 'cups', 'octopus'] as const).map(async name => {
      try {
        const { scene } = await new GLTFLoader().loadAsync(`/assets/${name}.glb?v=${version}`)
        const blocks: T.Object3D[] = []
        this.scene.traverse(object => { if (object.name === name) blocks.push(object) })
        const set = {
          plain: this.marks.filter(mark => mark.name === name),
          blocks,
          finished: this[name](part => scene.getObjectByName(part) as Made),
        }
        this.sets.push(set)
        this.show(this.wanted)
        ready()
      } catch (error) {
        console.warn(`模型 ${name} 未載入，改用白模。`, error)
      }
    }))
  }

  private ground(part: (name: string) => Made) {
    setWear(part('wear').material)
    const sheet = layGround(this.renderer, this.areas, part('paving').material, part('grass').material)
    this.scene.add(sheet)
    return [sheet]
  }

  private entrance(part: (name: string) => Made) {
    const brick = part('brick'), pillar = part('pillar'), paint = part('paint'), awning = part('awning')
    const wall = painted(brick)
    const plain = litByLamp(new T.MeshLambertMaterial({ vertexColors: true }))
    const still = [new T.Mesh(brick.geometry, wall), new T.Mesh(paint.geometry, plain)]
    for (const mesh of still) mesh.position.y = ground
    // Every other one is turned round, so neighbours do not match.
    const posts = many(pillar.geometry, wall, pillars, (x, i, spot) => {
      spot.position.set(x, ground, 19)
      spot.rotation.y = i % 2 * Math.PI
    })
    const cloth = many(awning.geometry, plain, awnings, ({ x }, i, spot) => {
      spot.position.set(x, 3.52, 19)
      spot.rotation.y = i % 2 * Math.PI
    })
    awnings.forEach(({ color }, i) => cloth.setColorAt(i, new T.Color(color)))
    const all = [...still, posts, cloth]
    this.scene.add(...all)
    return all
  }

  private carousel(part: (name: string) => Made) {
    const coats = [0xffffff, 0xd9c7a8, 0xc4c2bd, 0xe8d6bd]
    const horses = many(part('horse').geometry, painted(part('horse')), Array.from({ length: 12 }, (_, i) => i * Math.PI / 6), (angle, i, spot) => {
      spot.position.set(5.4 * Math.sin(angle), 0.54 + 0.09 * [0, 1.6, -0.6][i % 3], 5.4 * Math.cos(angle))
      spot.rotation.y = angle
    })
    for (let i = 0; i < 12; i++) horses.setColorAt(i, new T.Color(coats[i * 5 % 4]))
    const all = [...['round', 'roof'].map(name => new T.Mesh(part(name).geometry, painted(part(name)))), horses]
    this.rides.carousel.turning.add(...all)
    return all
  }

  private cups(part: (name: string) => Made) {
    const china = painted(part('cup'))
    const still = new T.Group()
    still.position.set(52, 0, -19)
    still.add(new T.Mesh(part('platform').geometry, painted(part('platform'))))
    // The first belongs to cups.ts, which rolls it aside.
    const others = Array.from({ length: 11 }, (_, n) => n + 1)
    const put = (i: number, _: number, spot: T.Object3D) => {
      const angle = i * Math.PI / 6, r = i % 2 ? 3.3 : 5.5
      spot.position.set(r * Math.sin(angle), 0, r * Math.cos(angle))
      spot.rotation.y = i * 2.4
    }
    const { cup } = this.rides.cups, { geometry } = part('cup')
    const own: T.Object3D[] = [new T.Mesh(geometry, china)]
    still.add(many(geometry, china, others, put))
    // Teal, yellow and red bands are painted one above the other in the picture.
    for (let colour = 0; colour < 3; colour++) {
      const band = part('band').geometry.clone(), places = band.attributes.uv
      for (let i = 0; i < places.count; i++) places.setY(i, places.getY(i) - colour * bandShare)
      still.add(many(band, china, others.filter(i => i % 3 === colour), put))
      if (!colour) own.push(new T.Mesh(band, china))
    }
    cup.add(...own)
    this.scene.add(still)
    return [still, ...own]
  }

  private octopus(part: (name: string) => Made) {
    const still = new T.Group()
    still.position.set(88, 0, 2)
    for (const name of ['body', 'head']) still.add(new T.Mesh(part(name).geometry, painted(part(name))))
    // The loose one belongs to octopus.ts, which swings and lowers it.
    const others = Array.from({ length: 8 }, (_, i) => i).filter(i => i !== loose)
    const angle = (i: number) => (i + 0.5) * Math.PI / 4
    const skin = painted(part('arm'))
    still.add(many(part('arm').geometry, skin, others, (i, _, spot) => { spot.rotation.y = angle(i) }))
    const { arm, cabin } = this.rides.octopus
    const own: T.Object3D[] = [new T.Mesh(part('arm').geometry, skin)]
    own[0].position.set(0, -hub.y, -hub.z)
    arm.add(own[0])
    // The others sit with their backs to the path.
    const put = (i: number, _: number, spot: T.Object3D) => {
      spot.position.set(hang.z * Math.sin(angle(i)), hang.y, hang.z * Math.cos(angle(i)))
      spot.rotation.y = angle(i) + Math.PI
    }
    const metal = painted(part('cabin')), shell = painted(part('tub'))
    still.add(many(part('cabin').geometry, metal, others, put))
    const inside = new T.Mesh(part('cabin').geometry, metal)
    cabin.add(inside)
    own.push(inside)
    // Blue, gold, ivory and green are painted two by two in the picture.
    for (let colour = 0; colour < 4; colour++) {
      const tub = part('tub').geometry.clone(), places = tub.attributes.uv
      for (let i = 0; i < places.count; i++)
        places.setXY(i, places.getX(i) + colour % 2 / 2, places.getY(i) - (colour >> 1) / 2)
      still.add(many(tub, shell, others.filter(i => i % 4 === colour), put))
      if (loose % 4 === colour) {
        const outside = new T.Mesh(tub, shell)
        cabin.add(outside)
        own.push(outside)
      }
    }
    this.scene.add(still)
    return [still, ...own]
  }

  // False brings the plain blocks back, to compare the two.
  show(on: boolean) {
    this.wanted = on
    for (const { plain, blocks, finished } of this.sets) {
      for (const mesh of finished) mesh.visible = on
      for (const block of blocks) block.visible = !on
      for (const mark of plain) {
        mark.hidden = on
        mark.mesh.setMatrixAt(mark.index, on ? none : mark.matrix)
        mark.mesh.instanceMatrix.needsUpdate = true
      }
    }
    // Its plain horses stand where the deck has been turned to.
    this.rides.carousel.show()
  }

  get shown() { return this.wanted && this.sets.length > 0 }
}

// The picture and relief of a model, under the park's own light.
function painted({ material: { map, normalMap, normalScale } }: Made) {
  // Seen at a slant from close by.
  map!.anisotropy = 4
  return litByLamp(new T.MeshLambertMaterial({ map, normalMap, normalScale, vertexColors: true }))
}

function many<P>(shape: T.BufferGeometry, material: T.Material, places: P[], put: (place: P, i: number, spot: T.Object3D) => void) {
  const mesh = new T.InstancedMesh(shape, material, places.length)
  places.forEach((place, i) => {
    const spot = new T.Object3D()
    put(place, i, spot)
    spot.updateMatrix()
    mesh.setMatrixAt(i, spot.matrix)
  })
  return mesh
}
