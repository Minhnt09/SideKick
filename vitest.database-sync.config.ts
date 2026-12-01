import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    include: ['tests/database-sync/**/*.test.ts'],
    environment: 'node',
    setupFiles: ['fake-indexeddb/auto'],
    testTimeout: 60000,
    fileParallelism: false,
  },
});
