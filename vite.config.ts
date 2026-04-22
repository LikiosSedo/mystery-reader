import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@foliate': path.resolve(__dirname, './vendor/foliate-js'),
    },
  },
  server: {
    port: 5173,
    fs: {
      allow: ['.', './vendor/foliate-js'],
    },
  },
  optimizeDeps: {
    exclude: ['@foliate/view.js', '@foliate/epub.js'],
  },
})
