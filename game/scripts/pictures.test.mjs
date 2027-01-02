import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const entry = 'pictures-entry'
const [{ output }] = await build({
  configFile: false, logLevel: 'error',
  build: { write: false, minify: false, lib: { entry, formats: ['es'], fileName: 'pictures' } },
  plugins: [{
    name: 'pictures',
    resolveId: id => id.endsWith(entry) ? '\0' + entry : undefined,
    load: id => id === '\0' + entry ? `
      export { Group, Mesh, BufferGeometry, MeshStandardMaterial, Texture } from 'three'
      export * from ${JSON.stringify(fileURLToPath(new URL('../src/pictures.ts', import.meta.url)))}` : undefined,
  }],
})
const { Group, Mesh, BufferGeometry, MeshStandardMaterial, Texture, picturesOf, halve, replace } =
  await import('data:text/javascript;base64,' + Buffer.from(output[0].code).toString('base64'))

class Bitmap {
  closed = false
  constructor(width, height) { Object.assign(this, { width, height }) }
  close() { this.closed = true }
}
globalThis.ImageBitmap = Bitmap
globalThis.createImageBitmap = async ({ width, height }) => new Bitmap(width, height)
globalThis.document = { createElement: () => ({ getContext: () => ({ drawImage() {} }) }) }

function model() {
  const map = new Texture(new Bitmap(1024, 1024)), normalMap = new Texture(new Bitmap(256, 256))
  const root = new Group()
  // Two parts share one picture, and a copy shares what the first one shows.
  root.add(new Mesh(new BufferGeometry(), new MeshStandardMaterial({ map, normalMap })),
    new Mesh(new BufferGeometry(), new MeshStandardMaterial({ map: map.clone(), normalMap })))
  return root
}
const sizes = all => all.map(({ image }) => image.width)

test('貼圖：低畫質長寬減半一次、小圖不動，換回時是原尺寸', async () => {
  const pictures = picturesOf(model()), whole = pictures[0].image
  let freed = 0
  for (const picture of pictures) picture.addEventListener('dispose', () => freed++)
  assert.deepEqual(sizes(pictures), [1024, 256, 1024])
  await halve(pictures)
  assert.deepEqual(sizes(pictures), [512, 256, 512])
  assert.ok(whole.closed, '原圖沒有釋放')
  assert.equal(freed, 3, '顯示卡上的舊圖沒有釋放')
  const half = pictures[0].image, fresh = picturesOf(model())
  replace(pictures, fresh)
  assert.deepEqual(sizes(pictures), [1024, 256, 1024])
  assert.ok(half.closed && !pictures[0].image.closed && !pictures[2].image.closed)
})
