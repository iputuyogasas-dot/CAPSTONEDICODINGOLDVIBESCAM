import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // DB test terpisah; semua test memakai DB yang sama -> jalankan berurutan
    env: {
      NODE_ENV: 'test',
      DB_NAME: process.env.TEST_DB_NAME ?? 'oldvibescam_test',
      // Server sengaja dianggap berjalan di UTC untuk memastikan semua hitungan tetap WIB (NF7)
      TZ: 'UTC',
      JWT_SECRET: 'test-secret',
    },
    globalSetup: ['./tests/globalSetup.js'],
    fileParallelism: false,
    sequence: { concurrent: false },
    testTimeout: 20_000,
    hookTimeout: 60_000,
  },
});
