import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { BENCH_ROUTE, handleBench } from './server/benchmark.service.ts'
import { handleAqyn, ROUTE } from './server/handler.ts'
import { handleVoice, VOICE_ROUTE } from './server/voice.service.ts'

/** В разработке API акына отвечает на том же адресе, что и сайт. */
const aqynApi = (): Plugin => ({
  name: 'aqyn-api',
  configureServer(server) {
    server.middlewares.use(ROUTE, (req, res) => void handleAqyn(req, res))
    server.middlewares.use(BENCH_ROUTE, (req, res) => void handleBench(req, res))
    server.middlewares.use(VOICE_ROUTE, (req, res) => void handleVoice(req, res))
  },
})

// `--mode single` пакует весь сайт в один HTML, который открывается двойным кликом.
export default defineConfig(({ mode }) => {
  const single = mode === 'single'
  return {
    base: single ? './' : '/',
    plugins: [react(), tailwindcss(), aqynApi(), ...(single ? [viteSingleFile()] : [])],
    build: {
      outDir: single ? 'dist-single' : 'dist',
      chunkSizeWarningLimit: 900,
      ...(single ? { assetsInlineLimit: 100_000_000 } : {}),
    },
  }
})
