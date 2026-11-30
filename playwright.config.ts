import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  workers: 2,
  use: { baseURL: 'http://127.0.0.1:43177' },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium', channel: 'chrome' } },
    {
      name: 'webkit-data',
      testMatch: ['app.spec.ts', 'manual.spec.ts', 'backup.spec.ts', 'quick.spec.ts'],
      use: { browserName: 'webkit' },
    },
  ],
  webServer: {
    command: 'npm start -- --host 127.0.0.1 --port 43177',
    url: 'http://127.0.0.1:43177',
    reuseExistingServer: false,
  },
});
