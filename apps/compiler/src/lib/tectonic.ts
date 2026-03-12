import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

export type TectonicResult =
  | { ok: true; pdf: Buffer }
  | { ok: false; error: 'compilation_failed'; log: string }
  | { ok: false; error: 'read_failed'; log: string }
  | { ok: false; error: 'timeout' }
  | { ok: false; error: 'spawn_failed'; log: string }

export async function compileTex(
  source: string,
  timeoutMs: number,
): Promise<TectonicResult> {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'willowtex-'))

  try {
    const inputPath = path.join(tmpDir, 'input.tex')
    await fs.writeFile(inputPath, source, 'utf8')

    const tectonicBin = process.env['WILLOWTEX_COMPILER_TECTONIC_BIN'] ?? 'tectonic'

    const result = await new Promise<TectonicResult>((resolve) => {
      let timedOut = false

      const child = spawn(tectonicBin, ['input.tex'], {
        cwd: tmpDir,
      })

      const timer = setTimeout(() => {
        timedOut = true
        child.kill('SIGKILL')
      }, timeoutMs)

      const stderr: string[] = []

      child.stdout.on('data', (_chunk: Buffer) => {})
      child.stderr.on('data', (chunk: Buffer) => stderr.push(chunk.toString('utf8')))

      child.on('close', (code) => {
        clearTimeout(timer)
        if (timedOut) {
          resolve({ ok: false, error: 'timeout' as const })
          return
        }
        if (code === 0) {
          const outputPath = path.join(tmpDir, 'input.pdf')
          fs.readFile(outputPath)
            .then((pdf) => resolve({ ok: true, pdf }))
            .catch((err) => resolve({ ok: false, error: 'read_failed' as const, log: String(err) }))
        } else {
          resolve({ ok: false, error: 'compilation_failed' as const, log: stderr.join('') })
        }
      })

      child.on('error', (err) => {
        clearTimeout(timer)
        resolve({ ok: false, error: 'spawn_failed' as const, log: err.message })
      })
    })

    return result
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true })
  }
}
