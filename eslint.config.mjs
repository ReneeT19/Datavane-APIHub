import { defineConfig, globalIgnores } from 'eslint/config';
import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';

export default defineConfig([
  ...nextCoreWebVitals,
  globalIgnores([
    'node_modules/',
    '.next/',
    'coverage/',
    'test-results/',
    'playwright-report/',
    'src/generated/',
  ]),
]);
