import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

/**
 * Vitest does not read `.env` the way Next.js and the Prisma CLI do, so load it
 * here (without clobbering variables that CI or the shell already set).
 */
function loadDotEnv(): void {
  if (!existsSync('.env')) return;

  for (const [key, value] of Object.entries(parseEnv(readFileSync('.env', 'utf8')))) {
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

loadDotEnv();

/**
 * The integration suite runs against its own database so it can truncate
 * freely without touching the data used by the running app or Playwright.
 * The fallback matches docker-compose.yml / .env.example.
 */
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5434/apihub_test';
