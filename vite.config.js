import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { docsPlugin } from './scripts/docs/vite-plugin.js';

export default defineConfig({
  plugins: [react(), docsPlugin()],
  define: {
    // Fixed at build time: a visitor's clock in a later year would not match the prerendered page.
    __BUILD_YEAR__: JSON.stringify(new Date().getFullYear()),
  },
  server: {
    proxy: { '/api': 'http://localhost:8787' },
  },
});
