// Observe the server without signing out the phone or marking a physical test passed.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';
const ref = 'fcnosvzmzwtqlufpbelr';
assert.equal(readFileSync('supabase/.temp/project-ref', 'utf8').trim(), ref);
const account = JSON.parse(readFileSync('tmp/iphone-pwa/credentials.json', 'utf8'));
assert.equal(account.projectRef, ref);
assert.match(account.email, /^iphone-[a-f0-9-]+@example\.test$/);
let keys;
try {
  keys = JSON.parse(
    execFileSync(
      'npx',
      ['supabase', 'projects', 'api-keys', '--remote=' + ref, '--reveal', '-o', 'json'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    ),
  );
} catch {
  throw Error('Cannot read staging key; credential output omitted');
}
const key = keys.find((k) => k.type === 'publishable')?.api_key;
assert.ok(key?.startsWith('sb_publishable_'));
const client = createClient('https://' + ref + '.supabase.co', key, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const session = await client.auth.signInWithPassword({
  email: account.email,
  password: account.password,
});
assert.ok(!session.error && session.data.user.id === account.id, 'Phone fixture login failed');
try {
  const snapshot = await client.rpc('account_snapshot');
  assert.ok(!snapshot.error, 'Phone fixture read failed');
  const baseline = JSON.parse(readFileSync('tmp/iphone-pwa/baseline.json'));
  const added = {};
  for (const table of ['tasks', 'expenses', 'notes'])
    added[table] = snapshot.data[table].filter((r) => !baseline[table].some((b) => b.id === r.id));
  const report = {
    app: account.app,
    supabaseProject: ref,
    observedAt: new Date().toISOString(),
    method: 'User-authenticated hosted API; no phone interaction',
    readOnly: snapshot.data.readOnly === true,
    totals: {
      scheduledTasks: snapshot.data.tasks.filter((r) => r.date).length,
      unscheduledTasks: snapshot.data.tasks.filter((r) => !r.date).length,
      expenses: snapshot.data.expenses.length,
      notes: snapshot.data.notes.length,
    },
    addedSinceProvision: {
      scheduledTasks: added.tasks.filter((r) => r.date).length,
      unscheduledTasks: added.tasks.filter((r) => !r.date).length,
      expenses: added.expenses.length,
      notes: added.notes.length,
      expensesOf12345Vnd: added.expenses.filter((r) => r.amount === 12345).length,
    },
    physicalDeviceResult:
      'awaiting user report; server counts alone do not prove offline close/reopen or iPhone sync',
  };
  writeFileSync(
    'docs/reviews/staging/iphone-server-observation.json',
    JSON.stringify(report, null, 2) + '\n',
  );
  console.log(JSON.stringify(report, null, 2));
} finally {
  await client.auth.signOut({ scope: 'local' });
}
