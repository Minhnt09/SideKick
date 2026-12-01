import { mkdir, open, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { deliverHealth } from './health.mjs';
// Persist this directory between scheduler runs. Only technical fingerprints are stored.
export async function deliverHealthOnce(report, env, stateFile, request = fetch, now = Date.now()) {
  if (env.SIDEKICK_ALERT_APPROVED !== '1')
    throw new Error('An explicitly approved alert destination is required');
  const url = new URL(env.SIDEKICK_ALERT_WEBHOOK_URL);
  if (url.protocol !== 'https:' || url.username || url.password)
    throw new Error('Alert destination must use HTTPS');
  const destination = createHash('sha256').update(url.href).digest('hex');
  const incident = report.needsAttention
    ? report.events
        .filter((e) => e.count > 0)
        .map((e) => e.code)
        .sort()
        .join(',')
    : '';
  await mkdir(dirname(stateFile), { recursive: true, mode: 0o700 });
  const lock = stateFile + '.lock';
  try {
    const info = await stat(lock);
    if (now - info.mtimeMs > 300000) await rm(lock, { force: true });
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  let handle;
  try {
    handle = await open(lock, 'wx', 0o600);
  } catch (error) {
    if (error.code === 'EEXIST') return { accepted: false, skipped: 'running' };
    throw error;
  }
  try {
    let previous;
    try {
      previous = JSON.parse(await readFile(stateFile, 'utf8'));
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    if (!incident && (!previous || previous.destination !== destination || !previous.incident))
      return { accepted: false, skipped: 'healthy' };
    if (
      previous?.destination === destination &&
      previous.incident === incident &&
      now - previous.sentAt < 600000
    )
      return { accepted: false, skipped: 'cooldown' };
    const result = await deliverHealth(report, env, request);
    const temporary = stateFile + '.new';
    await writeFile(temporary, JSON.stringify({ destination, incident, sentAt: now }), {
      mode: 0o600,
    });
    await rename(temporary, stateFile);
    return result;
  } finally {
    await handle.close();
    await rm(lock, { force: true });
  }
}
