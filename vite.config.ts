import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// The AI Studio scaffold reads GEMINI_API_KEY from .env.local and exposes it to
// the client. We keep that convention (process.env.GEMINI_API_KEY) and also
// accept the Vite-native VITE_GEMINI_API_KEY name.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiKey = env.GEMINI_API_KEY || env.VITE_GEMINI_API_KEY || '';
  return {
    plugins: [react()],
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(apiKey),
      'process.env.API_KEY': JSON.stringify(apiKey),
    },
    resolve: {
      alias: { '@': path.resolve(__dirname, 'src') },
    },
  };
});
