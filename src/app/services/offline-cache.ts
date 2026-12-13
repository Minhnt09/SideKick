// Angular 22 stores the manifest table and each version's assets separately.
// Never combine entries from different releases. Fail closed if the format changes.
type AssetGroup = { name: string; installMode: string; urls: string[] };
type Manifest = { index: string; assetGroups: AssetGroup[] };
export type CacheState = 'loading' | 'ready' | 'degraded' | 'unavailable';

export async function inspectCache(): Promise<CacheState> {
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
    if (!group.urls.every((path) => urls.has(new URL(path, location.origin).href)))
      return 'loading';
    if (group.urls.includes(manifest.index)) hasIndex = true;
  }
  return hasIndex && worker === navigator.serviceWorker.controller ? 'ready' : 'loading';
}
