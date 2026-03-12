interface PdfViewerProps {
  pdfUrl: string | null
}

export function PdfViewer({ pdfUrl }: PdfViewerProps) {
  if (!pdfUrl) {
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        color: 'var(--text-secondary)',
        flexDirection: 'column',
        gap: '8px',
      }}>
        <span style={{ fontSize: '48px' }}>📄</span>
        <p style={{ margin: 0, fontSize: '14px' }}>Click Compile to generate PDF</p>
      </div>
    )
  }

  return (
    <iframe
      src={pdfUrl}
      title="PDF Preview"
      style={{ width: '100%', height: '100%', border: 'none' }}
    />
  )
}
