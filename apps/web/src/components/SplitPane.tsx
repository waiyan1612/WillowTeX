import { useState, useRef, useCallback, useEffect, type ReactNode } from 'react'

interface SplitPaneProps {
  left: ReactNode
  right: ReactNode
  defaultSplit?: number // 0-1, default 0.5
  minWidth?: number     // minimum px per side, default 200
}

export function SplitPane({ left, right, defaultSplit = 0.5, minWidth = 200 }: SplitPaneProps) {
  const [split, setSplit] = useState(defaultSplit)
  const containerRef = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)

  const onMouseDown = useCallback(() => {
    dragging.current = true
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
  }, [])

  const onMouseMove = useCallback((e: MouseEvent) => {
    if (!dragging.current || !containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    const totalWidth = rect.width - 4 // subtract divider width
    const newSplit = Math.max(minWidth, Math.min(totalWidth - minWidth, e.clientX - rect.left)) / totalWidth
    setSplit(newSplit)
  }, [minWidth])

  const onMouseUp = useCallback(() => {
    dragging.current = false
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
  }, [])

  // Attach global mouse events
  useEffect(() => {
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
    }
  }, [onMouseMove, onMouseUp])

  return (
    <div ref={containerRef} style={{ display: 'flex', height: '100%', overflow: 'hidden' }}>
      <div style={{ width: `${split * 100}%`, overflow: 'hidden', minWidth }}>
        {left}
      </div>
      <div
        onMouseDown={onMouseDown}
        style={{
          width: '4px',
          background: 'var(--border)',
          cursor: 'col-resize',
          flexShrink: 0,
          transition: 'background 0.15s',
        }}
        onMouseEnter={e => { (e.target as HTMLElement).style.background = 'var(--accent)' }}
        onMouseLeave={e => { (e.target as HTMLElement).style.background = 'var(--border)' }}
      />
      <div style={{ flex: 1, overflow: 'hidden', minWidth }}>
        {right}
      </div>
    </div>
  )
}
