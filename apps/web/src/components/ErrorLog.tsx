interface ErrorLogProps {
  error: string | null
}

export function ErrorLog({ error }: ErrorLogProps) {
  if (!error) return null

  return (
    <div style={{
      borderTop: '1px solid var(--border)',
      background: '#1a0000',
      color: '#ff6b6b',
      padding: '12px',
      maxHeight: '200px',
      overflow: 'auto',
    }}>
      <div style={{ fontSize: '12px', fontWeight: 600, marginBottom: '8px', color: '#ff9999' }}>
        Compilation Error
      </div>
      <pre style={{
        margin: 0,
        fontFamily: '"Fira Code", monospace',
        fontSize: '11px',
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-all',
      }}>
        {error}
      </pre>
    </div>
  )
}
