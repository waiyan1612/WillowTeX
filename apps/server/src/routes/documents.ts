import type { TemplatedApp, HttpResponse, HttpRequest } from 'uws'
import * as db from '../db/documents.js'

interface CreateDocumentRequest { name?: string }

// ── helpers ────────────────────────────────────────────────────────────────────

const MAX_BODY_BYTES = 4096 // 4KB is ample for document metadata

function readBody(res: HttpResponse): Promise<string> {
  return new Promise((resolve, reject) => {
    let buffer = ''
    let size = 0
    res.onData((chunk, isLast) => {
      size += chunk.byteLength
      if (size > MAX_BODY_BYTES) {
        reject(new Error('Request body too large'))
        return
      }
      buffer += Buffer.from(chunk).toString()
      if (isLast) resolve(buffer)
    })
    res.onAborted(() => reject(new Error('Request aborted')))
  })
}

function sendJson(res: HttpResponse, data: unknown, status = '200 OK'): void {
  res.cork(() => {
    res
      .writeStatus(status)
      .writeHeader('Content-Type', 'application/json')
      .writeHeader('Access-Control-Allow-Origin', '*')
      .writeHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS')
      .writeHeader('Access-Control-Allow-Headers', 'Content-Type')
      .end(JSON.stringify(data))
  })
}

async function handleAsync(
  res: HttpResponse,
  fn: (safeSend: (data: unknown, status?: string) => void, isAborted: () => boolean) => Promise<void>,
): Promise<void> {
  let aborted = false
  res.onAborted(() => { aborted = true })
  const safeSend = (data: unknown, status = '200 OK'): void => {
    if (!aborted) sendJson(res, data, status)
  }
  const isAborted = (): boolean => aborted
  try {
    await fn(safeSend, isAborted)
  } catch (err: unknown) {
    if (!aborted) {
      const msg = err instanceof Error ? err.message : 'Internal error'
      const status = msg === 'Request body too large' ? '413 Payload Too Large' : '500 Internal Server Error'
      sendJson(res, { error: msg }, status)
    }
  }
}

// ── routes ─────────────────────────────────────────────────────────────────────

/**
 * Registers document CRUD routes on the given uWebSockets.js app.
 *
 *   GET    /docs
 *   POST   /docs
 *   GET    /docs/:docId
 *   DELETE /docs/:docId
 */
export function registerDocumentsRoutes(app: TemplatedApp): void {
  // GET /docs
  app.get('/docs', (res, _req) => {
    void handleAsync(res, async (safeSend) => {
      const docs = await db.listDocuments()
      safeSend(docs)
    })
  })

  // POST /docs
  app.post('/docs', (res, _req: HttpRequest) => {
    void handleAsync(res, async (safeSend) => {
      const raw = await readBody(res)
      let body: CreateDocumentRequest = {}
      try {
        body = raw ? (JSON.parse(raw) as CreateDocumentRequest) : {}
      } catch {
        safeSend({ error: 'Invalid JSON' }, '400 Bad Request')
        return
      }
      const name = typeof body.name === 'string' ? body.name.trim() : 'Untitled'
      if (name.length > 255) {
        safeSend({ error: 'name must be 255 characters or less' }, '400 Bad Request')
        return
      }
      const doc = await db.createDocument(name)
      safeSend(doc, '201 Created')
    })
  })

  // GET /docs/:docId
  app.get('/docs/:docId', (res, req) => {
    const docId = req.getParameter(0) ?? ''
    void handleAsync(res, async (safeSend) => {
      const doc = await db.getDocument(docId)
      if (!doc) {
        safeSend({ error: 'Not found' }, '404 Not Found')
        return
      }
      safeSend(doc)
    })
  })

  // DELETE /docs/:docId
  app.del('/docs/:docId', (res, req) => {
    const docId = req.getParameter(0) ?? ''
    void handleAsync(res, async (safeSend, isAborted) => {
      const deleted = await db.deleteDocument(docId)
      if (!deleted) {
        safeSend({ error: 'Not found' }, '404 Not Found')
        return
      }
      if (!isAborted()) {
        res.cork(() => {
          res.writeStatus('204 No Content').end()
        })
      }
    })
  })
}
