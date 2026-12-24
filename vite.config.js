import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    port: 5189,
    strictPort: true,
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
  },
});
