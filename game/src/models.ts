import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { setCladding } from './cladding'
import type { Carousel } from './carousel'
import { atTurn, dressPaper, dressWardens } from './crowd'
import type { Cups } from './cups'
import { awnings, ground, pillars } from './entrance'
import { layGround, setWear, type Area } from './ground'
import type { Judge } from './judge'
import type { Flashlight } from './flashlight'
import type { Mark } from './greybox'
import { cabinet, type Drawer } from './drawer'
import { litByLamp } from './lantern'
import { climbZ, deck } from './coaster'
import { hang, hub, loose, type Octopus } from './octopus'
import { cars } from './route'
import { plant } from './garden'
import { halve, picturesOf, replace } from './pictures'
import { dressForest } from './forest'
import { dressRaceway } from './raceway'
import type { Wheel } from './wheel'

type Made = T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
// ROWS['band'] in cups.py, as a share of the picture.
const bandShare = 208 / 1024
const first = ['ground', 'surfaces', 'entrance', 'garden', 'torch', 'wheel'] as const
// And where the others stand.
const later = { carousel: [28.4, -17], cups: [52, -19], octopus: [88, 2], station: [28, -65], house: [54, 22], paperfolk: [52, 23], warders: [54, 17], office: [24.5, 21], raceway: [82, -124], forest: [40, -90] }
type Later = keyof typeof later
type Name = typeof first[number] | Later
// Seconds before each new try.
const waits = [2, 6, 20]
const none = new T.Matrix4().makeScale(0, 0, 0)
// The horse with a raincoat on it, of the twelve, counted from the south towards the east.
const ridden = 5

// The finished models, built by the scripts in assets/models. Only what is seen
// changes: walls and everything that can be done stay with the code. Until a
// model is here, or if it never comes, its plain blocks stand in its place.
// Those are the marks, and any single object, that carry the model's name.
export class Models {
  private sets: { plain: Mark[]; blocks: T.Object3D[]; finished: T.Object3D[] }[] = []
  private wanted = true
  private version = ''

  constructor(private renderer: T.WebGLRenderer, private scene: T.Object3D, private marks: Mark[], private areas: Area[],
    private rides: { carousel: Carousel; cups: Cups; octopus: Octopus; house: Judge; office: Drawer; torch: Flashlight; wheel: Wheel }) {}

  // What is seen from the gate comes first and is waited for. The rest follows
  // while the player walks, whatever stands nearest before the others.
  private queue = Object.keys(later) as Later[]
  private busy = 0
  private tries = new Map<Name, number>()
  // Given up on until asked again.
  readonly failed = new Set<Name>()
  get missing() { return this.queue.length + this.busy + this.failed.size }
  // After each model that is in place.
  ready: () => void = () => {}
  private where: () => { x: number; z: number } = () => ({ x: 0, z: 0 })

  // `progress` from 0 to 1. Settles once the first ones are here or have failed.
  async load(version: string, where: () => { x: number; z: number }, progress: (share: number) => void) {
    this.version = version
    this.where = where
    const shares = first.map(() => 0)
    const report = (i: number, share: number) => {
      shares[i] = Math.max(shares[i], share)
      progress(shares.reduce((a, b) => a + b) / first.length)
    }
    await Promise.all(first.map(async (name, i) => {
      if (!await this.fetch(name, share => report(i, share))) void this.again(name)
      report(i, 1)
    }))
    addEventListener('online', () => {
      this.retry()
      void this.fit()
    })
    this.next()
  }

  retry() {
    const names = [...this.failed]
    this.failed.clear()
    this.tries.clear()
    for (const name of names) {
      if (name in later) this.queue.push(name as Later)
      else void this.again(name, 0)
    }
    this.next()
  }

  // Two at a time leaves room for everything else.
  private next() {
    while (this.busy < 2 && this.queue.length) {
      const { x, z } = this.where()
      const away = (name: Later) => Math.hypot(later[name][0] - x, later[name][1] - z)
      const name = this.queue.reduce((a, b) => away(b) < away(a) ? b : a)
      this.queue.splice(this.queue.indexOf(name), 1)
      void this.again(name, 0)
    }
  }

  // Tries a few times, further and further apart, then waits to be asked.
  private async again(name: Name, wait = waits[0]) {
    this.busy++
    while (true) {
      if (wait) await new Promise(done => setTimeout(done, wait * 1000))
      if (await this.fetch(name)) break
      const tried = (this.tries.get(name) ?? 0) + 1
      this.tries.set(name, tried)
      wait = waits[tried - 1]
      if (!wait) {
        this.failed.add(name)
        break
      }
    }
    this.busy--
    this.next()
    if (!this.missing || this.failed.size) this.ready()
  }

