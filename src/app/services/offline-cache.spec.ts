import { afterEach, expect, it, vi } from 'vitest';
import { cacheProbeDelay, warmCache } from './offline-cache';

afterEach(() => {
  vi.unstubAllGlobals();
});

function setup() {
  const worker = {} as ServiceWorker;
  const browser = { onLine: true, serviceWorker: { controller: worker } };
  vi.stubGlobal('navigator', browser);
  return { worker, browser };
}

it('limits warmup to four simultaneous requests and consumes every path once', async () => {
  const { worker } = setup();
  const paths = Array.from({ length: 13 }, (_, i) => '/chunk-' + i + '.js');
  const seen: string[] = [];
  let active = 0;
  let peak = 0;
  vi.stubGlobal('fetch', async (path: string) => {
    seen.push(path);
    peak = Math.max(peak, ++active);
    return {
      ok: true,
      arrayBuffer: async () => {
        await Promise.resolve();
        active--;
      },
    };
  });
  await warmCache(worker, paths);
  expect(peak).toBe(4);
  expect(seen).toEqual(paths);
});

it('stops scheduling on worker replacement and skips offline requests', async () => {
  const { worker, browser } = setup();
  const request = vi.fn(async () => {
    browser.serviceWorker.controller = {} as ServiceWorker;
    return new Response('test');
  });
  vi.stubGlobal('fetch', request);
  browser.onLine = false;
  await warmCache(worker, ['/index.html']);
  expect(request).not.toHaveBeenCalled();
  browser.onLine = true;
  await warmCache(worker, ['/a', '/b', '/c', '/d', '/e']);
  expect(request).toHaveBeenCalledTimes(1);
});

it('keeps probing for a delayed manifest without polling active downloads at high frequency', () => {
  expect(cacheProbeDelay(550, true)).toBe(150);
  expect(cacheProbeDelay(550, false)).toBe(1000);
  expect(cacheProbeDelay(1500, true)).toBe(1000);
  expect(cacheProbeDelay(45000, true)).toBe(10000);
});

it.each([
  { connection: undefined, expected: 6 },
  { connection: { effectiveType: '4g' }, expected: 6 },
  { connection: { effectiveType: '3g' }, expected: 4 },
  { connection: { saveData: true, effectiveType: '4g' }, expected: 4 },
])(
  'ramps up cold installs only after startup, respecting $connection',
  async ({ connection, expected }) => {
    const { browser, worker } = setup();
    Object.assign(browser, { connection });
    const paths = Array.from({ length: 54 }, (_, i) => '/chunk-' + i + '.js');
    const seen: string[] = [];
    let active = 0;
    let completed = 0;
    let earlyPeak = 0;
    let peak = 0;
    vi.stubGlobal('fetch', async (path: string) => {
      seen.push(path);
      active++;
      if (completed < 8) earlyPeak = Math.max(earlyPeak, active);
      peak = Math.max(peak, active);
      return {
        ok: true,
        arrayBuffer: async () => {
          await Promise.resolve();
          active--;
          completed++;
        },
      };
    });
    await warmCache(worker, paths);
    expect(earlyPeak).toBe(4);
    expect(peak).toBe(expected);
    expect(seen).toEqual(paths);
    expect(completed).toBe(paths.length);
  },
);
