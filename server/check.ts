import { countSyllables } from '../src/engine/kazakh-phonetics.ts'
import { composeReply } from './aytys-engine.service.ts'
import { getPoet } from './provider.ts'

/** npm run check:ai: один настоящий ответ акына, чтобы проверить ключ. */
const poet = getPoet()
if (!poet) {
  console.error('ИИ отключён: в .env нет ключа или стоит AQYN_PROVIDER=demo.')
  process.exit(1)
}
const human = ['Сәлем ал, темір ақын, келдім міне,', 'Сенемін бабам берген өлеңіме.', 'Есебің мықты шығар, бірақ сенің', 'Жете ме қуатың бір жүрегіме?']
const started = Date.now()
try {
  const { lines, quality, calls } = await composeReply(poet, {
    settings: { level: 'medium', style: 'traditional', rounds: 3 },
    topic: '', topicChanged: false, round: 1, history: [{ side: 'human', lines: human }],
  })
  const seconds = ((Date.now() - started) / 1000).toFixed(1)
  console.log(`\n${lines.map((line) => `${line}  [${countSyllables(line)}]`).join('\n')}\n\nРаботает: ${poet.name}, ответ за ${seconds} с. В скобках число слогов.\nФорма: ${quality.score} из 100, обращений к модели: ${calls}.${quality.issues.length ? `\n${quality.issues.map((i) => i.text).join('\n')}` : ''}`)
} catch (error) {
  console.error('Ответ не получен:', error instanceof Error ? error.message : error)
  process.exitCode = 1
}
