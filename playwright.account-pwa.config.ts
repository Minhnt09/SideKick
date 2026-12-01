import { defineConfig } from '@playwright/test';
import { execFileSync } from 'node:child_process';
const env = JSON.parse(
  execFileSync('npx', ['supabase', 'status', '-o', 'json'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }),
);
const config = {
  enabled: true,
  supabaseUrl: env.API_URL,
  publishableKey: env.PUBLISHABLE_KEY,
  registration: 'private',
  environment: 'local',
  readOnly: false,
};
export default defineConfig({
  testDir: './tests/account-pwa',
  outputDir: './tmp/playwright/account-pwa',
  workers: 1,
  timeout: 60000,
  use: {
    baseURL: 'http://127.0.0.1:43180',
    browserName: 'chromium',
    channel: 'chrome',
    serviceWorkers: 'allow',
  },
  webServer: {
    command: 'node scripts/serve-production.mjs 43180',
    env: { SIDEKICK_LOCAL_API_TEST: '1', SIDEKICK_LOCAL_ACCOUNT_CONFIG: JSON.stringify(config) },
    url: 'http://127.0.0.1:43180',
    reuseExistingServer: false,
  },
});
