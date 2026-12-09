// prisma 7 keeps the datasource url and the seed command here, and no longer reads .env
import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// postinstall runs `prisma generate` before `.env` exists on a fresh clone, so this has to
// resolve without one. CI and `.env` override it; the default matches docker-compose.yml.
const DEFAULT_DATABASE_URL = 'postgresql://postgres:postgres@localhost:5434/apihub';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL,
  },
});
