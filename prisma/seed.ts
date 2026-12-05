/**
 * Seeds PostgreSQL from the provided `apis.json` fixture.
 *
 * The seed is idempotent: running it twice produces the same rows (upsert by id,
 * then endpoints are replaced). That makes `npm run db:reset` and a fresh
 * `npm run setup` both safe.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { apiFixtureSchema } from '../src/lib/schemas/api';

const prisma = new PrismaClient();

/**
 * apis.json carries no timestamps. Staggering them deterministically from the
 * fixture order keeps the "Recently updated" sort meaningful (otherwise every
 * row ties) and every re-seed reproducible instead of "everything changed now".
 */
const SEED_EPOCH = Date.UTC(2026, 0, 15, 9, 0, 0);
const ONE_HOUR = 60 * 60 * 1000;

async function main(): Promise<void> {
  const fixturePath = path.join(process.cwd(), 'apis.json');
  const raw = readFileSync(fixturePath, 'utf8');

  // Parse the fixture through Zod so a malformed hand edit fails loudly at seed time
  // instead of producing half-valid rows.
  const apis = apiFixtureSchema.parse(JSON.parse(raw));

  for (const [index, api] of apis.entries()) {
    const endpoints = api.endpoints.map((endpoint) => ({
      method: endpoint.method,
      path: endpoint.path,
      summary: endpoint.summary,
    }));

    const timestamp = new Date(SEED_EPOCH + index * ONE_HOUR);

    await prisma.api.upsert({
      where: { id: api.id },
      create: {
        id: api.id,
        name: api.name,
        category: api.category,
        description: api.description,
        internal: api.internal,
        createdAt: timestamp,
        updatedAt: timestamp,
        endpoints: { create: endpoints },
      },
      update: {
        name: api.name,
        category: api.category,
        description: api.description,
        internal: api.internal,
        updatedAt: timestamp,
        // Replace-all keeps the fixture the single source of truth on re-seed.
        endpoints: { deleteMany: {}, create: endpoints },
      },
    });
  }

  const [apiCount, endpointCount] = await Promise.all([
    prisma.api.count(),
    prisma.endpoint.count(),
  ]);

  console.log(
    `Seeded ${apis.length} APIs from apis.json → ${apiCount} APIs, ${endpointCount} endpoints.`,
  );
}

main()
  .catch((error: unknown) => {
    console.error('Seeding failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
