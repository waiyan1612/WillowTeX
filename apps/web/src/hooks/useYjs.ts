import { useEffect, useRef } from 'react'
import * as Y from 'yjs'
import { WebsocketProvider } from 'y-websocket'
import { IndexeddbPersistence } from 'y-indexeddb'

const COLORS = ['#ff6b6b','#ffd93d','#6bcb77','#4d96ff','#c77dff','#ff9a3c']

function randomColor() {
  return COLORS[Math.floor(Math.random() * COLORS.length)]!
}

function getUsername(): string {
  let name = sessionStorage.getItem('username')
  if (!name) {
    name = `User ${Math.floor(Math.random() * 1000)}`
    sessionStorage.setItem('username', name)
  }
  return name
}

export function useYjs(docId: string) {
  const ydocRef = useRef<Y.Doc | null>(null)
  const providerRef = useRef<WebsocketProvider | null>(null)
  const indexeddbRef = useRef<IndexeddbPersistence | null>(null)

  if (!ydocRef.current) {
    ydocRef.current = new Y.Doc()
  }

  useEffect(() => {
    const ydoc = ydocRef.current!
    const wsBase = (import.meta.env['WILLOWTEX_WEB_SERVER_URL'] as string | undefined)
      ?? `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/api`
    const wsUrl = `${wsBase}/sync`

    const provider = new WebsocketProvider(wsUrl, docId, ydoc, {
      connect: true,
    })

    const indexeddb = new IndexeddbPersistence(`willowtex-${docId}`, ydoc)

    provider.awareness.setLocalStateField('user', {
      name: getUsername(),
      color: randomColor(),
    })

    providerRef.current = provider
    indexeddbRef.current = indexeddb

    return () => {
      provider.destroy()
      void indexeddb.destroy()
    }
  }, [docId])

  return {
    ydoc: ydocRef.current,
    provider: providerRef.current,
    ytext: ydocRef.current.getText('codemirror'),
    awareness: providerRef.current?.awareness ?? null,
  }
}
