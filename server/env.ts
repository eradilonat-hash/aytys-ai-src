import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'

/**
 * Настройка из окружения или из файла .env в корне проекта.
 * Файл читается при каждом обращении: вписанный ключ работает без перезапуска.
 */
export function env(name: string): string {
  if (process.env[name]) return process.env[name]
  try {
    return parseEnv(readFileSync(process.env.AQYN_ENV_FILE || '.env', 'utf8'))[name]?.trim() ?? ''
  } catch {
    return ''
  }
}
