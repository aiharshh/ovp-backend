import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Dev: the browser calls /api/v1 on this dev server and Vite forwards it to your backend,
// so you never fight CORS while developing (also works from your phone on the same Wi-Fi).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.VITE_PROXY_TARGET || 'https://twitube-backend-0o2g.onrender.com';
  const proxy = {
    '/api': {
      target,
      changeOrigin: true,
      secure: true,
      configure: (p) => p.on('proxyReq', (req) => req.removeHeader('origin')),
    },
  };
  return {
    plugins: [react()],
    server: { proxy },
    preview: { proxy },
    build: { chunkSizeWarningLimit: 700 },
  };
});
