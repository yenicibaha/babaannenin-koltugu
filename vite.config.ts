import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  server: { port: 5103, strictPort: true, host: '127.0.0.1' },
  preview: { port: 5103, strictPort: true, host: '127.0.0.1' },
  build: { chunkSizeWarningLimit: 900 },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 120000 },
});
