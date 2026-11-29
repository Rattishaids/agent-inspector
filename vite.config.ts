import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { localInspector } from './server/fulfilment/service.ts'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  base: mode === 'replay' ? './' : '/',
  plugins: [react(), tailwindcss(), ...(mode === 'replay' ? [] : [localInspector()])],
  server: { host: '127.0.0.1', port: 5173, strictPort: true,
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.local-inspector/**', '**/.playwright/**', '**/server/fulfilment/**'] },
    watch: { ignored: ['**/.local-inspector/**'] },
  },
  preview: { host: '127.0.0.1' },
  build: {
    chunkSizeWarningLimit: 1100,
    license: mode === 'replay' ? { fileName: 'THIRD-PARTY-LICENSES.md' } : false,
  },
}))
