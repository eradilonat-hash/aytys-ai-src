import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'
import { BENCH_ROUTE, handleBench } from './benchmark.service.ts'
import { env } from './env.ts'
import { handleAqyn, ROUTE } from './handler.ts'
import { getPoet } from './provider.ts'
import { handleVoice, VOICE_ROUTE } from './voice.service.ts'

/** Готовый сайт из dist/ и API акына на одном адресе. */
const DIST = resolve('dist')
const PORT = Number(env('PORT')) || 3000
const HOST = env('HOST') || '127.0.0.1'
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml', '.png': 'image/png',
}

function resolveFile(pathname: string) {
  const file = resolve(join(DIST, pathname))
  const inside = file.startsWith(DIST + sep)
  return inside && existsSync(file) && statSync(file).isFile() ? file : null
}

const server = createServer((req, res) => {
  let pathname: string
  try {
    pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname)
  } catch {
    res.writeHead(400).end()
    return
  }
  if (pathname === ROUTE || pathname === `${ROUTE}/judge`) return void handleAqyn(req, res)

  if (pathname === VOICE_ROUTE) return void handleVoice(req, res)

  if (pathname.startsWith(BENCH_ROUTE)) return void handleBench(req, res)

  const file = resolveFile(pathname)
  if (!file && extname(pathname)) return void res.writeHead(404).end()
  const target = file ?? join(DIST, 'index.html')
  res.writeHead(200, {
    'Content-Type': TYPES[extname(target)] ?? 'application/octet-stream',
    'Cache-Control': pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
  })
  createReadStream(target).pipe(res)
})

if (!existsSync(join(DIST, 'index.html'))) {
  console.error('Нет папки dist. Сначала выполните: npm run build')
  process.exit(1)
}
server.listen(PORT, HOST, () => {
  console.log(`AYTYS AI: http://localhost:${PORT}`)
  console.log(getPoet() ? `ИИ подключён: ${getPoet()?.name}.` : 'Демо-режим, акын отвечает готовыми стихами. Настройки ИИ в .env.')
})
