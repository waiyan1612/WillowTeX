import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Editor } from '../components/Editor.js'
import { PdfViewer } from '../components/PdfViewer.js'
import { ErrorLog } from '../components/ErrorLog.js'
import { SplitPane } from '../components/SplitPane.js'
import { CollaboratorAvatars } from '../components/CollaboratorAvatars.js'
import { ThemeToggle } from '../components/ThemeToggle.js'
import { useYjs } from '../hooks/useYjs.js'
import { useCompile } from '../hooks/useCompile.js'
import { fetchDocuments } from '../lib/api.js'
import type { DocumentMeta } from '../lib/api.js'

export function EditorPage() {
  const { uuid } = useParams<{ uuid: string }>()
  const [docMeta, setDocMeta] = useState<DocumentMeta | null>(null)
  const { ydoc: _ydoc, ytext, awareness } = useYjs(uuid!)
  const getSource = useCallback(() => ytext.toString(), [ytext])
  const { pdfUrl, error, isCompiling, compile } = useCompile(getSource)

  useEffect(() => {
    fetchDocuments()
      .then(docs => setDocMeta(docs.find(d => d.id === uuid) ?? null))
      .catch(() => {})
  }, [uuid])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Toolbar */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        padding: '8px 16px',
        borderBottom: '1px solid var(--border)',
        background: 'var(--bg-secondary)',
        flexShrink: 0,
      }}>
        <a href="/" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 600, fontSize: '14px' }}>
          WillowTeX
        </a>
        <span style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>
          {docMeta?.name ?? uuid}
        </span>
        <div style={{ flex: 1 }} />
        <CollaboratorAvatars awareness={awareness} />
        <button
          onClick={() => void compile()}
          disabled={isCompiling}
          style={{
            background: 'var(--accent)',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            padding: '6px 14px',
            cursor: isCompiling ? 'not-allowed' : 'pointer',
            opacity: isCompiling ? 0.7 : 1,
            fontWeight: 600,
            fontSize: '13px',
          }}
        >
          {isCompiling ? 'Compiling\u2026' : 'Compile'}
        </button>
        <ThemeToggle />
      </div>

      {/* Editor + PDF split */}
      <div style={{ flex: 1, overflow: 'hidden' }}>
        <SplitPane
          left={<Editor ytext={ytext} awareness={awareness} />}
          right={
            <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
              <div style={{ flex: 1, overflow: 'hidden' }}>
                <PdfViewer pdfUrl={pdfUrl} />
              </div>
              <ErrorLog error={error} />
            </div>
          }
        />
      </div>
    </div>
  )
}
