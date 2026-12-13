import { setTimeout as wait } from 'node:timers/promises';
import { origin } from './cdn-cache.mjs';

const endpoint = origin + '/api/warm-cdn';
const url = new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL);
url.searchParams.set('audience', endpoint);
const response = await fetch(url, {
  redirect: 'error',
  headers: { Authorization: 'Bearer ' + process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN },
});
if (!response.ok) throw new Error('GitHub OIDC unavailable');
const { value } = await response.json();
console.log('::add-mask::' + value);
for (let attempt = 1; attempt <= 3; attempt++) {
  const result = await fetch(endpoint, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(55000),
    headers: { Authorization: 'Bearer ' + value },
  });
  if (result.ok && result.headers.get('content-type')?.includes('application/json')) {
    const report = await result.json();
    console.log(report);
    if (report.sha !== process.env.GITHUB_SHA) throw new Error('Unexpected deployment');
    if (report.verified?.hits > 0 && report.verified.hits === report.verified.total) break;
    if (attempt === 3) throw new Error('Some CDN entries still missing');
  }
  if (attempt === 3 || [401, 403].includes(result.status))
    throw new Error('Warmup failed, HTTP ' + result.status);
  await wait(5000 * attempt);
}
