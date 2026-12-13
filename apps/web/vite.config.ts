import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // La web lee el código fuente de los contratos: la copia compilada (CommonJS) quedaba en caché y desactualizada.
  resolve: { alias: { '@betty/contracts': fileURLToPath(new URL('../../packages/contracts/src/index.ts', import.meta.url)) } },
  server: { proxy: { '/v1': 'http://localhost:3001', '/api/docs': 'http://localhost:3001' } },
});
