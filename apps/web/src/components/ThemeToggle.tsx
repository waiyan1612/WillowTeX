import { useTheme } from '../hooks/useTheme.js'

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme()
  return (
    <button
      onClick={toggleTheme}
      title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
      style={{
        background: 'none',
        border: '1px solid var(--border)',
        borderRadius: '6px',
        padding: '4px 8px',
        cursor: 'pointer',
        color: 'var(--text-primary)',
        fontSize: '16px',
      }}
    >
      {theme === 'dark' ? '☀️' : '🌙'}
    </button>
  )
}
