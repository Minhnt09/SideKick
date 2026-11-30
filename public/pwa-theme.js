// Read theme colors from the loaded CSS; manifests/icons are generated from the same tokens.
const scheme = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const theme = scheme.matches ? 'dark' : 'light';
  const manifest = document.querySelector('link[rel="manifest"]');
  if (manifest) manifest.href = '/manifest-' + theme + '.webmanifest';
  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.append(meta); }
  meta.content = getComputedStyle(document.documentElement).getPropertyValue('--calendar-background').trim();
  const icon = document.querySelector('link[rel="apple-touch-icon"]');
  if (icon) icon.href = '/icons/' + theme + '-180.png';
}
applyTheme();
scheme.addEventListener('change', applyTheme);
