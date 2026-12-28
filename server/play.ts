import { spawn, type ChildProcess } from 'node:child_process'

/**
 * npm run play: сайт вместе с быстрой локальной моделью. Запускает отдельный экземпляр Ollama,
 * который пишет четыре варианта строки одновременно. Обычный Ollama и его настройки не меняются.
 */
const url = 'http://127.0.0.1:11435'
const answers = () => fetch(url, { signal: AbortSignal.timeout(1000) }).then((r) => r.ok, () => false)
const children: ChildProcess[] = []
const stop = (code = 0) => {
  for (const child of children) child.kill()
  process.exit(code)
}
process.on('SIGINT', () => stop())
process.on('SIGTERM', () => stop())

if (!(await answers())) {
  const ollama = spawn('ollama', ['serve'], { env: { ...process.env, OLLAMA_HOST: '127.0.0.1:11435', OLLAMA_NUM_PARALLEL: '4' }, stdio: 'ignore' })
  ollama.on('error', () => {
    console.error('Программа Ollama не найдена. Установите её с ollama.com и повторите.')
    stop(1)
  })
  children.push(ollama)
  for (let i = 0; i < 40 && !(await answers()); i++) await new Promise((done) => setTimeout(done, 500))
  if (!(await answers())) {
    console.error('Ollama не запустилась за 20 секунд.')
    stop(1)
  }
}
const site = spawn(process.execPath, ['node_modules/vite/bin/vite.js', ...process.argv.slice(2)], {
  env: { ...process.env, AQYN_PROVIDER: 'local', OLLAMA_URL: url, OLLAMA_PARALLEL: '4' }, stdio: 'inherit',
})
children.push(site)
site.on('exit', (code) => stop(code ?? 0))
