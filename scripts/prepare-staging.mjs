import { cp, mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { stagingDatabaseTarget, stagingTarget } from './staging/target.mjs';
// Validate every target before copying or altering configuration. The root checkout stays unchanged.
const target = process.env.SIDEKICK_STAGING_APP_URL
  ? stagingTarget(process.env)
  : stagingDatabaseTarget(process.env);
if (process.env.SIDEKICK_REGISTRATION && process.env.SIDEKICK_REGISTRATION !== 'private')
  throw new Error('Staging must keep registration private');
const root = resolve('.'),
  destination = join(root, 'tmp', 'staging-release-' + Date.now());
await mkdir(destination, { recursive: true });
const files = [
  'src',
  'public',
  'package.json',
  'package-lock.json',
  'angular.json',
  'tsconfig.json',
  'tsconfig.app.json',
  'ngsw-config.json',
  '.postcssrc.json',
  'vercel.json',
];
for (const file of files) await cp(join(root, file), join(destination, file), { recursive: true });
await mkdir(join(destination, 'scripts'), { recursive: true });
for (const file of ['generate-pwa.mjs', 'build.mjs', 'push-receipt.js', 'configure-accounts.mjs'])
  await cp(join(root, 'scripts', file), join(destination, 'scripts', file));
execFileSync(process.execPath, ['scripts/configure-accounts.mjs', '--hosting'], {
  cwd: destination,
  stdio: 'pipe',
  env: {
    ...process.env,
    SIDEKICK_ENVIRONMENT: 'staging',
    SIDEKICK_REGISTRATION: 'private',
    SIDEKICK_SUPABASE_URL: target.api,
    SIDEKICK_SUPABASE_PUBLISHABLE_KEY: target.key,
  },
});
// Toolbar injection changes index.html after Angular hashes it, breaking offline installs.
// Scope this switch to the isolated Preview bundle, leaving production settings intact.
const vercelPath = join(destination, 'vercel.json');
const vercelConfig = JSON.parse(await readFile(vercelPath, 'utf8'));
vercelConfig.env = { ...vercelConfig.env, VERCEL_PREVIEW_FEEDBACK_ENABLED: '0' };
await writeFile(vercelPath, JSON.stringify(vercelConfig, null, 2) + '\n');
const migrationNames = [
  '202611300001_accounts.sql',
  '202611300002_sync_controls.sql',
  '202612010003_oauth_reauthentication.sql',
  '202612010004_sync_capacity.sql',
  '202612140005_finance.sql',
  '202612140006_capture.sql',
  '202612140007_shortcut.sql',
  '202612150008_bank_push.sql',
  '202612150009_push_test.sql',
  '202612150010_push_diagnostics.sql',
  '202612150011_push_receipts.sql',
  '202612160012_trash.sql',
  '202612160013_receipts.sql',
  '202612160014_tcb.sql',
  '202612160015_smart.sql',
  '202612170016_review.sql',
  '202612170017_outbox.sql',
];
const migrations = [];
for (const name of migrationNames)
  migrations.push({
    name,
    sha256: createHash('sha256')
      .update(await readFile(join(root, 'supabase/migrations', name)))
      .digest('hex'),
  });
const marker = {
  environment: 'staging',
  expectedApp: target.app ?? null,
  deploymentTarget: 'preview',
  supabaseProject: target.ref,
  registration: 'private',
  migrations,
};
await writeFile(join(destination, 'staging-release.json'), JSON.stringify(marker, null, 2) + '\n');
// No .git, .env, .vercel, node_modules, CLI auth files or database credentials are copied.
for (const forbidden of ['.env', '.git', '.vercel', 'node_modules', 'supabase']) {
  if (
    await stat(join(destination, forbidden)).then(
      () => true,
      () => false,
    )
  )
    throw new Error('Unexpected private resource in staging package');
}
console.log(JSON.stringify({ directory: destination, ...marker }, null, 2));
