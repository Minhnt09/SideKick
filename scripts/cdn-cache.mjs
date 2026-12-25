import { createHash } from 'node:crypto';

export const origin = 'https://sidekick-vn.vercel.app';
const staticFile =
  /^\/(?:index\.html|(?:main|chunk)-[\w-]+\.js|styles-[\w-]+\.css|calendar-overview\.css|data-policy\.css|pwa-theme\.js|manifest(?:-light|-dark)?\.webmanifest|icons\/[\w-]+\.(?:svg|png)|media\/[\w-]+\.woff2)$/;

export function assetPaths(manifest) {
  // OCR is opt-in. Its models must not compete with app startup.
  const paths = Object.keys(manifest.hashTable).filter((p) => !/^\/ocr-v6\/[\w.-]+$/.test(p));
  if (
    !paths.includes('/index.html') ||
    !paths.some((p) => p.startsWith('/main-')) ||
    paths.length > 150 ||
    paths.some((p) => !staticFile.test(p) || !/^[a-f0-9]{40}$/.test(manifest.hashTable[p]))
  ) {
    throw new Error('Unexpected static asset list');
  }
  const priority = (p) => (/^\/(?:main-|styles-|pwa-theme)/.test(p) ? 0 : 1);
  return paths.sort((a, b) => priority(a) - priority(b));
}

// No cookies, API paths, redirects or cache-busting query strings.
export async function warmCdn(request = fetch) {
  const started = Date.now();
  const signal = AbortSignal.timeout(45000);
  async function get(path) {
    const response = await request(origin + path, { redirect: 'error', signal });
    if (response.status !== 200) throw new Error('Static request failed: ' + path);
    return response;
  }
  const manifest = await (await get('/ngsw.json')).json();
  const paths = assetPaths(manifest);
  const targets = ['/', '/ngsw-worker.js', ...paths];
  async function pass(files) {
    let hits = 0;
    const regions = new Set();
    const queue = files.values();
    async function consume() {
      for (const path of queue) {
        const response = await get(path);
        const body = await response.arrayBuffer();
        const expected = manifest.hashTable[path === '/' ? '/index.html' : path];
        if (
          !body.byteLength ||
          (expected && createHash('sha1').update(Buffer.from(body)).digest('hex') !== expected)
        ) {
          throw new Error('Unexpected content: ' + path);
        }
        if (response.headers.get('x-vercel-cache') === 'HIT') hits++;
        regions.add(response.headers.get('x-vercel-id')?.split('::')[0] ?? 'unknown');
      }
    }
    await Promise.all(Array.from({ length: 6 }, consume));
    return { hits, total: files.length, regions: [...regions] };
  }
  const first = await pass(targets);
  const verified = await pass([...targets, '/ngsw.json']);
  return { first, verified, elapsedMs: Date.now() - started };
}
