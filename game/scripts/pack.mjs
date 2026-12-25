// Puts a checked build, a way to start it and the list of what to try into one
// zip under release/. Nothing is sent anywhere.
import { execFileSync } from 'node:child_process'
import { chmodSync, cpSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url)), project = join(root, '..')
execFileSync(process.execPath, [join(root, 'scripts/check.mjs'), 'dist'], { stdio: 'inherit' })
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const name = `kadori-${version}`, release = join(project, 'release'), folder = join(release, name)
rmSync(folder, { recursive: true, force: true })
rmSync(folder + '.zip', { force: true })
mkdirSync(folder, { recursive: true })
cpSync(join(root, 'dist'), join(folder, 'game'), { recursive: true })
cpSync(join(project, 'docs/hands-on.md'), join(folder, '親驗清單.md'))
for (const name of ['playtest.md', 'playtest-sheet.md']) cpSync(join(project, 'docs', name), join(folder, name))
const start = join(folder, '開始測試.command')
writeFileSync(start, `#!/bin/bash
# 只提供 game 資料夾。關掉這個視窗就停止。
cd "$(dirname "$0")/game" || exit 1
ip=$(ipconfig getifaddr en0 || ipconfig getifaddr en1)
echo "卡哆里 ${version}"
echo "這台電腦：http://localhost:8060/"
[ -n "$ip" ] && echo "同一個 Wi-Fi 的手機或 Windows：http://$ip:8060/"
echo "測完請關掉這個視窗。"
(sleep 1; open "http://localhost:8060/") &
exec python3 -m http.server 8060
`)
chmodSync(start, 0o755)
execFileSync('zip', ['-qrX', name + '.zip', name], { cwd: release })
console.log(`測試包 release/${name}.zip`, (statSync(folder + '.zip').size / 1e6).toFixed(1) + ' MB')
