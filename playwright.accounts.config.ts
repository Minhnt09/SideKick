import { defineConfig } from '@playwright/test';
const mode = process.env['SIDEKICK_TEST_AUTH_MODE'] ?? 'private';
if (!['private', 'public', 'instant'].includes(mode)) throw Error('Invalid test Auth mode');
export default defineConfig({
  testMatch: mode === 'public' ? 'public.spec.ts' : mode === 'instant' ? 'instant.spec.ts' : undefined,
  testIgnore: mode === 'private' ? ['public.spec.ts', 'instant.spec.ts'] : undefined,
  testDir: './tests/accounts',
  outputDir: './tmp/playwright/accounts',
  workers: 1,
  timeout: 60000,
  use: {
    baseURL: 'http://127.0.0.1:43179',
    timezoneId: 'Asia/Ho_Chi_Minh',
    serviceWorkers: 'block',
  },
  projects: [
    { name: 'account-chromium', use: { browserName: 'chromium', channel: 'chrome' } },
    { name: 'account-webkit', use: { browserName: 'webkit' } },
  ],
  webServer: {
    command: 'node scripts/serve-production.mjs 43179',
    env: { SIDEKICK_LOCAL_API_TEST: '1' },
    url: 'http://127.0.0.1:43179',
    reuseExistingServer: false,
  },
});
