// Runs alongside Angular's notification handler. Never wait for a page or a sign-in.
(() => {
  async function confirm(proof, received) {
    for (const delay of [0, 1200, 3500]) {
      if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
      try {
        const config = await fetch('/account-config.json', {
          credentials: 'omit',
          redirect: 'error',
          signal: AbortSignal.timeout(3000),
        }).then((response) => response.json());
        if (!config.enabled || !config.apiProxy || !config.publishableKey) return;
        const response = await fetch('/api/supabase/rest/v1/rpc/confirm_push_receipt', {
          method: 'POST',
          credentials: 'omit',
          redirect: 'error',
          headers: { 'Content-Type': 'application/json', apikey: config.publishableKey },
          body: JSON.stringify({ proof, received }),
          signal: AbortSignal.timeout(4000),
        });
        if (response.ok || (response.status < 500 && response.status !== 429)) return;
      } catch {
        // A short network interruption must not hide the original notification.
      }
    }
  }
  self.addEventListener('push', (event) => {
    const received = new Date().toISOString();
    let payload;
    try {
      payload = event.data?.json();
    } catch {
      return;
    }
    const tag = payload?.notification?.tag;
    const review = /^sidekick-review(?:-[0-9a-f-]{36})?$/.test(tag);
    if (review)
      event.waitUntil(
        self.clients.matchAll({ type: 'window' }).then((pages) => {
          for (const page of pages) page.postMessage({ type: 'SIDEKICK_INBOX_CHANGED' });
        }),
      );
    const proof = payload?.receipt;
    if (
      typeof proof !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(proof) ||
      (!review && tag !== 'sidekick-test')
    )
      return;
    event.waitUntil(confirm(proof, received));
  });
})();
