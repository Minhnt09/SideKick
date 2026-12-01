import { previewRequest } from './staging/preview-access.mjs';
import { stagingTarget, verifyStaging } from './staging/target.mjs';
try {
  const target = stagingTarget(process.env);
  const report = await verifyStaging(
    target,
    previewRequest(target.app, process.env['SIDEKICK_PREVIEW_COOKIES_FILE']),
  );
  // Public locations and check names only. Never log environment values, tokens or credentials.
  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  console.error(
    'Staging verification failed:',
    error instanceof Error ? error.message : 'unknown error',
  );
  process.exitCode = 1;
}
