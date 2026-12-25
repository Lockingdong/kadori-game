import { defineConfig } from 'vite'

// The licences of every bundled package ship beside the game. Plain text, so any browser opens it.
export default defineConfig({ build: { license: { fileName: 'licenses.txt' } } })
