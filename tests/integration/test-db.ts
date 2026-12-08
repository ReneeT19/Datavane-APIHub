import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

function loadDotEnv(): void {
  if (!existsSync('.env')) return;

  for (const [key, value] of Object.entries(parseEnv(readFileSync('.env', 'utf8')))) {
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

loadDotEnv();

export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5434/apihub_test';
