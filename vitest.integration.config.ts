import path from 'node:path';
import { defineConfig } from 'vitest/config';

/**
 * Integration suite: runs the real REST handlers against a real PostgreSQL
 * database (`apihub_test`) using the same Prisma schema as production.
 *
 * Requires the test database to exist (see `npm run setup` / README).
 */
export default defineConfig({
  resolve: {
    alias: { '@': path.resolve(process.cwd(), 'src') },
  },
  test: {
    environment: 'node',
    include: ['tests/integration/**/*.test.ts'],
    globalSetup: ['./tests/integration/global-setup.ts'],
    // Points DATABASE_URL at the test database *before* the route modules load.
    setupFiles: ['./tests/integration/setup-env.ts'],
    // One shared database → never run test files in parallel.
    fileParallelism: false,
    hookTimeout: 60_000,
    testTimeout: 30_000,
  },
});
