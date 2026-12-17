import push from 'npm:web-push@3.6.7';
import { createHmac, timingSafeEqual } from 'node:crypto';

export const publicKey =
  'BNsLMXztRwF-UmnHf1WFUQj4hA7XadG2WmYjeHjJD9cCdT5MWr0xDH_aKFoHp-j7xn7xZK0ullqarbOfjosScO0';
const origin = 'https://sidekick-vn.vercel.app';
const message = (test: boolean, receipt?: string, review?: string) =>
  JSON.stringify({
    receipt,
    notification: {
      title: 'SideKick',
      body: test
        ? 'Đây là thông báo thử. Thiết bị này đã nhận được thông báo từ SideKick.'
        : 'Có mục mới cần bạn duyệt. Mở SideKick để xem.',
      icon: '/icons/dark-192.png',
      tag: test ? 'sidekick-test' : review ? 'sidekick-review-' + review : 'sidekick-review',
      data: {
        onActionClick: {
          default: {
            operation: 'openWindow',
            url: '/chi-tieu?inbox=1' + (review ? '#review=' + review : ''),
          },
        },
      },
    },
  });
type Device = {
  review?: string;
  id: string;
  endpoint: string;
  keys: { p256dh: string; auth: string };
};
async function rpc(name: string, args: object) {
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const response = await fetch(Deno.env.get('SUPABASE_URL') + '/rest/v1/rpc/' + name, {
    method: 'POST',
    headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(4000),
  });
  if (!response.ok) throw Error('RPC unavailable');
  return response.status === 204 ? null : response.json();
}
async function report(job: string, target: string | null, result: string) {
  // Telemetry failures must never retry an already accepted message.
  await rpc('record_push_result', { job, target, result }).catch(() =>
    console.warn('Push status unavailable'),
  );
}
export async function deliver(device: Device, test = false, job?: string) {
  let outcome = 'invalid';
  try {
    const url = new URL(device.endpoint);
    if (!['https://web.push.apple.com', 'https://fcm.googleapis.com'].includes(url.origin))
      throw Error('provider');
    // A diagnostics outage must not block the original notification.
    const receipt = job
      ? await rpc('begin_push_receipt', { job, target: device.id }).catch(() => null)
      : null;
    const req = push.generateRequestDetails(
      device,
      message(test, receipt ?? undefined, device.review),
      {
        TTL: test ? 60 : 3600,
        urgency: 'normal',
        vapidDetails: { subject: origin, publicKey, privateKey: Deno.env.get('PUSH_PRIVATE')! },
      },
    );
    outcome = 'network';
    const res = await fetch(url, {
      method: 'POST',
      headers: req.headers,
      body: req.body,
      redirect: 'error',
      signal: AbortSignal.timeout(6000),
    });
    outcome = res.ok
      ? 'accepted'
      : [404, 410].includes(res.status)
        ? 'expired'
        : [401, 403].includes(res.status)
          ? 'auth'
          : res.status === 429
            ? 'limited'
            : res.status >= 500
              ? 'provider'
              : 'rejected';
    await res.body?.cancel().catch(() => {});
    if (res.status === 410 || res.status === 404)
      await rpc('bank_push_expired', { device_id: device.id });
    else if (!res.ok) throw Error('delivery failed');
  } finally {
    if (job) await report(job, device.id, outcome);
  }
}
export async function handler(req: Request) {
  const hook = Deno.env.get('PUSH_HOOK');
  const provided = req.headers.get('x-push-hook') || '';
  if (hook?.length !== 64 || req.method !== 'POST' || !/^[a-f0-9]{64}$/.test(provided))
    return new Response(null, { status: 403 });
  try {
    const { item, test = false } = await req.json();
    if (typeof test !== 'boolean' || typeof item !== 'string')
      return new Response(null, { status: 400 });
    if (!/^[a-f0-9-]{36}$/.test(item)) return new Response(null, { status: 400 });
    const signature = createHmac('sha256', hook)
      .update(test ? 'test:' + item : item)
      .digest('hex');
    if (!timingSafeEqual(bytes(provided), bytes(signature)))
      return new Response(null, { status: 403 });
    // pg_net owns this request after commit, independently of the browser.
    if (test) await new Promise((resolve) => setTimeout(resolve, 30000));
    const devices: Device[] = await rpc(test ? 'claim_push_test' : 'bank_push_targets', { item });
    if (!devices.length) await report(item, null, 'skipped');
    const results = await Promise.allSettled(devices.map((device) => deliver(device, test, item)));
    return new Response(null, { status: results.some((x) => x.status === 'rejected') ? 502 : 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
function bytes(value: string) {
  return new TextEncoder().encode(value);
}
