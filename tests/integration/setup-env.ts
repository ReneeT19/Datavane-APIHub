import { TEST_DATABASE_URL } from './test-db';

/**
 * Runs before the test module (and therefore before `src/server/db.ts` is
 * imported), so the Prisma client used by the route handlers points at the
 * test database instead of the development one.
 */
process.env.DATABASE_URL = TEST_DATABASE_URL;
