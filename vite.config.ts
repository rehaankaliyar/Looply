import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    outDir: 'assets/home',
    emptyOutDir: true,
    target: 'es2022',
    rollupOptions: {
      input: 'frontend/home.ts',
      output: {
        entryFileNames: 'home.js',
        chunkFileNames: '[name]-[hash].js',
        assetFileNames: '[name]-[hash][extname]',
      },
    },
  },
});
