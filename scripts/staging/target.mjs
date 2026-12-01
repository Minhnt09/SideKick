import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
export function stagingDatabaseTarget(env) {
  const ref = env.SIDEKICK_STAGING_PROJECT_REF;
  assert.ok(/^[a-z0-9]{20}$/.test(ref ?? ''), 'Missing or invalid staging project ref');
  const api = new URL(env.SIDEKICK_STAGING_SUPABASE_URL ?? 'https://' + ref + '.supabase.co');
  assert.equal(
    api.origin,
    'https://' + ref + '.supabase.co',
    'Staging API must match the approved project ref',
  );
  assert.ok(
    api.href === api.origin + '/' && !api.username && !api.password,
    'Staging API must be a plain origin without credentials',
  );
  assert.notEqual(
    ref,
    env.SIDEKICK_PRODUCTION_PROJECT_REF,
    'Staging and production project refs must differ',
  );
  const key = env.SIDEKICK_STAGING_PUBLISHABLE_KEY;
  assert.ok(
    typeof key === 'string' && key.startsWith('sb_publishable_'),
    'A staging publishable key is required',
  );
  return { ref, api: api.origin, key };
}
export function stagingTarget(env) {
  const database = stagingDatabaseTarget(env);
  const app = new URL(env.SIDEKICK_STAGING_APP_URL);
  assert.equal(app.protocol, 'https:', 'Staging app requires HTTPS');
  assert.ok(app.href === app.origin + '/', 'Staging app must be a plain origin');
  assert.ok(!app.username && !app.password, 'Credentials must not appear in URLs');
  assert.ok(
    ![
      'sidekick-vn.vercel.app',
      'sidekick-theta-eight.vercel.app',
      'sidekick-minh-nt.vercel.app',
      'sidekick-git-main-minh-nt.vercel.app',
    ].includes(app.hostname),
    'Known production hostname is forbidden',
  );
  if (env.SIDEKICK_PRODUCTION_APP_URL)
    assert.notEqual(
      app.origin,
      new URL(env.SIDEKICK_PRODUCTION_APP_URL).origin,
      'Production app is forbidden',
    );
  return { ...database, app: app.origin };
}
export async function verifyStaging(target, request = fetch) {
  const checks = [];
  async function check(name, action) {
    await action();
    checks.push(name);
  }
  async function get(url, options) {
    const response = await request(url, {
      ...options,
      redirect: 'error',
      signal: AbortSignal.timeout(20000),
    });
    return response;
  }
  await check('app-https-and-csp', async () => {
    const response = await get(target.app + '/');
    assert.equal(
      response.status,
      200,
      'Staging app is unavailable or protected; do not bypass its access controls',
    );
    const csp = response.headers.get('content-security-policy') ?? '';
    const sources = csp
      .split(';')
      .map((s) => s.trim())
      .find((s) => s.startsWith('connect-src '))
      ?.split(/\s+/)
      .slice(1);
    assert.ok(
      sources?.length === 2 && sources.includes("'self'") && sources.includes(target.api),
      'CSP must allow exactly this staging API',
    );
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  });
  await check('deployed-account-config', async () => {
    const response = await get(target.app + '/account-config.json', { cache: 'no-store' });
    assert.equal(response.status, 200);
    const config = await response.json();
    assert.equal(config.enabled, true);
    assert.equal(
      config.environment,
      'staging',
      'A local or production configuration cannot count as hosted staging',
    );
    assert.equal(config.registration, 'private', 'Staging public registration must stay closed');
    assert.ok(config.supabaseUrl === target.api, 'Deployed Supabase origin does not match staging');
    assert.ok(
      config.publishableKey === target.key,
      'Deployed publishable key does not match staging',
    );
  });
  await check('signup-disabled-on-server', async () => {
    const response = await get(target.api + '/auth/v1/settings', {
      headers: { apikey: target.key },
    });
    assert.equal(response.status, 200, 'Cannot verify Auth settings with this publishable key');
    const settings = await response.json();
    assert.equal(settings.disable_signup, true, 'Server signup is open');
  });
  await check('anonymous-tables-and-rpc-denied', async () => {
    for (const path of [
      'tasks?select=id&limit=1',
      'expenses?select=id&limit=1',
      'notes?select=id&limit=1',
    ]) {
      const response = await get(target.api + '/rest/v1/' + path, {
        headers: { apikey: target.key },
      });
      assert.ok([401, 403].includes(response.status), 'Anonymous table access must be denied');
    }
    const response = await get(target.api + '/rest/v1/rpc/account_snapshot', {
      method: 'POST',
      headers: { apikey: target.key, 'Content-Type': 'application/json' },
      body: '{}',
    });
    assert.ok([401, 403].includes(response.status), 'Anonymous snapshot access must be denied');
  });
  await check('pwa-shell-without-api-cache', async () => {
    const response = await get(target.app + '/ngsw.json');
    assert.equal(response.status, 200);
    const manifest = await response.json();
    assert.deepEqual(
      manifest.dataGroups,
      [],
      'API responses must not be cached by the service worker',
    );
    assert.ok(manifest.hashTable['/index.html']);
    const shell = await get(target.app + '/index.html');
    assert.equal(shell.status, 200);
    assert.equal(
      createHash('sha1')
        .update(await shell.text())
        .digest('hex'),
      manifest.hashTable['/index.html'],
      'Deployed HTML differs from the service worker manifest; check Preview Toolbar injection',
    );
    const route = await get(target.app + '/sao-luu');
    assert.equal(route.status, 200);
    assert.ok(
      (await route.text()).includes('<app-root'),
      'SPA rewrite must reach the Angular shell',
    );
  });
  return {
    environment: 'hosted-staging',
    app: target.app,
    supabaseProject: target.ref,
    verifiedAt: new Date().toISOString(),
    checks,
  };
}
