import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { fetchDocuments, createDocument, deleteDocument } from '../lib/api.js'
import type { DocumentMeta } from '../lib/api.js'
import { ThemeToggle } from '../components/ThemeToggle.js'

export function HomePage() {
  const [docs, setDocs] = useState<DocumentMeta[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const navigate = useNavigate()

  useEffect(() => {
    fetchDocuments()
      .then(setDocs)
      .catch(e => setError(String(e)))
      .finally(() => setLoading(false))
  }, [])

  const handleCreate = async () => {
    try {
      const doc = await createDocument({ name: 'Untitled' })
      void navigate(`/doc/${doc.id}`)
    } catch (e) {
      setError(String(e))
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this document?')) return
    try {
      await deleteDocument(id)
      setDocs(ds => ds.filter(d => d.id !== id))
    } catch (e) {
      setError(String(e))
    }
  }

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: '32px 16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h1 style={{ margin: 0, color: 'var(--text-primary)', fontSize: '24px' }}>WillowTeX</h1>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <ThemeToggle />
          <button onClick={() => void handleCreate()} style={{ background: 'var(--accent)', color: 'white', border: 'none', borderRadius: '6px', padding: '8px 16px', cursor: 'pointer', fontWeight: 600 }}>
            New Document
          </button>
        </div>
      </div>

      {error && <div style={{ color: '#ff6b6b', marginBottom: '16px' }}>{error}</div>}

      {loading ? (
        <p style={{ color: 'var(--text-secondary)' }}>Loading...</p>
      ) : docs.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '64px 0', color: 'var(--text-secondary)' }}>
          <p>No documents yet. Create one to get started.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '8px' }}>
          {docs.map(doc => (
            <div key={doc.id} style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '12px 16px',
              border: '1px solid var(--border)',
              borderRadius: '8px',
              background: 'var(--bg-secondary)',
              cursor: 'pointer',
            }}
            onClick={() => void navigate(`/doc/${doc.id}`)}
            >
              <div>
                <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{doc.name}</div>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  {new Date(doc.updated_at).toLocaleString()}
                </div>
              </div>
              <button
                onClick={e => { e.stopPropagation(); void handleDelete(doc.id) }}
                style={{ background: 'none', border: '1px solid var(--border)', borderRadius: '4px', padding: '4px 8px', cursor: 'pointer', color: 'var(--text-secondary)' }}
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
