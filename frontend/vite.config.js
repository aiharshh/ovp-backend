import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Dev: the browser calls /api/v1 on localhost:5173 and Vite forwards it to your backend (no CORS headaches).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react()],
    server: {
      proxy: {
        '/api': { target: env.VITE_PROXY_TARGET || 'https://twitube-backend-0o2g.onrender.com', changeOrigin: true, secure: true },
      },
    },
    build: { chunkSizeWarningLimit: 900 },
  };
});
