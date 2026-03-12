import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:1234',
        rewrite: (path) => path.replace(/^\/api/, ''),
        changeOrigin: true,
        ws: true,
      },
      '/compiler': {
        target: 'http://localhost:3001',
        rewrite: (path) => path.replace(/^\/compiler/, ''),
        changeOrigin: true,
      },
    },
  },
})
