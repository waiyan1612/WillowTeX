import { useState, useRef, useCallback } from 'react'

interface CompileState {
  pdfUrl: string | null
  error: string | null
  isCompiling: boolean
}

export function useCompile(getSource: () => string) {
  const [state, setState] = useState<CompileState>({
    pdfUrl: null,
    error: null,
    isCompiling: false,
  })
  const prevUrlRef = useRef<string | null>(null)

  const compile = useCallback(async () => {
    setState(s => ({ ...s, isCompiling: true, error: null }))

    try {
      const base = (import.meta.env['WILLOWTEX_WEB_COMPILER_URL'] as string | undefined) ?? '/compiler'
      const res = await fetch(`${base}/compile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source: getSource() }),
      })

      if (res.ok) {
        const blob = await res.blob()
        if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current)
        const url = URL.createObjectURL(blob)
        prevUrlRef.current = url
        setState({ pdfUrl: url, error: null, isCompiling: false })
      } else if (res.status === 422) {
        const body = await res.json() as { error: string; log: string }
        setState(s => ({ ...s, pdfUrl: s.pdfUrl, error: body.log, isCompiling: false }))
      } else if (res.status === 408) {
        setState(s => ({ ...s, error: 'Compilation timed out. Try simplifying your document.', isCompiling: false }))
      } else {
        setState(s => ({ ...s, error: `Compilation failed (${res.status})`, isCompiling: false }))
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error'
      setState(s => ({ ...s, error: `Could not reach compile service: ${msg}`, isCompiling: false }))
    }
  }, [getSource])

  return { ...state, compile }
}
