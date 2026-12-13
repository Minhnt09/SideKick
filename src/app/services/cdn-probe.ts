export const probePath = '/pwa-theme.js';

export function cdnHeaders(headers: Headers) {
  // Only retain the region prefix. The rest is a per-request identifier.
  const region = /^([a-z]{3}\d{1,2})(?=:)/i.exec(headers.get('x-vercel-id') ?? '')?.[1];
  const cache = headers.get('x-vercel-cache')?.toUpperCase();
  return {
    region: region?.toLowerCase() ?? 'Không rõ',
    cache:
      cache && ['HIT', 'MISS', 'STALE', 'BYPASS', 'PRERENDER', 'REVALIDATED'].includes(cache)
        ? cache
        : 'Không rõ',
  };
}

export async function probeCdn(signal: AbortSignal) {
  const response = await fetch(probePath, {
    method: 'HEAD',
    headers: { 'ngsw-bypass': 'true' },
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    signal,
  });
  if (!response.ok) throw new Error('CDN probe failed');
  return { ...cdnHeaders(response.headers), at: new Date() };
}
