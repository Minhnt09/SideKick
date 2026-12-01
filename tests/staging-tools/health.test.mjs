import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarizeHealth, deliverHealth } from '../../scripts/staging/health.mjs';
test('monitor strips identity/content and recognizes technical incidents', () => {
  const r = summarizeHealth([
    {
      code: 'readonly',
      count: 2,
      pending: 1,
      email: 'private@example.test',
      body: 'private-note',
      user_id: 'private-id',
    },
    { code: 'arbitrary', count: 1, pending: 0 },
    { code: 'auth_service', count: 1, pending: 0, email: 'private@example.test' },
  ]);
  assert.equal(r.needsAttention, true);
  assert.equal(r.events.length, 2);
  assert.ok(!JSON.stringify(r).includes('private'));
  assert.throws(() => summarizeHealth([{ code: 'error', count: 'bad', pending: 0 }]));
});
test('delivery requires explicit destination authorization and does not follow redirects', async () => {
  let sent = 0;
  const req = async (_url, options) => {
    sent++;
    assert.equal(options.redirect, 'error');
    return new Response('', { status: 202 });
  };
  await assert.rejects(deliverHealth({}, {}, req), /approved/);
  assert.equal(sent, 0);
  const env = {
    SIDEKICK_ALERT_APPROVED: '1',
    SIDEKICK_ALERT_WEBHOOK_URL: 'https://fixture.invalid/webhook',
  };
  assert.deepEqual(await deliverHealth({}, env, req), {
    accepted: true,
    recipientReceiptVerified: false,
  });
  assert.equal(sent, 1);
  await assert.rejects(
    deliverHealth({}, env, async () => new Response('', { status: 500 })),
    /delivery failed/,
  );
});

test('persistent delivery deduplicates concurrent runs, retries failures and emits recovery once', async () => {
  const { deliverHealthOnce } = await import('../../scripts/staging/health-delivery.mjs');
  const { mkdtemp, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = await mkdtemp(join(tmpdir(), 'sidekick-alert-'));
  const env = {
    SIDEKICK_ALERT_APPROVED: '1',
    SIDEKICK_ALERT_WEBHOOK_URL: 'https://fixture.invalid/secret',
  };
  const incident = summarizeHealth([{ code: 'auth', count: 1, pending: 2 }]);
  const clean = summarizeHealth([]);
  let sent = 0;
  const request = async () => {
    sent++;
    return new Response('', { status: 202 });
  };
  const state = join(dir, 'state.json');
  const now = Date.now();
  try {
    assert.equal((await deliverHealthOnce(clean, env, state, request, now)).skipped, 'healthy');
    await assert.rejects(
      deliverHealthOnce(incident, env, state, async () => new Response('', { status: 500 }), now),
    );
    const runs = await Promise.all([
      deliverHealthOnce(incident, env, state, request, now),
      deliverHealthOnce(incident, env, state, request, now),
    ]);
    assert.equal(runs.filter((r) => r.accepted).length, 1);
    assert.equal(
      (await deliverHealthOnce(incident, env, state, request, now + 1000)).skipped,
      'cooldown',
    );
    assert.equal(
      (await deliverHealthOnce(incident, env, state, request, now + 600001)).accepted,
      true,
    );
    assert.equal(
      (await deliverHealthOnce(clean, env, state, request, now + 600002)).accepted,
      true,
    );
    assert.equal(
      (await deliverHealthOnce(clean, env, state, request, now + 600003)).skipped,
      'healthy',
    );
    assert.equal(sent, 3);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
