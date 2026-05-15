import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

const foliatePdfStubId = 'virtual:foliate-pdf-stub'
const resolvedFoliatePdfStubId = '\0' + foliatePdfStubId

export default defineConfig({
  plugins: [
    {
      name: 'mystery-reader:epub-only-foliate',
      enforce: 'pre',
      transform(code, id) {
        if (id.endsWith('/vendor/foliate-js/view.js')) {
          return code.replace(
            "await import('./pdf.js')",
            `await import('${foliatePdfStubId}')`,
          )
        }
      },
      resolveId(id) {
        if (id === foliatePdfStubId) return resolvedFoliatePdfStubId
      },
      load(id) {
        if (id === resolvedFoliatePdfStubId) {
          return `
            export const makePDF = async () => {
              throw new Error('PDF is not supported by Mystery Reader v1. Please import an EPUB file.')
            }
          `
        }
      },
    },
    react(),
    tailwindcss(),
  ],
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
