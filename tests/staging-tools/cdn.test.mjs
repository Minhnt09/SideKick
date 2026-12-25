import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { generateKeyPair, SignJWT } from 'jose';
import { assetPaths, origin, warmCdn } from '../../scripts/cdn-cache.mjs';
import { authorize } from '../../scripts/cdn-auth.mjs';
import handler from '../../api/warm-cdn.mjs';

const hash = createHash('sha1').update('body').digest('hex');
const hashTable = { '/index.html': hash, '/main-123.js': hash, '/media/font-ab.woff2': hash };
test('warmup only visits manifest assets and the public app shell on the production host', async () => {
  const paths = [];
  const report = await warmCdn(async (url, options) => {
    assert.equal(new URL(url).origin, origin);
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers, undefined);
    const path = new URL(url).pathname;
    paths.push(path);
    return new Response(path === '/ngsw.json' ? JSON.stringify({ hashTable }) : 'body', {
      headers: {
        'x-vercel-id': 'hkg1::test',
        'x-vercel-cache': paths.length <= 6 ? 'MISS' : 'HIT',
      },
    });
  });
  assert.deepEqual(
    paths.sort(),
    [...Object.keys(hashTable), '/', '/ngsw-worker.js', '/ngsw.json'].flatMap((p) => [p, p]).sort(),
  );
  assert.equal(report.first.hits, 0);
  assert.deepEqual(report.verified, { hits: 6, total: 6, regions: ['hkg1'] });
});
test('the calendar stylesheet is included in the offline cache warmup', () => {
  const sheet = '/calendar-overview.css';
  assert.ok(assetPaths({ hashTable: { ...hashTable, [sheet]: hash } }).includes(sheet));
});
test('rejects untrusted paths, query strings and account data before warming', () => {
  for (const path of [
    '/api/supabase/users',
    '/account-config.json',
    '//evil.invalid',
    '/icons/../secret.svg',
    '/icons/foo.svg?key',
    '/icons/%2e.svg',
  ]) {
    assert.throws(() => assetPaths({ hashTable: { ...hashTable, [path]: hash } }));
  }
});
test('a different deployment or SPA fallback cannot pass integrity checks', async () => {
  await assert.rejects(
    warmCdn(
      async (url) =>
        new Response(url.endsWith('ngsw.json') ? JSON.stringify({ hashTable }) : 'wrong'),
    ),
    /Unexpected content/,
  );
});
test('only the signed main workflow for the deployed SHA can trigger warming', async () => {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const base = {
    repository_id: '1477499550',
    workflow_ref: 'Minhnt09/SideKick/.github/workflows/warm-cdn.yml@refs/heads/main',
    event_name: 'status',
    sha: 'abc',
    ref: 'refs/heads/main',
  };
  const sign = (fields) =>
    new SignJWT({ ...base, ...fields })
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuer('https://token.actions.githubusercontent.com')
      .setAudience(origin + '/api/warm-cdn')
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(privateKey);
  assert.equal(await authorize(await sign({}), 'abc', publicKey), 200);
  assert.equal(
    await authorize(await sign({ event_name: 'workflow_dispatch' }), 'abc', publicKey),
    200,
  );
  assert.equal(await authorize(await sign({}), 'old', publicKey), 409);
  for (const change of [
    { ref: 'refs/heads/test' },
    { repository_id: '9' },
    { workflow_ref: 'other' },
    { event_name: 'pull_request' },
  ]) {
    assert.equal(await authorize(await sign(change), 'abc', publicKey), 403);
  }
  assert.equal(await authorize('invalid', 'abc', publicKey), 401);
});
test('GET never invokes cache warming', async () => {
  let status;
  await handler(
    { method: 'GET' },
    {
      setHeader() {},
      status(code) {
        status = code;
        return this;
      },
      end() {},
    },
  );
  assert.equal(status, 404);
});