  private async fetch(name: Name, progress?: (share: number) => void) {
    try {
      const { scene } = await new GLTFLoader().loadAsync(`assets/${name}.glb?v=${this.version}`,
        ({ loaded, total, lengthComputable }) => { if (lengthComputable) progress?.(0.95 * loaded / total) })
      const pictures = picturesOf(scene), { small } = this
      if (small) await halve(pictures)
      this.pictures.set(name, { all: pictures, small })
      const blocks: T.Object3D[] = []
      // The torch is not in the park once it is picked up. The wheel also
      // stands behind the title.
      for (const root of [this.scene, this.rides.torch.torch, this.rides.wheel.group])
        root.traverse(object => { if (object.name === name) blocks.push(object) })
      const set = {
        plain: this.marks.filter(mark => mark.name === name),
        blocks,
        finished: this[name](part => scene.getObjectByName(part) as Made),
      }
      this.sets.push(set)
      this.show(this.wanted)
      this.ready()
      // In case that was changed in the meantime.
      void this.fit()
      return true
    } catch (error) {
      console.warn(`模型 ${name} 未載入，先用白模。`, error)
      return false
    }
  }

  // Phones run out of memory with every picture at full size.
  private small = false
  private pictures = new Map<Name, { all: T.Texture[]; small: boolean }>()
  private fitting = false
  reduce(small: boolean) {
    if (small === this.small) return
    this.small = small
    void this.fit()
  }

  // One model at a time. The full size has to be fetched again.
  private async fit() {
    if (this.fitting) return
    this.fitting = true
    try {
      while (true) {
        const next = [...this.pictures].find(([, { small }]) => small !== this.small)
        if (!next) break
        const [name, set] = next, { small } = this
        if (small) await halve(set.all)
        else replace(set.all, picturesOf((await new GLTFLoader().loadAsync(`assets/${name}.glb?v=${this.version}`)).scene))
        set.small = small
        this.ready()
      }
    } catch (error) {
      console.warn('貼圖未更換，先用原本的。', error)
    }
    this.fitting = false
  }

  // What was drawn on the graphics card itself is gone after a lost connection.
  restored() {
    this.replan()
  }
  private replan = () => {}

  private ground(part: (name: string) => Made) {
    setWear(part('wear').material)
    const { sheet, replan } = layGround(this.renderer, this.areas, part('paving').material, part('grass').material)
    this.replan = replan
    this.scene.add(sheet)
    return [sheet]
  }

  private garden(part: (name: string) => Made) {
    const { map, normalMap } = part('bush').material
    const all = plant(name => part(name).geometry, map!, normalMap!, steel())
    this.scene.add(...all)
    return all
  }

  private surfaces(part: (name: string) => Made) {
    setCladding(part)
    return []
  }

