// Prepare reviewable source only. Does not deploy, migrate, enable signup or send mail.
import { cp, mkdir, readFile, writeFile, readdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { productionTarget } from './release/production-target.mjs';
const target = productionTarget(process.env);
const destination = resolve('tmp', 'production-release-' + Date.now());
await mkdir(destination, { recursive: true });
for (const name of [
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
])
  await cp(name, join(destination, name), { recursive: true });
await mkdir(join(destination, 'scripts'));
for (const name of ['generate-pwa.mjs', 'build.mjs', 'push-receipt.js', 'configure-accounts.mjs'])
  await cp(join('scripts', name), join(destination, 'scripts', name));
execFileSync(process.execPath, ['scripts/configure-accounts.mjs', '--hosting'], {
  cwd: destination,
  stdio: 'pipe',
  env: {
    ...process.env,
    SIDEKICK_ENVIRONMENT: 'production',
    SIDEKICK_REGISTRATION: target.registration,
    SIDEKICK_EMAIL_CONFIRMATION_REQUIRED: process.env.SIDEKICK_EMAIL_CONFIRMATION_REQUIRED ?? '0',
    SIDEKICK_SUPABASE_URL: target.api,
    SIDEKICK_SUPABASE_PUBLISHABLE_KEY: target.key,
    SIDEKICK_GOOGLE_ENABLED: '0',
    SIDEKICK_GOOGLE_PRIVATE_VERIFIED: '0',
    SIDEKICK_READ_ONLY: '0',
  },
});
const migrations = [];
for (const name of (await readdir('supabase/migrations')).filter((n) => n.endsWith('.sql')).sort())
  migrations.push({
    name,
    sha256: createHash('sha256')
      .update(await readFile(join('supabase/migrations', name)))
      .digest('hex'),
  });
const marker = {
  environment: 'production',
  app: target.app,
  supabaseProject: target.ref,
  registration: target.registration,
  googleEnabled: false,
  vercelProjectId: 'prj_0jMgpFrjw3WuJYoyNG6CNQoFRR8X',
  migrations,
  databaseOrDeploymentChanged: false,
  requirementsBeforeRelease: [
    'Verify actual project identity, ledger and backup',
    'Verify SMTP and receipt on approved mailbox',
    'Review migration dry-run and rollback',
    'Verify actual Auth signup setting matches intended mode',
  ],
};
await writeFile(
  join(destination, 'production-release.json'),
  JSON.stringify(marker, null, 2) + '\n',
);
console.log(JSON.stringify({ directory: destination, ...marker }, null, 2));
