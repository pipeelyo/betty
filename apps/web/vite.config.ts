import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { proxy: { '/v1': 'http://localhost:3001', '/api/docs': 'http://localhost:3001' } },
  // contracts se compila a CommonJS.
  optimizeDeps: { include: ['@betty/contracts'] },
  build: { commonjsOptions: { include: [/contracts/, /node_modules/] } },
});
