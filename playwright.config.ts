import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/e2e',
  use: { baseURL: 'http://127.0.0.1:43177', channel: 'chrome' },
  webServer: { command: 'npm start -- --host 127.0.0.1 --port 43177', url: 'http://127.0.0.1:43177', reuseExistingServer: false },
});
