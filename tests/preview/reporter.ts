import type {
  Reporter,
  TestCase,
  TestResult,
  TestStep,
  FullResult,
} from '@playwright/test/reporter';
import { mkdirSync, writeFileSync } from 'node:fs';
export default class PreviewReporter implements Reporter {
  private results: { browser: string; name: string; status: string }[] = [];
  private steps: { browser: string; test: string; name: string; passed: boolean }[] = [];
  onStepEnd(test: TestCase, _result: TestResult, step: TestStep) {
    if (step.category === 'test.step')
      this.steps.push({
        browser: test.parent.project()?.name ?? '',
        test: test.title,
        name: step.title,
        passed: !step.error,
      });
  }
  onTestEnd(test: TestCase, result: TestResult) {
    this.results.push({
      browser: test.parent.project()?.name ?? '',
      name: test.title,
      status: result.status,
    });
  }
  onEnd(result: FullResult) {
    mkdirSync('docs/reviews/staging', { recursive: true });
    writeFileSync(
      process.env['SIDEKICK_PREVIEW_REPORT_PATH'] ??
        'docs/reviews/staging/vercel-preview-browser.json',
      JSON.stringify(
        {
          environment: 'Vercel Preview + Supabase hosted staging',
          app: process.env['SIDEKICK_STAGING_APP_URL'],
          supabaseProject: 'fcnosvzmzwtqlufpbelr',
          verifiedAt: new Date().toISOString(),
          status: result.status,
          devices: 'Playwright browser automation, including mobile emulation when selected; no physical device interaction',
          results: this.results,
          steps: this.steps,
        },
        null,
        2,
      ) + '\n',
    );
  }
}