  private entrance(part: (name: string) => Made) {
    const brick = part('brick'), pillar = part('pillar'), paint = part('paint')
    const wall = painted(brick)
    const plain = litByLamp(new T.MeshLambertMaterial({ vertexColors: true }))
    const still = [new T.Mesh(brick.geometry, wall), new T.Mesh(paint.geometry, plain)]
    // Dirty enough that nobody expects to see himself in it.
    const glass = new T.Mesh(part('glass').geometry, litByLamp(new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false })))
    still.push(glass)
    for (const mesh of still) mesh.position.y = ground
    // Every other one is turned round, so neighbours do not match.
    const posts = many(pillar.geometry, wall, pillars, (x, i, spot) => {
      spot.position.set(x, ground, 19)
      spot.rotation.y = i % 2 * Math.PI
    })
    const cloth = [false, true].map(ragged => {
      const some = awnings.filter(({ torn }) => torn === ragged)
      // The torn ones are turned so that both the park and the street see one.
      const mesh = many(part(ragged ? 'torn' : 'awning').geometry, plain, some, ({ x }, i, spot) => {
        spot.position.set(x, 3.52, 19)
        spot.rotation.y = (i + Number(ragged)) % 2 * Math.PI
      })
      some.forEach(({ tone }, i) => mesh.setColorAt(i, new T.Color(tone)))
      return mesh
    })
    const all = [...still, posts, ...cloth]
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
    // A raincoat thrown over the one beside the piece. It starts out behind the
    // middle, and whoever pushes the deck brings it round.
    // Darker on the inside, which shows where an edge turns over.
    const coat = new T.Group()
    for (const [side, colour] of [[T.FrontSide, 0xffffff], [T.BackSide, 0x47433a]] as const) {
      const cloth = painted(part('coat'))
      cloth.side = side
      cloth.color.set(colour)
      coat.add(new T.Mesh(part('coat').geometry, cloth))
    }
    horses.getMatrixAt(ridden, coat.matrix)
    coat.matrix.decompose(coat.position, coat.quaternion, coat.scale)
    const all = [...['round', 'roof'].map(name => new T.Mesh(part(name).geometry, painted(part(name)))), horses, coat]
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

  private station(part: (name: string) => Made) {
    const iron = new T.Mesh(part('iron').geometry, steel())
    const train = many(part('car').geometry, painted(part('car')), cars, (x, _, spot) => spot.position.set(x, deck, climbZ))
    this.scene.add(iron, train)
    return [iron, train]
  }

  private house(part: (name: string) => Made) {
    const cloth = litByLamp(new T.MeshLambertMaterial({ vertexColors: true }))
    const still = [new T.Mesh(part('mask').geometry, painted(part('mask'))),
      new T.Mesh(part('iron').geometry, steel()), new T.Mesh(part('cloth').geometry, cloth)]
    this.scene.add(...still)
    return still
  }

  private paperfolk(part: (name: string) => Made) {
    const all = dressPaper(part, painted)
    this.scene.add(all)
    return [all]
  }

  private warders(part: (name: string) => Made) {
    const skin = painted(part('judge')), judge = new T.Mesh(part('judge').geometry, skin)
    judge.position.set(60, 0, 16.62)
    this.scene.add(judge, dressWardens(part, painted(part('ox'))))
    // The arms belong to judge.ts. The second is the left one, so it is turned over.
    const limbs = this.rides.house.limbs.flatMap((arm, side) => arm.map((joint, i) => {
      const limb = new T.Mesh(part(['upper', 'lower', 'fingers'][i]).geometry, skin)
      limb.scale.x = side ? -1 : 1
      joint.add(limb)
      return limb
    }))
    return [judge, ...atTurn.children, ...limbs]
  }

  private office(part: (name: string) => Made) {
    const put = (name: string, x: number, y: number, z: number) => {
      const thing = new T.Mesh(part(name).geometry, painted(part(name)))
      thing.position.set(x, y, z)
      return thing
    }
    const still = [put('desk', 22.7, 0, 18.4), put('cabinet', cabinet.x, 0, cabinet.z),
      new T.Mesh(part('iron').geometry, steel())]
    this.scene.add(...still)
    // Slides with everything else in drawer.ts.
    const drawer = put('drawer', 0, 0, 0)
    this.rides.office.box.add(drawer)
    return [...still, drawer]
  }

  private forest(part: (name: string) => Made) {
    const all = dressForest(part)
    this.scene.add(...all)
    return all
  }

  private raceway(part: (name: string) => Made) {
    const all = dressRaceway(part, steel())
    this.scene.add(...all)
    return all
  }

  private wheel(part: (name: string) => Made) {
    return this.rides.wheel.dress(part, steel())
  }

  private torch(part: (name: string) => Made) {
    const torch = part('torch'), { map, normalMap, normalScale } = torch.material
    const barrel = new T.Mesh(torch.geometry, new T.MeshLambertMaterial({ map, normalMap, normalScale, vertexColors: true }))
    this.rides.torch.torch.add(barrel)
    return [barrel]
  }

  // False brings the plain blocks back, to compare the two.
  // Grass tufts and some of the far trees are the first to go on a slow machine.
  private few = false
  sparse(few: boolean) {
    if (few === this.few) return
    this.few = few
    this.show(this.wanted)
  }

  show(on: boolean) {
    this.wanted = on
    for (const { plain, blocks, finished } of this.sets) {
      for (const mesh of finished) mesh.visible = on && !(this.few && ['tuft', 'spare'].includes(mesh.name))
      for (const block of blocks) block.visible = !on
      for (const mark of plain) {
        mark.hidden = on
        mark.mesh.setMatrixAt(mark.index, on ? none : mark.matrix)
        mark.mesh.instanceMatrix.needsUpdate = true
      }
    }
    // A batch with nothing left to show is not drawn at all.
    const left = new Map<T.InstancedMesh, number>()
    for (const { mesh, hidden } of this.marks) if (hidden) left.set(mesh, (left.get(mesh) ?? mesh.count) - 1)
    for (const { mesh } of this.marks) mesh.visible = left.get(mesh) !== 0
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

// Painted steel with nothing but a colour of its own. The wear comes from ground.glb.
function steel() {
  return litByLamp(new T.MeshLambertMaterial({ vertexColors: true }), true)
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
