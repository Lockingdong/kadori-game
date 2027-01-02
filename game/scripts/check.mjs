import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
// Every model, picture and recording shipped with the game. Each has a row in assets/register.csv.
const models = ['ground', 'surfaces', 'entrance', 'carousel', 'cups', 'octopus', 'station', 'house', 'paperfolk', 'warders', 'office', 'garden', 'torch', 'wheel', 'raceway', 'forest'].map(name => `assets/${name}.glb`).concat('assets/portrait.jpg', 'assets/print.woff2', 'assets/brush.woff2', 'assets/fonts.txt', 'assets/news.jpg',
  ['effects', 'wind', 'frogs', 'insects', 'leaves', 'swing', 'birds', 'fair', 'laugh'].map(name => `assets/${name}.mp3`))
const json = name => JSON.parse(readFileSync(join(root, name), 'utf8'))

function checkVersion() {
  const { name, version } = json('package.json')
  const lock = json('package-lock.json')
  if (!version || !/^\d+\.\d+\.\d+(?:-[\w.-]+)?(?:\+[\w.-]+)?$/.test(version)) {
    throw new Error('package.json 版本格式錯誤')
  }
  for (const entry of [lock, lock.packages?.['']]) {
    if (entry?.name !== name || entry?.version !== version) {
      throw new Error(`package-lock.json 與 ${name}@${version} 不一致，請同步鎖定檔`)
    }
  }
  return version
}

function checkDist(version) {
  const dist = join(root, 'dist')
  const files = new Map()
  for (const entry of readdirSync(dist, { recursive: true, withFileTypes: true })) {
    const file = join(entry.parentPath, entry.name)
    if (entry.isDirectory() && file === join(dist, 'assets')) continue
    const path = file.slice(dist.length + 1).replaceAll('\\', '/')
    // Nothing else is standalone media, and there are no source maps.
    if (!entry.isFile() || !(models.includes(path) || path === 'index.html' || path === 'licenses.txt' || /^assets\/index-[\w-]+\.js$/.test(path))) {
      throw new Error(`未核准的發布項目 ${path}`)
    }
    const text = readFileSync(file, 'utf8')
    if (/data:image\/[\w.+-]+[;,]|sourceMappingURL=|(?:references|concept-art)\//i.test(text)) {
      throw new Error(`${path} 含內嵌圖片、開發檔或參考素材路徑`)
    }
    files.set(path, text)
  }
  for (const model of models) if (!files.delete(model)) throw new Error(`發布包缺少素材 ${model}`)
  const licenses = files.get('licenses.txt') ?? ''
  if (!/three\.js authors/.test(licenses) || !/Permission is hereby granted/.test(licenses)) {
    throw new Error('licenses.txt 缺少 three.js 的 MIT 授權聲明，請重新建置')
  }
  const html = files.get('index.html')
  const script = html?.match(/<script\b[^>]*\bsrc="\.\/([^"]+)"/)?.[1]
  const code = files.get(script)
  if (files.size !== 3 || !code || script === 'index.html') {
    throw new Error('發布包須包含 licenses.txt、index.html 與其引用的唯一入口腳本')
  }
  if (!['"', "'", '`'].some(q => code.includes(q + version + q))) {
    throw new Error(`入口腳本缺少版本 ${version}，請重新建置`)
  }
  console.log('發布內容通過', ...files.keys(), ...models)
}

try {
  const version = checkVersion()
  console.log('版本一致', version)
  if (process.argv[2] === 'dist') checkDist(version)
  else if (process.argv[2] !== 'version') throw new Error('請指定 version 或 dist')
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
