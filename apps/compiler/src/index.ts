import express from 'express'
import cors from 'cors'
import { pino } from 'pino'
import { pinoHttp } from 'pino-http'
import { readdir, stat, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import compileRouter from './routes/compile.js'
import healthRouter from './routes/health.js'
import './config.js'

const logger = pino()

async function sweepStaleTempDirs(): Promise<void> {
  const tmpDir = os.tmpdir()
  const entries = await readdir(tmpDir).catch(() => [])
  const oneHourAgo = Date.now() - 60 * 60 * 1000
  await Promise.all(
    entries
      .filter(e => e.startsWith('willowtex-'))
      .map(async e => {
        const fullPath = path.join(tmpDir, e)
        const s = await stat(fullPath).catch(() => null)
        if (s && s.mtimeMs < oneHourAgo) {
          await rm(fullPath, { recursive: true, force: true }).catch(() => {})
          logger.info({ path: fullPath }, 'swept stale temp dir')
        }
      })
  )
}

const app = express()
app.use(cors())
app.use(express.json({ limit: '10mb' }))
app.use(pinoHttp({ logger }))
app.use('/', healthRouter)
app.use('/', compileRouter)

const port = parseInt(process.env['WILLOWTEX_COMPILER_PORT'] ?? '3001')

await sweepStaleTempDirs()
const server = app.listen(port, () => logger.info({ port }, 'compiler started'))

// Graceful shutdown
process.on('SIGTERM', () => server.close())
process.on('SIGINT', () => server.close())
