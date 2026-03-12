import { useEffect, useRef } from 'react'
import { EditorState } from '@codemirror/state'
import { EditorView, basicSetup } from 'codemirror'
import { StreamLanguage } from '@codemirror/language'
import { stex } from '@codemirror/legacy-modes/mode/stex'
import { yCollab } from 'y-codemirror.next'
import type { Awareness } from 'y-protocols/awareness'
import type * as Y from 'yjs'

interface EditorProps {
  ytext: Y.Text
  awareness: Awareness | null
}

export function Editor({ ytext, awareness }: EditorProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView | null>(null)

  useEffect(() => {
    if (!containerRef.current) return

    const extensions = [
      basicSetup,
      StreamLanguage.define(stex),
      EditorView.theme({
        '&': { height: '100%' },
        '.cm-scroller': { overflow: 'auto', fontFamily: '"Fira Code", "Cascadia Code", monospace' },
      }),
    ]

    if (awareness) {
      extensions.push(yCollab(ytext, awareness))
    }

    const state = EditorState.create({
      doc: ytext.toString(),
      extensions,
    })

    viewRef.current = new EditorView({ state, parent: containerRef.current })

    return () => {
      viewRef.current?.destroy()
      viewRef.current = null
    }
  }, [ytext, awareness])

  return <div ref={containerRef} style={{ height: '100%', overflow: 'hidden' }} />
}
