import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// The frontend is a pure SPA; all AI + data access goes through the backend
// in /server (which holds the Anthropic key). In dev, proxy /api to it.
const API_TARGET = process.env.VITE_API_TARGET || 'http://localhost:8787';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') },
  },
  server: {
    proxy: {
      '/api': { target: API_TARGET, changeOrigin: true },
    },
  },
});
