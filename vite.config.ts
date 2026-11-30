import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { localInspector } from './server/fulfilment/service.ts'
import { emergentInspector } from './server/emergent/service.ts'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const staticBuild = mode === 'replay' || mode === 'judging'
  return {
    base: staticBuild ? './' : '/',
    plugins: [react(), tailwindcss(), ...(staticBuild ? [] : [localInspector(), emergentInspector()])],
    server: { host: '127.0.0.1', port: 5173, strictPort: true,
      fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.local-inspector/**', '**/.playwright/**', '**/server/**'] },
      watch: { ignored: ['**/.local-inspector/**'] },
    },
    preview: { host: '127.0.0.1' },
    build: {
      chunkSizeWarningLimit: 1100,
      license: staticBuild ? { fileName: 'THIRD-PARTY-LICENSES.md' } : false,
    },
  }
})
