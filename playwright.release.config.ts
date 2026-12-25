import { defineConfig } from '@playwright/test';
import base from './playwright.config';
// Current release journeys. Historical layout snapshots remain in test:e2e.
const journeys = ['calendar-overview.spec.ts','calendar-popup.spec.ts','workspace-views.spec.ts','appearance.spec.ts','task-board.spec.ts','finder.spec.ts','capture.spec.ts','finance-dashboard.spec.ts', 'app.spec.ts', 'calendar-hours.spec.ts', 'draft-discard.spec.ts',
  'readiness-regressions.spec.ts', 'notes-live.spec.ts', 'notes-redesign.spec.ts', 'planner-layout.spec.ts',
  'drag.spec.ts', 'drag-touch.spec.ts', 'quick.spec.ts', 'pwa.spec.ts'];
export default defineConfig({
  ...base,
  testMatch: journeys,
  forbidOnly: !!process.env['CI'],
  reporter: process.env['CI'] ? [['list'], ['html', { open: 'never' }]] : 'list',
  projects: [
    { name: 'chromium', testIgnore: 'pwa.spec.ts', use: { browserName: 'chromium', channel: 'chrome' } },
    { name: 'webkit-data', testMatch: ['calendar-overview.spec.ts','calendar-popup.spec.ts','workspace-views.spec.ts','task-board.spec.ts','finder.spec.ts','capture.spec.ts', 'app.spec.ts', 'draft-discard.spec.ts', 'readiness-regressions.spec.ts', 'notes-live.spec.ts', 'quick.spec.ts'], use: { browserName: 'webkit' } },
    { name: 'production-pwa', testMatch: 'pwa.spec.ts', use: { browserName: 'chromium', channel: 'chrome', baseURL: 'http://127.0.0.1:43178' } },
  ],
});
