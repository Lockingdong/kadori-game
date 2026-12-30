import { defineConfig } from 'vite'

// Relative paths, so the same build runs at a site root and under GitHub Pages' /kadori-game/.
// The licences of every bundled package ship beside the game. Plain text, so any browser opens it.
export default defineConfig({ base: './', build: { license: { fileName: 'licenses.txt' } } })
