import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { randomUUID } from 'node:crypto';

test('push refreshes open pages without leaking the proof or relying on diagnostics', async () => {
  const messages = [];
  const reports = [];
  let listener;
  const script = await readFile(new URL('../../scripts/push-receipt.js', import.meta.url), 'utf8');
  runInNewContext(script, {
    self: {
      addEventListener: (type, callback) => {
        if (type === 'push') listener = callback;
      },
      clients: {
        matchAll: async () => [
          { postMessage: (message) => messages.push(JSON.stringify(message)) },
        ],
      },
    },
    AbortSignal,
    fetch: async (url, request) => {
      if (url === '/account-config.json')
        return Response.json({ enabled: true, apiProxy: true, publishableKey: 'test' });
      reports.push(JSON.parse(request.body));
      return new Response(null, { status: 204 });
    },
  });
  const dispatch = async (tag, receipt) => {
    const waits = [];
    listener({
      data: { json: () => ({ notification: { tag }, receipt }) },
      waitUntil: (p) => waits.push(p),
    });
    await Promise.all(waits);
  };
  const proof = randomUUID();
  await dispatch('sidekick-review-' + randomUUID(), proof);
  await dispatch('sidekick-review-' + randomUUID());
  await dispatch('sidekick-test');
  await dispatch('sidekick-review-unknown', proof);
  assert.deepEqual(messages, Array(2).fill('{"type":"SIDEKICK_INBOX_CHANGED"}'));
  assert.equal(reports.length, 1);
  assert.equal(reports[0].proof, proof);
});
