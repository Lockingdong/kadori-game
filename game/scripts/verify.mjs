import { cpSync, existsSync, lstatSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const root = fileURLToPath(new URL('../', import.meta.url))
const work = mkdtempSync(join(tmpdir(), 'kadori-build-'))
try {
  // Include uncommitted build inputs, but never reuse local dependencies or dist.
  for (const name of ['package.json', 'package-lock.json', 'tsconfig.json', 'vite.config.mjs', 'index.html', 'src', 'scripts', 'public']) {
    const source = join(root, name)
    if (name === 'public' && !existsSync(source)) continue
    cpSync(source, join(work, name), {
      recursive: true,
      filter(path) {
        if (lstatSync(path).isSymbolicLink()) throw new Error('不接受符號連結 ' + path)
        return true
      },
    })
  }
  for (const args of [['ci'], ['run', 'build']]) {
    execFileSync(process.execPath, [process.env.npm_execpath, ...args], {
      cwd: work, stdio: 'inherit',
    })
  }
  console.log('乾淨重建通過')
} finally {
  rmSync(work, { recursive: true, force: true })
}
