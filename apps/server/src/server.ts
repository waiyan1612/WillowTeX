/**
 * Sync Server — y-redis WebSocket server + REST API
 *
 * Architecture note: @y/redis uses uWebSockets.js (uws) as its server, which
 * is not compatible with Node.js http.Server / Express sharing a port.
 * We therefore use a single uws app for BOTH the Yjs WebSocket endpoint and
 * the REST API HTTP routes, bypassing Express.
 *
 * Endpoints served on PORT (default 1234):
 *   WS  /sync/:docId  — Yjs CRDT sync (y-redis)
 *   GET /health       — Health check
 *   GET /docs         — List documents
 *   POST /docs        — Create document
 *   GET /docs/:docId  — Get document
 *   DELETE /docs/:docId — Delete document
 */

import * as uws from 'uws'
import pino from 'pino'
import { config } from './config.js'
import { bridgeLib0Env, createStore } from './lib/yhub.js'
import { registerHealthRoute } from './routes/health.js'
import { registerDocumentsRoutes } from './routes/documents.js'

const log = pino({ level: 'info' })

async function main(): Promise<void> {
  bridgeLib0Env()
  const { registerYWebsocketServer } = await import('@y/redis')

  const store = await createStore()
  log.info({ bucket: config.s3.bucket }, 'S3 storage ready')

  // ── uWebSockets.js app ───────────────────────────────────────────────────
  const app = uws.App({})

  // ── HTTP routes (health + REST API) ─────────────────────────────────────
  // OPTIONS preflight for CORS — must be registered before other routes
  app.options('/*', (res) => {
    res.cork(() => {
      res
        .writeStatus('204 No Content')
        .writeHeader('Access-Control-Allow-Origin', '*')
        .writeHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS')
        .writeHeader('Access-Control-Allow-Headers', 'Content-Type')
        .end()
    })
  })

  registerHealthRoute(app)
  registerDocumentsRoutes(app)

  // ── Yjs WebSocket endpoint (/sync/:docId) ────────────────────────────────
  // We use registerYWebsocketServer (lower-level than createYWebsocketServer)
  // so we can supply our own uws app and add HTTP routes to it.
  //
  // Auth: WillowTeX MVP does not implement JWT-based access control.
  // checkAuth grants every connection read-write access and extracts the
  // room name from the URL parameter.
  await registerYWebsocketServer(
    app,
    '/sync/:room',
    store,
    async (req: uws.HttpRequest) => {
      const room = req.getParameter(0) ?? ''
      return { hasWriteAccess: true, room, userid: 'anonymous' }
    },
    { redisPrefix: 'y' },
  )

  // ── Start listening ──────────────────────────────────────────────────────
  await new Promise<void>((resolve, reject) => {
    app.listen(config.webSocketPort, (token) => {
      if (token) {
        log.info({ port: config.webSocketPort }, 'Sync server listening')
        resolve()
      } else {
        reject(new Error(`Failed to listen on port ${config.webSocketPort}`))
      }
    })
  })

  // ── Graceful shutdown ────────────────────────────────────────────────────
  const shutdown = (): void => {
    log.info('Shutting down sync server')
    app.close()
    process.exit(0)
  }
  process.on('SIGTERM', shutdown)
  process.on('SIGINT', shutdown)
}

main().catch((err) => {
  console.error('Fatal error in sync server:', err)
  process.exit(1)
})
