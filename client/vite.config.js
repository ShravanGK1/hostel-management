import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), tailwindcss()],
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            react: ['react', 'react-dom'],
            motion: ['framer-motion'],
          },
        },
      },
    },
    server: {
      proxy: { '/api': env.API_PROXY_TARGET || 'http://localhost:5000' },
    },
    preview: {
      proxy: { '/api': env.API_PROXY_TARGET || 'http://localhost:5000' },
    },
  }
})
