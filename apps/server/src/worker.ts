/**
 * y-redis Worker — reads from Redis streams and persists Yjs updates to MinIO.
 *
 * Runs as a separate process / container (sync-worker in docker-compose).
 * Uses the same S3 storage backend as the server.
 */

import pino from 'pino'
import { bridgeLib0Env, createStore } from './lib/yhub.js'

const log = pino({ level: 'info' })

async function main(): Promise<void> {
  bridgeLib0Env()
  const { createWorker } = await import('@y/redis')

  log.info('Starting y-redis worker')
  const store = await createStore()

  // createWorker creates an Api client, connects to Redis, and starts the
  // persistent consume loop. The Worker runs until client._destroyed = true.
  const worker = await createWorker(store, 'y', {})

  log.info('y-redis worker running')

  // Graceful shutdown: destroy the Api client which stops the consume loop
  const shutdown = (): void => {
    log.info('Shutting down y-redis worker')
    void worker.client.destroy()
      .then(() => process.exit(0))
      .catch((err: unknown) => {
        log.error({ err }, 'Worker shutdown error')
        process.exit(1)
      })
  }
  process.on('SIGTERM', shutdown)
  process.on('SIGINT', shutdown)
}

main().catch((err) => {
  console.error('Fatal error in y-redis worker:', err)
  process.exit(1)
})
