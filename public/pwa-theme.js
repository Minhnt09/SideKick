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

// A stalled module download can leave the static shell on screen before Angular starts.
setTimeout(() => {
  if (!document.querySelector('app-root .startup')) return;
  const retry = document.getElementById('startup-retry');
  if (retry) {
    retry.onclick = () => location.reload();
    retry.hidden = false;
  }
  document.documentElement.setAttribute('data-slow-start', '');
}, 5000);
