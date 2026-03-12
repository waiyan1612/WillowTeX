import type { TemplatedApp } from 'uws'

/**
 * Registers GET /health on the given uWebSockets.js app.
 */
export function registerHealthRoute(app: TemplatedApp): void {
  app.get('/health', (res, _req) => {
    res.cork(() => {
      res
        .writeHeader('Content-Type', 'application/json')
        .end(JSON.stringify({ status: 'ok' }))
    })
  })
}
