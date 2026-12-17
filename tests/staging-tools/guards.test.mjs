import { previewRequest } from '../../scripts/staging/preview-access.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  stagingDatabaseTarget,
  stagingTarget,
  verifyStaging,
} from '../../scripts/staging/target.mjs';
const env = {
  SIDEKICK_STAGING_PROJECT_REF: 'abcdefghijklmnopqrst',
  SIDEKICK_STAGING_APP_URL: 'https://sidekick-fixture-staging.vercel.app',
  SIDEKICK_STAGING_PUBLISHABLE_KEY: 'sb_publishable_fixture',
};
const target = stagingTarget(env);
function mockDeployment({
  config = {},
  csp,
  settings = {},
  anonymousStatus = 401,
  alteredHtml = false,
} = {}) {
  return async (url) => {
    const parsed = new URL(url);
    if (parsed.origin === target.api) {
      if (parsed.pathname === '/auth/v1/settings')
        return Response.json({ disable_signup: true, ...settings });
      return Response.json({ code: '42501' }, { status: anonymousStatus });
    }
    if (parsed.pathname === '/account-config.json')
      return Response.json({
        enabled: true,
        environment: 'staging',
        registration: 'private',
        supabaseUrl: target.api,
        publishableKey: target.key,
        ...config,
      });
    if (parsed.pathname === '/ngsw.json')
      return Response.json({
        dataGroups: [],
        hashTable: {
          '/index.html': createHash('sha1').update('<app-root></app-root>').digest('hex'),
        },
      });
    return new Response('<app-root></app-root>' + (alteredHtml ? '<script>toolbar</script>' : ''), {
      headers: {
        'content-security-policy': csp ?? `default-src 'none'; connect-src 'self' ${target.api};`,
        'x-content-type-options': 'nosniff',
      },
    });
  };
}
test('staging targets reject known production, matching DB projects, non-HTTPS and secret keys', () => {
  for (const patch of [
    { SIDEKICK_STAGING_APP_URL: 'https://sidekick-theta-eight.vercel.app' },
    { SIDEKICK_STAGING_APP_URL: 'https://sidekick-vn.vercel.app' },
    { SIDEKICK_STAGING_APP_URL: 'https://sidekick-minh-nt.vercel.app' },
    { SIDEKICK_STAGING_APP_URL: 'https://sidekick-git-main-minh-nt.vercel.app' },
    { SIDEKICK_PRODUCTION_APP_URL: env.SIDEKICK_STAGING_APP_URL },
    { SIDEKICK_PRODUCTION_PROJECT_REF: env.SIDEKICK_STAGING_PROJECT_REF },
    { SIDEKICK_STAGING_APP_URL: 'http://sidekick-fixture-staging.vercel.app' },
    { SIDEKICK_STAGING_SUPABASE_URL: 'https://anotherproject.supabase.co' },
    { SIDEKICK_STAGING_PUBLISHABLE_KEY: 'sb_secret_fixture' },
  ])
    assert.throws(() => stagingTarget({ ...env, ...patch }));
});
test('credentials embedded in URLs are rejected without printing their values', () => {
  for (const name of ['SIDEKICK_STAGING_SUPABASE_URL', 'SIDEKICK_STAGING_APP_URL']) {
    const url = new URL(name === 'SIDEKICK_STAGING_APP_URL' ? target.app : target.api);
    url.username = 'private-user';
    url.password = 'private-password';
    assert.throws(
      () => stagingTarget({ ...env, [name]: url.href }),
      (error) => !error.message.includes('private-password'),
    );
  }
});
test('hosted preflight requires real deployed staging config, exact CSP and closed server signup', async () => {
  const result = await verifyStaging(target, mockDeployment());
  assert.equal(result.checks.length, 5);
  for (const patch of [
    { config: { environment: 'local' } },
    { config: { environment: 'production' } },
    { config: { registration: 'public' } },
    { settings: { disable_signup: false } },
    { csp: "connect-src 'self' https://*.supabase.co;" },
    { anonymousStatus: 200 },
    { alteredHtml: true },
  ])
    await assert.rejects(verifyStaging(target, mockDeployment(patch)));
});
test('publishable key mismatch does not log the unexpected deployed value', async () => {
  await assert.rejects(
    verifyStaging(target, mockDeployment({ config: { publishableKey: 'sb_secret_do-not-log' } })),
    (error) => !error.message.includes('sb_secret_do-not-log'),
  );
});
test('Vercel login/protection is a blocker, never a passing deployment', async () => {
  await assert.rejects(
    verifyStaging(target, async () => new Response('Login', { status: 401 })),
    /unavailable or protected/,
  );
});
test('invalid hosting configuration cannot overwrite account or Vercel config', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sidekick-config-'));
  try {
    await mkdir(join(dir, 'public'));
    await writeFile(join(dir, 'public/account-config.json'), 'original-account');
    await writeFile(join(dir, 'vercel.json'), 'original-vercel');
    assert.throws(() =>
      execFileSync(process.execPath, [resolve('scripts/configure-accounts.mjs'), '--hosting'], {
        cwd: dir,
        stdio: 'pipe',
        env: {
          ...process.env,
          SIDEKICK_ENVIRONMENT: 'local',
          SIDEKICK_REGISTRATION: 'private',
          SIDEKICK_SUPABASE_URL: 'http://127.0.0.1:54321',
          SIDEKICK_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_fixture',
        },
      }),
    );
    assert.equal(
      await readFile(join(dir, 'public/account-config.json'), 'utf8'),
      'original-account',
    );
    assert.equal(await readFile(join(dir, 'vercel.json'), 'utf8'), 'original-vercel');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test('staging package is isolated, private and excludes checkout credentials', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sidekick-package-'));
  try {
    for (const name of ['src', 'public', 'scripts', 'supabase/migrations', '.vercel'])
      await mkdir(join(dir, name), { recursive: true });
    for (const name of [
      'package.json',
      'package-lock.json',
      'angular.json',
      'tsconfig.json',
      'tsconfig.app.json',
      'ngsw-config.json',
      '.postcssrc.json',
    ])
      await writeFile(join(dir, name), '{}');
    const original = {
      headers: [
        {
          headers: [
            { key: 'Content-Security-Policy', value: "default-src 'none'; connect-src 'self';" },
          ],
        },
      ],
    };
    await writeFile(join(dir, 'vercel.json'), JSON.stringify(original));
    await writeFile(join(dir, 'public/account-config.json'), '{"enabled":false}');
    await writeFile(join(dir, '.env'), 'SECRET=must-never-ship');
    await writeFile(join(dir, '.vercel/auth.json'), '{"token":"must-never-ship"}');
    await writeFile(join(dir, 'scripts/generate-pwa.mjs'), '// fixture');
    await writeFile(join(dir, 'scripts/build.mjs'), '// fixture');
    await writeFile(join(dir, 'scripts/push-receipt.js'), '// fixture');
    await writeFile(
      join(dir, 'scripts/configure-accounts.mjs'),
      await readFile('scripts/configure-accounts.mjs'),
    );
    for (const name of [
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
    ])
      await writeFile(join(dir, 'supabase/migrations', name), '-- fixture ' + name);
    const output = execFileSync(process.execPath, [resolve('scripts/prepare-staging.mjs')], {
      cwd: dir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, ...env, SIDEKICK_REGISTRATION: 'private' },
    });
    const release = JSON.parse(output);
    assert.ok(release.directory.startsWith(join(dir, 'tmp')));
    assert.equal(release.migrations.length, 17);
    assert.equal(
      await readFile(join(dir, 'public/account-config.json'), 'utf8'),
      '{"enabled":false}',
    );
    assert.deepEqual(JSON.parse(await readFile(join(dir, 'vercel.json'), 'utf8')), original);
    const configured = JSON.parse(
      await readFile(join(release.directory, 'public/account-config.json'), 'utf8'),
    );
    assert.equal(configured.environment, 'staging');
    assert.equal(configured.registration, 'private');
    assert.equal(configured.supabaseUrl, target.api);
    assert.equal(
      JSON.parse(await readFile(join(release.directory, 'vercel.json'), 'utf8')).env
        .VERCEL_PREVIEW_FEEDBACK_ENABLED,
      '0',
    );
    assert.ok(
      (await readFile(join(release.directory, 'vercel.json'), 'utf8')).includes(target.api),
    );
    for (const forbidden of ['.env', '.vercel', 'supabase', 'node_modules', '.git'])
      await assert.rejects(readFile(join(release.directory, forbidden)));
    assert.ok(!output.includes('must-never-ship'));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('package can pin the staging database before a Preview URL exists; verification still requires the real URL', () => {
  const pending = { ...env };
  delete pending.SIDEKICK_STAGING_APP_URL;
  assert.equal(stagingDatabaseTarget(pending).api, target.api);
  assert.throws(() => stagingTarget(pending));
});

test('Preview session is scoped to its host and never sent to the Supabase API', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sidekick-cookie-'));
  try {
    const file = join(dir, 'cookies.json');
    await writeFile(
      file,
      JSON.stringify([
        {
          domain: new URL(target.app).hostname,
          name: '_vercel_jwt',
          value: 'private-fixture-cookie',
          secure: true,
        },
      ]),
      { mode: 0o600 },
    );
    const seen = [];
    const request = previewRequest(target.app, file, async (url, options) => {
      seen.push({ url, cookie: options.headers.get('Cookie') });
      return new Response('ok');
    });
    await request(target.app + '/');
    await request(target.api + '/auth/v1/settings', { headers: { Cookie: 'must-not-leak' } });
    assert.equal(seen[0].cookie, '_vercel_jwt=private-fixture-cookie');
    assert.equal(seen[1].cookie, null);
    assert.throws(() => previewRequest('https://another-preview.vercel.app', file));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
