#!/usr/bin/env node
import { execSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';

const root = process.cwd();
const envPath = path.join(root, '.env');

function run(command, extraEnv = {}) {
  console.log(`\n$ ${command}`);
  execSync(command, {
    stdio: 'inherit',
    cwd: root,
    env: { ...process.env, ...extraEnv },
  });
}

function step(title) {
  console.log(`\n\u001b[1m\u001b[34m▸ ${title}\u001b[0m`);
}

function loadEnvFile() {
  if (!existsSync(envPath)) return;

  for (const [key, value] of Object.entries(parseEnv(readFileSync(envPath, 'utf8')))) {
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

function describeUrl(url) {
  const match = /^postgres(?:ql)?:\/\/[^@]*@([^/]+)\/(.+)$/.exec(url);
  return match ? `postgres at ${match[1]}, database "${match[2]}"` : url;
}

step('1/4 Environment file');
if (existsSync(envPath)) {
  console.log('  .env already exists — leaving it untouched.');
} else {
  console.log('  .env not found, copying .env.example → .env');
  copyFileSync(path.join(root, '.env.example'), envPath);
}

loadEnvFile();

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error('  DATABASE_URL is not set in .env — copy .env.example and try again.');
  process.exit(1);
}

const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5434/apihub_test';

console.log(`  App database:  ${describeUrl(databaseUrl)}`);
console.log(`  Test database: ${describeUrl(testDatabaseUrl)}`);

step('2/4 PostgreSQL');
run('docker compose up -d --wait postgres');

step('3/4 Database schema + seed data');
run('npx prisma migrate deploy');
run('npx prisma db seed');

step('4/4 Integration test database');
const testDatabaseName = /[^/]+$/.exec(testDatabaseUrl)?.[0] ?? 'apihub_test';
const alreadyExists =
  execSync(
    `docker compose exec -T postgres psql -U postgres -tAc "SELECT 1 FROM pg_database WHERE datname='${testDatabaseName}'"`,
  )
    .toString()
    .trim() === '1';

if (alreadyExists) {
  console.log(`  database "${testDatabaseName}" already exists — fine.`);
} else {
  run(`docker compose exec -T postgres psql -U postgres -c "CREATE DATABASE ${testDatabaseName}"`);
}

run('npx prisma migrate deploy', { DATABASE_URL: testDatabaseUrl });

console.log(
  [
    '',
    '\u001b[1m\u001b[32m✔ Ready.\u001b[0m Start the app with:',
    '',
    '    npm run dev        # http://localhost:3000  (add -- -p 3001 if 3000 is taken)',
    '',
    'Useful commands:',
    '    npm run db:seed         # import missing fixture APIs (never overwrites)',
    '    npm run db:restore      # reset the catalog to the original demo data',
    '    npm run db:reset        # recreate the schema and restore',
    '    npm test                # unit tests (no database needed)',
    '    npm run test:integration',
    '    npm run test:e2e',
    '',
  ].join('\n'),
);
