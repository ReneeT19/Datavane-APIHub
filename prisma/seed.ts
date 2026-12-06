/**
 * Seeds PostgreSQL from the provided `apis.json` fixture.
 *
 * Two modes, deliberately different:
 *
 *   npm run db:seed      (default, "import")
 *     Inserts fixture records that are missing. Records that already exist are left
 *     exactly as they are, so local edits and demo additions survive a re-seed.
 *
 *   npm run db:restore   ("--restore")
 *     Explicitly returns the database to the original demonstration state: every
 *     fixture record is reset to its apis.json values (including endpoints and their
 *     order) and APIs that are not part of the fixture are removed.
 *     `npm run db:reset` recreates the schema and then runs this.
 *
 * Both modes run inside a single transaction, so a failure part-way through leaves
 * the database untouched instead of half-imported.
 *
 * Timestamps are NOT invented: the fixture has no dates, so seeded rows carry the
 * real import time from the database. Editing an API is what makes the
 * "Recently updated" sort meaningful.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { Prisma, PrismaClient } from '@prisma/client';
import { apiFixtureSchema, type ApiSeed } from '../src/lib/schemas/api';

const prisma = new PrismaClient();

type Mode = 'import' | 'restore';

const MODE: Mode = process.argv.includes('--restore') ? 'restore' : 'import';

/** Endpoints are stored with an explicit position so the author's order survives. */
function endpointRows(endpoints: ApiSeed['endpoints']) {
  return endpoints.map((endpoint, position) => ({
    method: endpoint.method,
    path: endpoint.path,
    summary: endpoint.summary,
    position,
  }));
}

function readFixture(): ApiSeed[] {
  const fixturePath = path.join(process.cwd(), 'apis.json');
  const raw = readFileSync(fixturePath, 'utf8');

  // Parse through Zod so a malformed hand edit fails loudly at seed time instead of
  // writing half-valid rows.
  const records = apiFixtureSchema.parse(JSON.parse(raw) as unknown);

  const duplicateIds = records
    .map((record) => record.id)
    .filter((id, index, all) => all.indexOf(id) !== index);
  if (duplicateIds.length > 0) {
    throw new Error(`apis.json contains duplicate ids: ${[...new Set(duplicateIds)].join(', ')}`);
  }

  return records;
}

/** Import mode: create what is missing, never overwrite what exists. */
async function importMissing(records: ApiSeed[]) {
  return prisma.$transaction(
    async (tx) => {
      const existing = await tx.api.findMany({ select: { id: true, name: true } });
      const existingIds = new Set(existing.map((api) => api.id));
      const existingNames = new Set(existing.map((api) => api.name));

      const created: string[] = [];
      const alreadyPresent: string[] = [];
      const skipped: string[] = [];

      for (const record of records) {
        if (existingIds.has(record.id)) {
          alreadyPresent.push(record.id);
          continue;
        }

        // A different API (usually a renamed fixture row) already owns this name.
        // Creating the record would violate the unique name constraint, so skip it
        // and report instead of failing the whole import.
        if (existingNames.has(record.name)) {
          skipped.push(`${record.name} (name already used by another API)`);
          continue;
        }

        await tx.api.create({
          data: {
            id: record.id,
            name: record.name,
            category: record.category,
            description: record.description,
            internal: record.internal,
            endpoints: { create: endpointRows(record.endpoints) },
          },
        });

        created.push(record.id);
        existingNames.add(record.name);
      }

      return { created, alreadyPresent, skipped };
    },
    { timeout: 30_000 },
  );
}

/** Restore mode: fixture values win, everything else is removed. */
async function restoreFixture(records: ApiSeed[]) {
  const fixtureIds = records.map((record) => record.id);

  try {
    return await prisma.$transaction(
      async (tx) => {
        // Remove first so a non-fixture API that squats on a fixture name (for
        // example after a rename during a demo) cannot block the restore.
        const removed = await tx.api.deleteMany({ where: { id: { notIn: fixtureIds } } });

        for (const record of records) {
          await tx.api.upsert({
            where: { id: record.id },
            create: {
              id: record.id,
              name: record.name,
              category: record.category,
              description: record.description,
              internal: record.internal,
              endpoints: { create: endpointRows(record.endpoints) },
            },
            update: {
              name: record.name,
              category: record.category,
              description: record.description,
              internal: record.internal,
              endpoints: { deleteMany: {}, create: endpointRows(record.endpoints) },
            },
          });
        }

        return { restored: records.length, removed: removed.count };
      },
      { timeout: 30_000 },
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new Error(
        'Restore aborted: another record already uses one of the fixture names.\n' +
          'Run `npm run db:reset` (recreates the schema) or rename the conflicting API first.',
      );
    }
    throw error;
  }
}

async function main(): Promise<void> {
  const records = readFixture();

  if (MODE === 'restore') {
    const { restored, removed } = await restoreFixture(records);
    console.log(
      `Restored ${restored} fixture APIs to their apis.json values; removed ${removed} non-fixture API(s).`,
    );
    return;
  }

  const { created, alreadyPresent, skipped } = await importMissing(records);

  console.log(
    `Imported ${created.length} new API(s); ${alreadyPresent.length} fixture API(s) already existed and were left untouched.`,
  );

  if (skipped.length > 0) {
    console.log(`Skipped ${skipped.length} record(s) whose name is already in use:`);
    for (const entry of skipped) console.log(`  · ${entry}`);
    console.log('Run `npm run db:restore` to reset the catalog to the original state.');
  }

  const [apiCount, endpointCount] = await Promise.all([
    prisma.api.count(),
    prisma.endpoint.count(),
  ]);
  console.log(`Catalog now holds ${apiCount} APIs and ${endpointCount} endpoints.`);
}

main()
  .catch((error: unknown) => {
    console.error(`Seeding failed (${MODE} mode):`, error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
