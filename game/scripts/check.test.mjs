import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('發布檢查接受正確版本並拒絕混版、缺檔、缺授權及未核准內容', t => {
  const root = mkdtempSync(join(tmpdir(), 'kadori-test-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  mkdirSync(join(root, 'scripts'))
  mkdirSync(join(root, 'dist/assets'), { recursive: true })
  copyFileSync(new URL('check.mjs', import.meta.url), join(root, 'scripts/check.mjs'))
  const write = (path, text) => writeFileSync(join(root, path), text)
  function check(error) {
    const result = spawnSync(process.execPath, ['scripts/check.mjs', 'dist'], { cwd: root, encoding: 'utf8' })
    assert.equal(result.status, error ? 1 : 0, result.stderr)
    if (error) assert.match(result.stderr, error)
  }

  const pkg = { name: 'fixture', version: '1.0.0' }
  const lock = version => write('package-lock.json', JSON.stringify({ ...pkg, packages: { '': { ...pkg, version } } }))
  write('package.json', JSON.stringify(pkg))
  lock('1.0.1')
  check(/鎖定檔/)
  lock(pkg.version)
  check(/缺少素材/)
  for (const name of ['ground', 'surfaces', 'entrance']) write(`dist/assets/${name}.glb`, 'glTF')
  check(/缺少素材 assets\/carousel/)
  for (const name of ['carousel', 'cups', 'octopus', 'station', 'house', 'paperfolk', 'warders', 'office', 'garden', 'torch', 'wheel', 'raceway', 'forest']) write(`dist/assets/${name}.glb`, 'glTF')
  check(/缺少素材 assets\/portrait/)
  write('dist/assets/portrait.jpg', 'JFIF')
  check(/缺少素材 assets\/print/)
  for (const name of ['print.woff2', 'brush.woff2', 'fonts.txt']) write(`dist/assets/${name}`, 'wOF2')
  check(/缺少素材 assets\/news/)
  write('dist/assets/news.jpg', 'JFIF')
  check(/缺少素材 assets\/effects/)
  for (const name of ['effects', 'wind', 'frogs', 'insects', 'leaves', 'swing', 'birds', 'fair', 'laugh']) write(`dist/assets/${name}.mp3`, 'ID3')
  check(/授權聲明/)
  write('dist/licenses.txt', 'three - 1.0.0 (MIT)')
  check(/授權聲明/)
  write('dist/licenses.txt', 'Copyright three.js authors. Permission is hereby granted')
  write('dist/index.html', '<script src="./assets/index-test.js"></script>')
  check(/入口腳本/)
  const script = 'dist/assets/index-test.js'
  write(script, 'const v="1.0.01"')
  check(/缺少版本/)
  write(script, 'const v="1.0.0", photo="data:image/png;base64,AA=="')
  check(/內嵌圖片/)
  write(script, 'const v="1.0.0"')
  check()
  for (const file of ['photo.jpg', 'park.blend', 'main.ts', 'index.js.map', 'other.glb', 'other.mp3']) {
    const path = 'dist/assets/' + file
    write(path, 'test')
    check(/未核准/)
    rmSync(join(root, path))
  }
})
