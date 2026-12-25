import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      // The current site, and the original design kept at /old.
      input: { main: 'index.html', old: 'old/index.html' },
    },
  },
});
