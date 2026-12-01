// Technical state only. No account IDs, email, tokens, content or command bodies.
export function summarizeHealth(rows, now = new Date()) {
  const allowed = new Set(['auth', 'auth_service', 'error', 'conflict', 'readonly']);
  const events = rows
    .filter((r) => allowed.has(r.code))
    .map((r) => ({ code: r.code, count: Number(r.count), pending: Number(r.pending) }));
  if (
    events.some(
      (r) =>
        !Number.isSafeInteger(r.count) ||
        r.count < 0 ||
        !Number.isSafeInteger(r.pending) ||
        r.pending < 0,
    )
  )
    throw new Error('Invalid technical counters');
  return {
    environment: 'hosted-staging',
    project: 'fcnosvzmzwtqlufpbelr',
    checkedAt: now.toISOString(),
    windowMinutes: 10,
    needsAttention: events.some((r) => r.count > 0),
    events,
  };
}
export async function deliverHealth(report, env, request = fetch) {
  if (env.SIDEKICK_ALERT_APPROVED !== '1')
    throw new Error('An explicitly approved alert destination is required');
  const url = new URL(env.SIDEKICK_ALERT_WEBHOOK_URL);
  if (url.protocol !== 'https:' || url.username || url.password)
    throw new Error('Alert destination must use HTTPS');
  const response = await request(url, {
    method: 'POST',
    redirect: 'error',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(report),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error('Alert delivery failed');
  // HTTP acceptance alone does not prove that the intended person received it.
  return { accepted: true, recipientReceiptVerified: false };
}
