import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  outputDir: './tmp/playwright/e2e',
  workers: 1,
  use: { baseURL: 'http://127.0.0.1:43177' },
  projects: [
    {
      name: 'chromium',
      testIgnore: 'pwa.spec.ts',
      use: { browserName: 'chromium', channel: 'chrome' },
    },
    {
      name: 'webkit-data',
      testMatch: ['calendar-overview.spec.ts','calendar-popup.spec.ts','workspace-views.spec.ts','task-board.spec.ts','finder.spec.ts', 'inbox-review.spec.ts', 'capture.spec.ts', 'app.spec.ts', 'manual.spec.ts', 'backup.spec.ts', 'quick.spec.ts'],
      use: { browserName: 'webkit' },
    },
    {
      name: 'production-pwa',
      testMatch: 'pwa.spec.ts',
      use: { browserName: 'chromium', channel: 'chrome', baseURL: 'http://127.0.0.1:43178' },
    },
  ],
  webServer: [
    {
      command: 'node scripts/serve-production.mjs',
      env: { SIDEKICK_LOCAL_ONLY_TEST: '1' },
      url: 'http://127.0.0.1:43177',
      reuseExistingServer: false,
    },
    {
      command: 'node scripts/serve-production.mjs 43178',
      env: { PWA_TEST_UPDATES: '1', SIDEKICK_LOCAL_ONLY_TEST: '1' },
      url: 'http://127.0.0.1:43178',
      reuseExistingServer: false,
    },
  ],
});
