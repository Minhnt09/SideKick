// Angular 22 stores the manifest table and each version's assets separately.
// Never combine entries from different releases. Fail closed if the format changes.
type AssetGroup = { name: string; installMode: string; urls: string[] };
type Manifest = { index: string; assetGroups: AssetGroup[] };
export type CacheState = 'loading' | 'ready' | 'degraded' | 'unavailable';

export async function inspectCache(
  onMissing: (worker: ServiceWorker, paths: string[]) => void,
): Promise<CacheState> {
  const worker = navigator.serviceWorker.controller;
  if (!worker) return 'loading';
  // Auth initialization can finish after controllerchange on a first visit.
  if (!localStorage.getItem('sidekick-account-config')) return 'loading';
  // This diagnostic is served by the controlling worker even without a network.
  const state = await (await fetch('/ngsw/state', { cache: 'no-store' })).text();
  if (/^Driver state: (SAFE_MODE|EXISTING_CLIENTS_ONLY)/m.test(state)) return 'degraded';
  if (!/^Driver state: NORMAL /m.test(state)) return 'unavailable';
  const hash = /^Latest manifest hash: ([a-f0-9]{40})$/m.exec(state)?.[1];
  if (!hash) return 'loading';
  const table = await caches.match('/manifests', { cacheName: 'ngsw:/:db:control' });
  const manifest: Manifest | undefined = table && (await table.json())[hash];
  if (!manifest?.index || !manifest.assetGroups.length) return 'loading';
  let hasIndex = false;
  for (const group of manifest.assetGroups) {
    if (group.installMode !== 'prefetch') continue;
    const name = `ngsw:/:${hash}:assets:${group.name}:cache`;
    if (!(await caches.has(name))) return 'loading';
    const keys = await (await caches.open(name)).keys();
    // Cache.keys() can preserve SVG fragments such as #tab-0. Cache.match()
    // ignores fragments, but the origin, path and query must still match.
    const urls = new Set(keys.map((key) => key.url.split('#')[0]));
    const missing = group.urls.filter((path) => !urls.has(new URL(path, location.origin).href));
    if (missing.length) {
      onMissing(worker, missing);
      return 'loading';
    }
    if (group.urls.includes(manifest.index)) hasIndex = true;
  }
  return hasIndex && worker === navigator.serviceWorker.controller ? 'ready' : 'loading';
}

// Let Angular handle integrity checks and cache writes. These requests only
// bring forward work otherwise queued serially by the worker's idle scheduler.
export async function warmCache(worker: ServiceWorker, paths: string[]): Promise<void> {
  const queue = paths.values();
  async function consume() {
    for (const path of queue) {
      if (!navigator.onLine || navigator.serviceWorker.controller !== worker) return;
      try {
        const response = await fetch(path, { mode: 'same-origin', priority: 'low' });
        if (!response.ok) return;
        await response.arrayBuffer();
      } catch {
        // The worker still owns retries and fallback. Never infer readiness here.
        return;
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, paths.length) }, consume));
}
