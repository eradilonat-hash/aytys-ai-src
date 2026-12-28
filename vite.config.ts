import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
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

/** Құрастыру біткен соң желісіз жұмысқа қажет файлдардың тізімін sw.js-ке жазады. */
const offline = (outDir: string): Plugin => ({
  name: 'offline',
  apply: 'build',
  closeBundle() {
    if (!existsSync(join(outDir, 'index.html'))) return
    const files = readdirSync(outDir, { recursive: true, withFileTypes: true })
      .filter((f) => f.isFile())
      .map((f) => join(f.parentPath, f.name).slice(outDir.length + 1).replaceAll('\\', '/'))
      // Ескі .woff көшірмелері қажет емес: PWA қолдайтын браузердің бәрі woff2 оқиды.
      .filter((f) => !['sw.js', '_redirects', '404.html'].includes(f) && !f.endsWith('.woff'))
      .sort()
    const hash = createHash('sha256')
    for (const f of files) hash.update(f).update(readFileSync(join(outDir, f)))
    const list = files.map((f) => (f === 'index.html' ? './' : `./${f}`))
    writeFileSync(join(outDir, 'sw.js'), readFileSync('scripts/sw.js', 'utf8').replace("'aytys-__VERSION__'", `'aytys-${hash.digest('hex').slice(0, 12)}'`).replace('= __FILES__', `= ${JSON.stringify(list)}`))
  },
})

// `--mode single` пакует весь сайт в один HTML, который открывается двойным кликом.
export default defineConfig(({ mode }) => {
  const single = mode === 'single'
  return {
    base: single ? './' : '/',
    plugins: [react(), tailwindcss(), aqynApi(), ...(single ? [viteSingleFile()] : []), offline(single ? 'dist-single' : 'dist')],
    build: {
      outDir: single ? 'dist-single' : 'dist',
      chunkSizeWarningLimit: 900,
      ...(single ? { assetsInlineLimit: 100_000_000 } : {}),
    },
  }
})
