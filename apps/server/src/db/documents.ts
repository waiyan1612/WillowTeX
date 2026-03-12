import { pool } from './pool.js'

interface DocumentMeta { id: string; name: string; created_at: string; updated_at: string }

export async function listDocuments(): Promise<DocumentMeta[]> {
  const { rows } = await pool.query<DocumentMeta>(
    'SELECT id, name, created_at, updated_at FROM documents ORDER BY updated_at DESC'
  )
  return rows
}

export async function getDocument(id: string): Promise<DocumentMeta | null> {
  const { rows } = await pool.query<DocumentMeta>(
    'SELECT id, name, created_at, updated_at FROM documents WHERE id = $1',
    [id]
  )
  return rows[0] ?? null
}

export async function createDocument(name = 'Untitled'): Promise<DocumentMeta> {
  const { rows } = await pool.query<DocumentMeta>(
    'INSERT INTO documents (name) VALUES ($1) RETURNING id, name, created_at, updated_at',
    [name]
  )
  return rows[0]!
}

export async function deleteDocument(id: string): Promise<boolean> {
  const { rowCount } = await pool.query('DELETE FROM documents WHERE id = $1', [id])
  return (rowCount ?? 0) > 0
}

export async function touchDocument(id: string): Promise<void> {
  await pool.query('UPDATE documents SET updated_at = now() WHERE id = $1', [id])
}
