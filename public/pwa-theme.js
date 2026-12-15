// Blocking same-origin script: resolve the preference before the first paint.
(() => {
  const scheme = matchMedia('(prefers-color-scheme: dark)');
  const valid = (value) => ['light', 'dark'].includes(value);
  let preference = scheme.matches ? 'dark' : 'light';
  try {
    const stored = localStorage.getItem('sidekick-theme');
    if (valid(stored)) preference = stored;
    localStorage.setItem('sidekick-theme', preference);
  } catch { /* Keep this session's initial light/dark choice. */ }
  function applyTheme() {
    const theme = preference;
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.themePreference = preference;
    const manifest = document.querySelector('link[rel="manifest"]');
    if (manifest) manifest.href = '/manifest-' + theme + '.webmanifest';
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.append(meta); }
    const color = getComputedStyle(document.documentElement).getPropertyValue('--calendar-background').trim();
    if (color) meta.content = color;
    const favicon = document.querySelector('link[rel="icon"]');
    if (favicon) favicon.href = '/icons/' + theme + '.svg';
    const icon = document.querySelector('link[rel="apple-touch-icon"]');
    if (icon) icon.href = '/icons/' + theme + '-180.png';
  }
  window.addEventListener('sidekick-theme', (event) => {
    if (!valid(event.detail)) return;
    preference = event.detail;
    try { localStorage.setItem('sidekick-theme', preference); } catch { /* Keep this session's choice. */ }
    applyTheme();
  });
  document.addEventListener('DOMContentLoaded', applyTheme, { once: true });
  applyTheme();
})();

// Overlap the existing configuration read with the app bundle. AuthService
// consumes this once and retains sole responsibility for offline fallback.
const configController = new AbortController();
window.sidekickConfigStart = {
  controller: configController,
  response: fetch('/account-config.json', { cache: 'no-store', signal: configController.signal })
    .catch(() => null),
};

// During a rollout the document may refer to an entry that no longer exists.
// Angular may already be mounted when a lazy account chunk disappears.
function stillStarting() {
  return !document.querySelector('app-root main') &&
    document.querySelector('app-root > .startup, app-root > p[role="alert"]');
}

async function recoverStaleEntry() {
  const entry = document.querySelector('script[type="module"][src^="main-"]');
  if (!entry || location.search || location.hash || !navigator.onLine) return;
  const key = 'sidekick-entry-retry';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const path = new URL(entry.src).pathname;
    if (sessionStorage.getItem(key) === path) return;
    const response = await fetch('/ngsw.json?ngsw-bypass=true&ngsw-cache-bust=' + Date.now(), {
      cache: 'no-store', signal: controller.signal,
    });
    if (!response.ok) return;
    const { hashTable } = await response.json();
    const entries = Object.keys(hashTable).filter(name => /^\/main-[\w-]+\.js$/.test(name));
    if (entries.length !== 1 || entries[0] === path || !stillStarting() || location.search || location.hash) return;
    sessionStorage.setItem(key, path);
    location.reload();
  } catch {
    // Keep manual recovery available offline and when session storage is blocked.
  } finally {
    clearTimeout(timeout);
  }
}

// A stalled module download can leave the static shell on screen before Angular starts.
setTimeout(() => {
  if (!stillStarting()) return;
  void recoverStaleEntry();
  const retry = document.getElementById('startup-retry');
  if (retry) {
    retry.onclick = () => location.reload();
    retry.hidden = false;
  }
  document.documentElement.setAttribute('data-slow-start', '');
}, 5000);

// A failed stylesheet can leave a functioning inbox without layout during rollout.
// Retry only the original same-origin build asset, without reloading user input.
window.addEventListener('error', (event) => {
  const link = event.target;
  if (!(link instanceof HTMLLinkElement) || link.rel !== 'stylesheet' || link.dataset.retried) return;
  const url = new URL(link.href);
  if (url.origin !== location.origin || !/^\/styles-[\w-]+\.css$/.test(url.pathname)) return;
  link.dataset.retried = 'true';
  setTimeout(() => {
    if (!link.isConnected) return;
    url.searchParams.set('retry', '1');
    link.href = url.href;
  }, 500);
}, true);
