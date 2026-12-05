import { execSync } from 'node:child_process';
import { TEST_DATABASE_URL } from './test-db';

/**
 * Runs once before the integration suite: applies the Prisma schema to the test
 * database. `migrate deploy` is idempotent, so re-running is cheap.
 */
export default function globalSetup(): void {
  execSync('npx prisma migrate deploy', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
  });
}
