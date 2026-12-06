import { execFileSync } from 'node:child_process';
import { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TEST_DATABASE_URL } from './test-db';

/**
 * The seed is a contract like anything else:
 *   · `db:seed` imports what is missing and never overwrites local edits,
 *   · `db:restore` returns the catalog to the original demonstration state,
 *   · both are atomic and idempotent.
 *
 * These tests run the real CLI (`tsx prisma/seed.ts`) against the test database.
 */
const prisma = new PrismaClient({ datasourceUrl: TEST_DATABASE_URL });

function runSeed(...args: string[]): string {
  return execFileSync('npx', ['tsx', 'prisma/seed.ts', ...args], {
    encoding: 'utf8',
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
  });
}

const ORIGINAL_DESCRIPTION = 'Submit jobs, follow their progress and collect their output.';

beforeAll(async () => {
  await prisma.endpoint.deleteMany();
  await prisma.api.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('prisma/seed.ts', () => {
  it('imports every fixture record into an empty database', async () => {
    const output = runSeed();

    expect(output).toContain('Imported 21 new API(s)');
    expect(await prisma.api.count()).toBe(21);
    expect(await prisma.endpoint.count()).toBe(117);

    const firstEndpoint = await prisma.endpoint.findFirst({
      where: { apiId: 'job-execution' },
      orderBy: { position: 'asc' },
    });
    expect(firstEndpoint?.position).toBe(0);
  });

  it('leaves local edits and demo additions alone on a second import', async () => {
    await prisma.api.update({
      where: { id: 'job-execution' },
      data: { description: 'Locally edited description that must survive a re-seed.' },
    });
    await prisma.api.create({
      data: {
        id: 'demo-extra',
        name: 'Demo Extra',
        category: 'Demo',
        description: 'An API added during a demo.',
        internal: false,
      },
    });

    const output = runSeed();

    expect(output).toContain('Imported 0 new API(s)');
    expect(output).toContain('21 fixture API(s) already existed');

    const jobExecution = await prisma.api.findUnique({ where: { id: 'job-execution' } });
    expect(jobExecution?.description).toBe(
      'Locally edited description that must survive a re-seed.',
    );
    expect(await prisma.api.count()).toBe(22);
  });

  it('restores fixture values and removes non-fixture APIs with --restore', async () => {
    const output = runSeed('--restore');

    expect(output).toContain('Restored 21 fixture APIs');
    expect(output).toContain('removed 1 non-fixture API');

    const jobExecution = await prisma.api.findUnique({
      where: { id: 'job-execution' },
      include: { endpoints: { orderBy: { position: 'asc' } } },
    });

    expect(jobExecution?.description).toBe(ORIGINAL_DESCRIPTION);
    expect(jobExecution?.endpoints.map((endpoint) => endpoint.path)).toEqual([
      '/jobs',
      '/jobs',
      '/jobs/{jobId}',
      '/jobs/{jobId}',
      '/jobs/{jobId}/state',
      '/jobs/{jobId}/log',
      '/jobs/{jobId}/results',
    ]);

    expect(await prisma.api.count()).toBe(21);
    expect(await prisma.endpoint.count()).toBe(117);
  });

  it('is idempotent', async () => {
    const output = runSeed('--restore');

    expect(output).toContain('removed 0 non-fixture API(s)');
    expect(await prisma.api.count()).toBe(21);
    expect(await prisma.endpoint.count()).toBe(117);
  });

  it('imports real timestamps instead of staggered synthetic dates', async () => {
    // The fixture has no dates, so all rows must carry (roughly) the same real import
    // time. A synthetic "each API was updated an hour apart" spread would show up here.
    const apis = await prisma.api.findMany({
      select: { createdAt: true, updatedAt: true },
    });

    const spreadInMs = (dates: Date[]) =>
      Math.max(...dates.map((date) => date.getTime())) -
      Math.min(...dates.map((date) => date.getTime()));

    expect(apis).toHaveLength(21);
    expect(spreadInMs(apis.map((api) => api.createdAt))).toBeLessThan(60_000);
    expect(spreadInMs(apis.map((api) => api.updatedAt))).toBeLessThan(60_000);
  });
});
