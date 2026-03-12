import { pino } from 'pino'

const logger = pino()

const rawTimeout = process.env['WILLOWTEX_COMPILER_MAX_COMPILE_TIMEOUT_MS']
export const COMPILE_TIMEOUT_MS = rawTimeout ? parseInt(rawTimeout, 10) : 30_000

if (isNaN(COMPILE_TIMEOUT_MS) || COMPILE_TIMEOUT_MS < 1000) {
  logger.error({ raw: rawTimeout }, 'Invalid WILLOWTEX_COMPILER_MAX_COMPILE_TIMEOUT_MS — must be a number >= 1000')
  process.exit(1)
}
