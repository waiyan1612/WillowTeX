export interface DocumentMeta { id: string; name: string; created_at: string; updated_at: string }
interface CreateDocumentRequest { name?: string }

const BASE = import.meta.env['WILLOWTEX_WEB_SERVER_URL']
  ? (import.meta.env['WILLOWTEX_WEB_SERVER_URL'] as string).replace(/^ws/, 'http').replace('/sync', '')
  : '/api'

export async function fetchDocuments(): Promise<DocumentMeta[]> {
  const res = await fetch(`${BASE}/docs`)
  if (!res.ok) throw new Error('Failed to fetch documents')
  return res.json() as Promise<DocumentMeta[]>
}

export async function createDocument(req: CreateDocumentRequest = {}): Promise<DocumentMeta> {
  const res = await fetch(`${BASE}/docs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req),
  })
  if (!res.ok) throw new Error('Failed to create document')
  return res.json() as Promise<DocumentMeta>
}

export async function deleteDocument(id: string): Promise<void> {
  const res = await fetch(`${BASE}/docs/${id}`, { method: 'DELETE' })
  if (!res.ok) throw new Error('Failed to delete document')
}
