import path from 'node:path';
import { defineConfig } from 'vitest/config';

/**
 * Fast, database-free suite.
 * Covers the URL contract, the Zod schemas, the sort→orderBy mapping and the
 * HTTP error envelope — everything that breaks quietly if someone edits a rule.
 */
export default defineConfig({
  resolve: {
    alias: { '@': path.resolve(process.cwd(), 'src') },
  },
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts'],
    reporters: process.env.CI ? ['default'] : ['default'],
  },
});
