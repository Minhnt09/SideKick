import { test } from 'node:test';
import assert from 'node:assert/strict';
import { productionTarget } from '../../scripts/release/production-target.mjs';
const env = {
  SIDEKICK_PRODUCTION_PROJECT_REF: 'abcdefghijklmnopqrst',
  SIDEKICK_PRODUCTION_PUBLISHABLE_KEY: 'sb_publishable_fixture',
};
test('public release pins existing URL and an explicit production backend', () => {
  assert.deepEqual(productionTarget(env), {
    ref: env.SIDEKICK_PRODUCTION_PROJECT_REF,
    key: env.SIDEKICK_PRODUCTION_PUBLISHABLE_KEY,
    app: 'https://sidekick-vn.vercel.app',
    api: 'https://abcdefghijklmnopqrst.supabase.co',
    registration: 'public',
  });
  assert.equal(
    productionTarget({ ...env, SIDEKICK_REGISTRATION: 'private' }).registration,
    'private',
  );
});
test('public preparation rejects missing backend, staging reuse, secret key and wrong alias', () => {
  for (const patch of [
    { SIDEKICK_PRODUCTION_PROJECT_REF: undefined },
    { SIDEKICK_PRODUCTION_PROJECT_REF: 'invalid' },
    { SIDEKICK_PRODUCTION_PUBLISHABLE_KEY: 'sb_secret_fixture' },
    { SIDEKICK_PRODUCTION_APP_URL: 'https://other.vercel.app' },
    { SIDEKICK_REGISTRATION: 'anything' },
  ])
    assert.throws(() => productionTarget({ ...env, ...patch }));
});

test('production package uses isolated config and exact CSP without changing checkout', async () => {
  const { execFileSync } = await import('node:child_process');
  const { readFile, rm } = await import('node:fs/promises');
  const { join } = await import('node:path');
  const before = await Promise.all(
    ['public/account-config.json', 'vercel.json'].map((p) => readFile(p, 'utf8')),
  );
  const result = JSON.parse(
    execFileSync(process.execPath, ['scripts/prepare-production.mjs'], {
      encoding: 'utf8',
      env: { ...process.env, ...env, SIDEKICK_REGISTRATION: 'public' },
    }),
  );
  try {
    const config = JSON.parse(
      await readFile(join(result.directory, 'public/account-config.json'), 'utf8'),
    );
    assert.equal(config.enabled, true);
    assert.equal(config.environment, 'production');
    assert.equal(config.registration, 'public');
    assert.equal(config.emailConfirmationRequired, false);
    assert.equal(config.apiProxy, true);
    assert.equal(config.googleEnabled, false);
    assert.equal(config.supabaseUrl, 'https://abcdefghijklmnopqrst.supabase.co');
    const hosting = JSON.parse(await readFile(join(result.directory, 'vercel.json'), 'utf8'));
    assert.ok(
      hosting.headers[0].headers
        .find((h) => h.key === 'Content-Security-Policy')
        .value.includes("connect-src 'self' https://abcdefghijklmnopqrst.supabase.co;"),
    );
    assert.equal(result.databaseOrDeploymentChanged, false);
    assert.equal(result.migrations.length, 12);
    assert.deepEqual(
      await Promise.all(
        ['public/account-config.json', 'vercel.json'].map((p) => readFile(p, 'utf8')),
      ),
      before,
    );
  } finally {
    await rm(result.directory, { recursive: true, force: true });
  }
});

test('approved promotion permits production packaging while staging fixtures are forbidden', async () => {
  const { assertStagingRole } = await import('../../scripts/staging/role-guard.mjs');
  const ref = 'fcnosvzmzwtqlufpbelr';
  const config = { ...env, SIDEKICK_PRODUCTION_PROJECT_REF: ref };
  assert.throws(
    () => productionTarget(config, { projects: { [ref]: 'staging' } }),
    /explicitly promoted/,
  );
  assert.equal(productionTarget(config, { projects: { [ref]: 'production' } }).ref, ref);
  assert.throws(
    () => assertStagingRole(ref, { projects: { [ref]: 'production' } }),
    /workflow blocked/,
  );
});
