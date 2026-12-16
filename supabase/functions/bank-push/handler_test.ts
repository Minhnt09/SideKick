import { handler } from './handler.ts';
import { createHmac, createECDH, randomBytes } from 'node:crypto';
import { Buffer } from 'node:buffer';
import assert from 'node:assert/strict';
import ece from 'npm:http_ece@1.2.1';

Deno.test(
  'authorized delivery, encrypted generic payload, provider expiry and isolation',
  async () => {
    const hook = randomBytes(32).toString('hex');
    Deno.env.set('PUSH_HOOK', hook);
    const key = createECDH('prime256v1');
    key.generateKeys();
    Deno.env.set('PUSH_PRIVATE', key.getPrivateKey('base64url'));
    Deno.env.set('SUPABASE_URL', 'https://example.invalid');
    const auth = randomBytes(16);
    const keys = { auth: auth.toString('base64url'), p256dh: key.getPublicKey('base64url') };
    const item = crypto.randomUUID();
    const devices = [
      'web.push.apple.com/abc',
      'fcm.googleapis.com/fcm/send/123',
      'example.org',
    ].map((path) => ({ endpoint: 'https://' + path, id: crypto.randomUUID(), keys }));
    const signature = createHmac('sha256', hook).update(item).digest('hex');
    const saved = globalThis.fetch;
    const proofs = new Map<string, string>();
    const reports: string[] = [];
    let testing = false,
      automatic = false;
    let delivered = 0,
      expired = 0;
    globalThis.fetch = async (input, init) => {
      const url = String(input);
      if (url.endsWith('/begin_push_receipt')) {
        const args = JSON.parse(String(init?.body));
        const proof = crypto.randomUUID();
        proofs.set(devices.find((d) => d.id === args.target)!.endpoint, proof);
        return Response.json(proof);
      }
      if (url.endsWith('/record_push_result')) {
        const body = JSON.parse(String(init?.body));
        assert.deepEqual(Object.keys(body).sort(), ['job', 'result', 'target']);
        reports.push(body.result);
        return new Response(null, { status: 204 });
      }
      if (url.endsWith('/claim_push_test')) return Response.json(devices.slice(0, 1));
      if (url.endsWith('/bank_push_targets'))
        return Response.json(devices.map((d) => ({ ...d, automatic })));
      if (url.endsWith('/bank_push_expired')) {
        assert.equal(JSON.parse(String(init?.body)).device_id, devices[1].id);
        expired++;
        return new Response(null, { status: 204 });
      }
      assert.ok(devices.slice(0, 2).some((d) => d.endpoint === url));
      const decrypted = ece
        .decrypt(Buffer.from(init?.body as Uint8Array), {
          privateKey: key,
          authSecret: auth,
          version: 'aes128gcm',
        })
        .toString();
      const { notification, receipt } = JSON.parse(decrypted);
      assert.ok(typeof receipt === 'string');
      assert.equal(proofs.get(url), receipt);
      assert.ok(!JSON.stringify(notification).includes(receipt));
      assert.equal(
        notification.tag,
        testing ? 'sidekick-test' : automatic ? 'sidekick-auto' : 'sidekick-review',
      );
      assert.equal(
        notification.body,
        testing
          ? 'Đây là thông báo thử. Thiết bị này đã nhận được thông báo từ SideKick.'
          : automatic
            ? 'Đã tự ghi một khoản chi. Mở Hộp thư để xem hoặc hoàn tác.'
            : 'Có mục mới cần bạn duyệt. Mở SideKick để xem.',
      );
      assert.equal(notification.data.onActionClick.default.url, '/chi-tieu?inbox=1');
      assert.ok(!decrypted.includes(item));
      delivered++;
      return new Response(null, { status: url.includes('googleapis') ? 410 : 201 });
    };
    const request = (secret: string) =>
      handler(
        new Request('https://example.invalid', {
          method: 'POST',
          headers: { 'x-push-hook': secret },
          body: JSON.stringify({ item, test: testing }),
        }),
      );
    try {
      assert.equal((await request(hook)).status, 403);
      assert.equal((await request(signature)).status, 502);
      assert.equal(delivered, 2);
      assert.equal(expired, 1);
      assert.deepEqual(reports.sort(), ['accepted', 'expired', 'invalid']);
      devices.pop();
      automatic = true;
      assert.equal((await request(signature)).status, 204);
      testing = true;
      assert.equal((await request(signature)).status, 403);
      const start = performance.now();
      const signedTest = createHmac('sha256', hook)
        .update('test:' + item)
        .digest('hex');
      assert.equal((await request(signedTest)).status, 204);
      assert.ok(performance.now() - start >= 29990);
      assert.equal(delivered, 5);
      assert.equal(reports.at(-1), 'accepted');
    } finally {
      globalThis.fetch = saved;
    }
  },
);
