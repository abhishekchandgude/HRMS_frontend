import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, './src') },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': { target: process.env.VITE_API_PROXY ?? 'http://127.0.0.1:8000', changeOrigin: true },
      '/media': { target: process.env.VITE_API_PROXY ?? 'http://127.0.0.1:8000', changeOrigin: true },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (!id.includes('node_modules')) return undefined
          if (/[\/](react|react-dom|react-router|scheduler)[\/]/.test(id)) return 'react'
          if (/[\/](recharts|d3-[a-z]+|victory-vendor)[\/]/.test(id)) return 'charts'
          if (/[\/](react-hook-form|zod|@hookform)[\/]/.test(id)) return 'forms'
          if (/[\/](@tanstack|axios|zustand)[\/]/.test(id)) return 'query'
          return 'vendor'
        },
      },
    },
  },
})
