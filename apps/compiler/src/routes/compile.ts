import { Router, Request, Response } from 'express'
import { compileTex } from '../lib/tectonic.js'

interface CompileRequest { source: string; format?: 'pdf' | 'dvi' }
import { COMPILE_TIMEOUT_MS } from '../config.js'

const router = Router()

router.post('/compile', async (req: Request, res: Response) => {
  const { source, format } = req.body as CompileRequest

  if (typeof source !== 'string' || source.trim() === '') {
    res.status(400).json({ error: 'source is required' })
    return
  }

  if (format && format !== 'pdf') {
    res.status(501).json({ error: 'Only pdf format is currently supported' })
    return
  }

  try {
    const result = await compileTex(source, COMPILE_TIMEOUT_MS)

    if (result.ok) {
      res.setHeader('Content-Type', 'application/pdf').send(result.pdf)
      return
    }

    if (result.error === 'timeout') {
      res.status(408).json({ error: 'timeout' })
      return
    }

    // compilation_failed, read_failed, or spawn_failed
    res.status(422).json({ error: result.error, log: result.log })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    res.status(500).json({ error: 'internal_error', log: message })
  }
})

export default router
