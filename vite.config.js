import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// This site is a pure static frontend. Unlike the main app, it does NOT
// proxy /api to a local server — it calls the deployed Railway backend
// directly (see src/api.js). So no `server.proxy` block is needed.
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
})
