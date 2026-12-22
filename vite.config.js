import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), ...(mode === 'single' ? [viteSingleFile()] : [])],
  // com `npm run dev:api` ligado, o site em desenvolvimento usa a API local
  server: { proxy: { '/api': 'http://localhost:8787' } },
  build: { outDir: mode === 'single' ? 'dist-arquivo-unico' : 'dist', chunkSizeWarningLimit: 1500 },
}))
