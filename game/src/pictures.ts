import * as T from 'three'

// Half as wide and high takes a quarter of the memory. Anything this small
// already is left alone.
const least = 256

// Every picture on a loaded model, always in the same order for the same file.
export function picturesOf(root: T.Object3D) {
  const all = new Set<T.Texture>()
  root.traverse(object => {
    if (!(object instanceof T.Mesh)) return
    for (const material of [object.material].flat())
      for (const value of Object.values(material)) if (value instanceof T.Texture) all.add(value)
  })
  return [...all]
}

// Pictures can share what they show, so each source is done only once.
export async function halve(pictures: T.Texture[]) {
  for (const source of new Set(pictures.map(({ source }) => source))) {
    const whole = source.data as ImageBitmap | HTMLImageElement
    if (Math.max(whole.width, whole.height) <= least) continue
    const face = document.createElement('canvas')
    face.width = Math.ceil(whole.width / 2)
    face.height = Math.ceil(whole.height / 2)
    face.getContext('2d')!.drawImage(whole, 0, 0, face.width, face.height)
    // A bitmap does not count towards what Safari allows for canvases.
    source.data = await createImageBitmap(face)
    face.width = face.height = 0
    if ('close' in whole) whole.close()
  }
  renew(pictures)
}

export function replace(pictures: T.Texture[], others: T.Texture[]) {
  pictures.forEach((picture, i) => {
    const old = picture.source.data
    if (old === others[i].source.data) return
    picture.source.data = others[i].source.data
    if (old instanceof ImageBitmap) old.close()
  })
  renew(pictures)
}

// The size of a picture is fixed once it is on the graphics card.
function renew(pictures: T.Texture[]) {
  for (const picture of pictures) {
    picture.dispose()
    picture.needsUpdate = true
  }
}
