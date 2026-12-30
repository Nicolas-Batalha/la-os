import { defineConfig } from 'vitest/config'

/** Integration tests against the Auth and Firestore emulators: `npm run test:firebase`. */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.fb.test.ts'],
    fileParallelism: false,
    testTimeout: 20000,
    hookTimeout: 20000,
  },
})
