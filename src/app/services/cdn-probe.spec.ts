import { expect, it } from 'vitest';
import { cdnHeaders } from './cdn-probe';

it('extracts only the first Vercel region and never exposes request IDs', () => {
  const headers = new Headers({ 'x-vercel-id': 'sin1:hkg1::private-id', 'x-vercel-cache': 'MISS' });
  expect(cdnHeaders(headers)).toEqual({ region: 'sin1', cache: 'MISS' });
});

it('does not reinterpret stale or absent CDN headers as a miss', () => {
  expect(cdnHeaders(new Headers({ 'x-vercel-cache': 'STALE' }))).toEqual({
    region: 'Không rõ',
    cache: 'STALE',
  });
  expect(cdnHeaders(new Headers({ 'x-vercel-id': 'bad', 'x-vercel-cache': 'unexpected' }))).toEqual(
    { region: 'Không rõ', cache: 'Không rõ' },
  );
});
