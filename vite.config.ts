import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'
import { fileURLToPath, URL } from 'node:url'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {
        popup: resolve(fileURLToPath(new URL('.', import.meta.url)), 'index.html'),
        content: resolve(fileURLToPath(new URL('.', import.meta.url)), 'src/content.ts'),
        background: resolve(fileURLToPath(new URL('.', import.meta.url)), 'src/background.ts'),
      },
      output: {
        entryFileNames: (chunkInfo) => {
          if (chunkInfo.name === 'content' || chunkInfo.name === 'background') {
            return '[name].js'
          }
          return 'assets/[name]-[hash].js'
        },
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: (assetInfo) => {
          if (assetInfo.names?.[0] === 'content.css') {
            return 'content.css'
          }
          return 'assets/[name]-[hash].[ext]'
        }
      }
    }
  },
  define: {
    global: 'globalThis',
  }
})
