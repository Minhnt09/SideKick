// Angular 22 stores the manifest table and each version's assets separately.
// Never combine entries from different releases. Fail closed if the format changes.
type AssetGroup = { name: string; installMode: string; urls: string[] };
type Manifest = { index: string; assetGroups: AssetGroup[] };
export type CacheState = 'loading' | 'ready' | 'degraded' | 'unavailable';

export type CacheProgress = { loaded: number; total: number; hash: string };

export const CACHE_STALL_MS = 45000;

// A slow manifest must not leave the prefetch queue idle for a full second.
// Once downloads begin, warmCache already triggers an immediate recheck on completion.
export function cacheProbeDelay(elapsedMs: number, waitingForManifest: boolean): number {
  if (elapsedMs >= CACHE_STALL_MS) return 10000;
  return elapsedMs < (waitingForManifest ? 1500 : 450) ? 150 : 1000;
}

export async function inspectCache(
  progress: (value: CacheProgress) => void,
  onMissing: (worker: ServiceWorker, paths: string[]) => void,
): Promise<CacheState> {
  const worker = navigator.serviceWorker.controller;
  if (!worker) return 'loading';
  // Auth initialization can finish after controllerchange on a first visit.
  if (!localStorage.getItem('sidekick-account-config')) return 'loading';
  // This diagnostic is served by the controlling worker even without a network.
  const state = await (await fetch('/ngsw/state', { cache: 'no-store' })).text();
  const degraded = /^Driver state: (SAFE_MODE|EXISTING_CLIENTS_ONLY)/m.test(state);
  if (!degraded && !/^Driver state: NORMAL /m.test(state)) return 'unavailable';
  const hash = /^Latest manifest hash: ([a-f0-9]{40})$/m.exec(state)?.[1];
  if (!hash) return degraded ? 'degraded' : 'loading';
  const table = await caches.match('/manifests', { cacheName: 'ngsw:/:db:control' });
  const manifest: Manifest | undefined = table && (await table.json())[hash];
  if (!manifest?.index || !manifest.assetGroups.length) return degraded ? 'degraded' : 'loading';
  let total = 0;
  const missing: string[] = [];
  let hasIndex = false;
  for (const group of manifest.assetGroups) {
    if (group.installMode !== 'prefetch') continue;
    const name = `ngsw:/:${hash}:assets:${group.name}:cache`;
    total += group.urls.length;
    const keys = (await caches.has(name)) ? await (await caches.open(name)).keys() : [];
    // Cache.keys() can preserve SVG fragments such as #tab-0. Cache.match()
    // ignores fragments, but the origin, path and query must still match.
    const urls = new Set(keys.map((key) => key.url.split('#')[0]));
    missing.push(...group.urls.filter((path) => !urls.has(new URL(path, location.origin).href)));
    if (group.urls.includes(manifest.index)) hasIndex = true;
  }
  if (worker !== navigator.serviceWorker.controller) return 'loading';
  if (total) progress({ loaded: total - missing.length, total, hash });
  if (degraded) return 'degraded';
  if (missing.length) onMissing(worker, missing);
  return hasIndex && !missing.length ? 'ready' : 'loading';
}

// Let Angular handle integrity checks and cache writes. These requests only
// bring forward work otherwise queued serially by the worker's idle scheduler.
export async function warmCache(worker: ServiceWorker, paths: string[]): Promise<void> {
  const connection = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;
  const constrained =
    connection?.saveData || (connection?.effectiveType && connection.effectiveType !== '4g');

  const queue = paths.values();
  const extra: Promise<void>[] = [];
  let completed = 0;
  async function consume(): Promise<void> {
    for (const path of queue) {
      if (!navigator.onLine || navigator.serviceWorker.controller !== worker) return;
      try {
        const response = await fetch(path, { mode: 'same-origin', priority: 'low' });
        if (!response.ok) return;
        await response.arrayBuffer();
        // Leave capacity for the initial route during the first two waves.
        // Expand only for a large install, without waiting on any one slow file.
        if (++completed === 8 && paths.length >= 24 && !constrained) {
          extra.push(consume(), consume());
        }
      } catch {
        // The worker still owns retries and fallback. Never infer readiness here.
        return;
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, paths.length) }, consume));
  await Promise.all(extra);
}
