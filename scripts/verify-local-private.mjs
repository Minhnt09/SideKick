import { execFileSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';
import assert from 'node:assert/strict';
const env = JSON.parse(
  execFileSync('npx', ['supabase', 'status', '-o', 'json'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }),
);
assert.equal(new URL(env.API_URL).hostname, '127.0.0.1');
const settings = await (
  await fetch(env.API_URL + '/auth/v1/settings', { headers: { apikey: env.PUBLISHABLE_KEY } })
).json();
assert.equal(settings.disable_signup, true, 'Local signup must be closed after rehearsal');
const client = createClient(env.API_URL, env.PUBLISHABLE_KEY, { auth: { persistSession: false } });
const result = await client.auth.signUp({
  email: 'must-not-register@example.test',
  password: 'Fixture-Closed-Signup-934!',
});
assert.equal(result.error?.code, 'signup_disabled');
console.log('Verified local private mode: direct Auth signup is rejected (signup_disabled).');
