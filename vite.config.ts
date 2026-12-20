import { defineConfig } from 'vite';

export default defineConfig({
  base: '/floppy-penguin/',
  build: { chunkSizeWarningLimit: 2000 },
});
