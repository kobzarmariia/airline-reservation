import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// The Nest API (default http://localhost:3000) does not enable CORS, so the
// dev server proxies /api/* to it and strips the prefix.
const apiTarget = process.env.API_URL ?? 'http://localhost:3000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: apiTarget,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test-setup.ts',
    restoreMocks: true,
  },
});
