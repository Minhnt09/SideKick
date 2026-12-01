import { defineConfig, devices } from '@playwright/test';
const app = process.env['SIDEKICK_STAGING_APP_URL'];
if (
  !app ||
  new URL(app).protocol !== 'https:' ||
  ['sidekick-vn.vercel.app', 'sidekick-theta-eight.vercel.app'].includes(new URL(app).hostname)
)
  throw new Error('Approved HTTPS Preview URL required');
export default defineConfig({
  testDir: './tests/preview',
  outputDir: './tmp/playwright/preview',
  workers: 1,
  timeout: 150000,
  use: {
    baseURL: app,
    timezoneId: 'Asia/Ho_Chi_Minh',
    actionTimeout: 20000,
    navigationTimeout: 30000,
    trace: 'off',
    video: 'off',
    screenshot: 'off',
  },
  reporter: [['list'], ['./tests/preview/reporter.ts']],
  projects: [
    {
      name: 'preview-chromium',
      testMatch: [
        'acceptance.spec.ts',
        'consistency.spec.ts',
        'operations.spec.ts',
        'guest.spec.ts',
      ],
      use: { browserName: 'chromium', channel: 'chrome', serviceWorkers: 'block' },
    },
    {
      name: 'preview-webkit',
      testMatch: [
        'acceptance.spec.ts',
        'consistency.spec.ts',
        'operations.spec.ts',
        'guest.spec.ts',
      ],
      use: { browserName: 'webkit', serviceWorkers: 'block' },
    },
    {
      name: 'preview-pwa-chromium',
      testMatch: 'offline.spec.ts',
      use: {
        browserName: 'chromium',
        channel: 'chrome',
        serviceWorkers: 'allow',
        viewport: { width: 390, height: 844 },
      },
    },
    {
      name: 'preview-pwa-iphone-webkit',
      testMatch: 'offline.spec.ts',
      use: { ...devices['iPhone 13'], serviceWorkers: 'allow' },
    },
  ],
});
