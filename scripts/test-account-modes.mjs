import { spawnSync, execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
const modes = process.argv.slice(2);
if (!modes.length) modes.push('private', 'public', 'instant');
if (modes.some(mode => !['private', 'public', 'instant'].includes(mode)))
  throw Error('Usage: node scripts/test-account-modes.mjs [private public instant]');
const original = readFileSync('supabase/config.jsonc');
// This runner never targets linked/hosted projects and never resets the local database.
const local = JSON.parse(execFileSync('npx', ['supabase', 'status', '-o', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }));
if (new URL(local.API_URL).hostname !== '127.0.0.1') throw Error('Local only');
function run(command, args, env = {}) {
  const result = spawnSync(command, args, { stdio: args[0] === 'supabase' ? ['ignore', 'pipe', 'pipe'] : 'inherit', env: { ...process.env, ...env } });
  if (result.status !== 0) throw Error(`${command} failed (${result.status ?? result.signal})`);
}
let failed = false;
try {
  for (const mode of modes) {
    run('node', ['scripts/local-auth-mode.mjs', mode]);
    run('npx', ['supabase', 'stop']);
    run('npx', ['supabase', 'start']);
    const settings = await (await fetch(local.API_URL + '/auth/v1/settings', { headers: { apikey: local.PUBLISHABLE_KEY } })).json();
    if (settings.disable_signup !== (mode === 'private') || settings.mailer_autoconfirm !== (mode === 'instant'))
      throw Error('Auth configuration did not apply');
    run('npx', ['playwright', 'test', '--config', 'playwright.accounts.config.ts'], { SIDEKICK_TEST_AUTH_MODE: mode });
  }
} catch (error) {
  failed = true;
  console.error(error.message);
} finally {
  writeFileSync('supabase/config.jsonc', original);
  try {
    run('npx', ['supabase', 'stop']);
    run('npx', ['supabase', 'start']);
  } catch { failed = true; console.error('Could not restore local Auth. Restart Supabase before continuing.'); }
}
process.exitCode = failed ? 1 : 0;
