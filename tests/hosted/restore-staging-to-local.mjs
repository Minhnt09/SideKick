import { assertStagingRole } from '../../scripts/staging/role-guard.mjs';
// Hosted source -> isolated local PostgreSQL restore drill. Never restores over source.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { randomUUID, randomBytes, createHash } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
const ref = 'fcnosvzmzwtqlufpbelr';
assertStagingRole(ref);
assert.equal(readFileSync('supabase/.temp/project-ref', 'utf8').trim(), ref);
const cli = (args) =>
  JSON.parse(
    execFileSync('npx', ['supabase', ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 8e6,
    }),
  );
const projects = cli(['projects', 'list', '-o', 'json']);
assert.ok(projects.some((p) => p.id === ref && p.name === 'sidekick-staging'));
const env = cli(['status', '-o', 'json']);
assert.equal(new URL(env.DB_URL).hostname, '127.0.0.1');
const keys = cli(['projects', 'api-keys', '--remote=' + ref, '--reveal', '-o', 'json']);
const admin = createClient(
  'https://' + ref + '.supabase.co',
  keys.find((k) => k.name === 'service_role').api_key,
  { auth: { persistSession: false } },
);
const pub = keys.find((k) => k.type === 'publishable').api_key;
const name = 'sidekick_hosted_restore_' + randomUUID().replaceAll('-', '');
const target = new URL(env.DB_URL);
target.pathname = '/' + name;
const dir = 'tmp/' + name;
mkdirSync(dir, { mode: 0o700 });
const sql = (url, q) =>
  execFileSync('psql', [url, '-v', 'ON_ERROR_STOP=1', '-At', '-c', q], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
const users = [];
let created = false;
const report = {
  source: { project: ref, environment: 'hosted-staging' },
  target: { environment: 'isolated-local-postgres', database: name },
  startedAt: new Date().toISOString(),
  checks: [],
};
const check = (s) => report.checks.push(s);
try {
  for (let i = 0; i < 2; i++) {
    const email = `restore-${randomUUID()}@example.test`,
      password = randomBytes(32).toString('base64url');
    const r = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    assert.ok(!r.error);
    users.push(r.data.user.id);
    const client = createClient('https://' + ref + '.supabase.co', pub, {
      auth: { persistSession: false },
    });
    assert.ok(!(await client.auth.signInWithPassword({ email, password })).error);
    const now = new Date().toISOString(),
      common = { created_at: now, updated_at: now, rev: 1 };
    const changes = [
      {
        table: 'tasks',
        id: 'scheduled',
        expectedRev: 0,
        after: {
          ...common,
          id: 'scheduled',
          title: 'Fixture scheduled ' + i,
          date: '2026-11-30',
          start: 540,
          end: 600,
          status: 'todo',
          color: 'blue',
          created_by: 'manual',
        },
      },
      {
        table: 'tasks',
        id: 'unscheduled',
        expectedRev: 0,
        after: {
          ...common,
          id: 'unscheduled',
          title: 'Fixture unscheduled ' + i,
          status: 'todo',
          color: 'blue',
          created_by: 'manual',
        },
      },
      {
        table: 'expenses',
        id: 'expense',
        expectedRev: 0,
        after: {
          ...common,
          id: 'expense',
          date: '2026-11-30',
          text: 'Fixture expense ' + i,
          amount: 45000,
          category: 'other',
          created_by: 'manual',
        },
      },
      {
        table: 'notes',
        id: 'note',
        expectedRev: 0,
        after: {
          ...common,
          id: 'note',
          title: 'Fixture note ' + i,
          body: 'Synthetic restore only',
        },
      },
    ];
    const commandId = randomUUID();
    const result = await client.rpc('apply_command', { command_id: commandId, changes });
    assert.ok(!result.error);
  }
  check('two fixture users and all four record groups committed through hosted user API');
  const script = execFileSync(
    'npx',
    [
      'supabase',
      'db',
      'dump',
      '--remote=' + ref,
      '--schema',
      'auth,public,private,extensions',
      '--dry-run',
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 4e6 },
  );
  const connection = { ...process.env };
  for (const m of script.matchAll(/^export (PG\w+)="([^"\n]*)"$/gm)) connection[m[1]] = m[2];
  assert.ok(connection.PGPASSWORD && connection.PGHOST);
  execFileSync(
    'pg_dump',
    [
      '--format=custom',
      '--role',
      'postgres',
      '--schema=auth',
      '--schema=public',
      '--schema=private',
      '--schema=extensions',
      '--file=' + dir + '/backup.dump',
    ],
    { env: connection, stdio: ['ignore', 'pipe', 'pipe'], timeout: 120000 },
  );
  report.archiveSha256 = createHash('sha256')
    .update(readFileSync(dir + '/backup.dump'))
    .digest('hex');
  check('read-only pg_dump of hosted Auth/public/private/extensions');
  sql(env.DB_URL, 'create database ' + name);
  created = true;
  sql(target.toString(), 'drop schema public');
  const list = execFileSync('pg_restore', ['--list', dir + '/backup.dump'], { encoding: 'utf8' });
  writeFileSync(
    dir + '/restore.list',
    list
      .split('\n')
      .filter((line) => !line.includes('DEFAULT ACL'))
      .join('\n'),
    { mode: 0o600 },
  );
  execFileSync(
    'pg_restore',
    [
      '--use-list=' + dir + '/restore.list',
      '--dbname=' + target.toString(),
      '--no-owner',
      '--exit-on-error',
      dir + '/backup.dump',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'], timeout: 120000 },
  );
  check('archive restored into a newly created local database; source untouched');
  for (const id of users) {
    assert.equal(sql(target.toString(), `select count(*) from auth.users where id='${id}'`), '1');
    for (const [t, count] of [
      ['tasks', 2],
      ['expenses', 1],
      ['notes', 1],
    ])
      assert.equal(
        sql(target.toString(), `select count(*) from public.${t} where user_id='${id}'`),
        String(count),
      );
    assert.equal(
      sql(target.toString(), `select count(*) from private.commands where user_id='${id}'`),
      '1',
    );
    assert.equal(
      sql(target.toString(), `select count(*) from private.versions where user_id='${id}'`),
      '4',
    );
    assert.equal(
      sql(
        target.toString(),
        `set role authenticated;set request.jwt.claim.sub='${id}';select count(*) from public.tasks where user_id='${users.find((x) => x !== id)}'`,
      )
        .split('\n')
        .at(-1),
      '0',
    );
    assert.equal(
      sql(
        target.toString(),
        `set role authenticated;set request.jwt.claim.sub='${id}';select count(*) from public.tasks`,
      )
        .split('\n')
        .at(-1),
      '2',
    );
    assert.match(
      sql(
        target.toString(),
        `set role authenticated;set request.jwt.claim.sub='${id}';select public.account_snapshot()`,
      ),
      /45000/,
    );
  }
  check('restored Auth, four groups, IDs, receipts and versions verified for A/B');
  check(
    'restored RLS: own rows visible, other owner rows invisible; snapshot works as each identity',
  );
  assert.equal(
    sql(
      target.toString(),
      "select count(*) from pg_class where relnamespace='public'::regnamespace and relname in ('tasks','expenses','notes') and relrowsecurity",
    ),
    '3',
  );
  check('all three restored tables have RLS enabled');
  report.status = 'passed';
} catch (e) {
  report.status = 'failed';
  report.failure = 'Restore drill failed; private diagnostic retained only locally';
  writeFileSync(dir + '/error-private.txt', String(e.stderr ?? e.message), { mode: 0o600 });
  throw new Error(report.failure);
} finally {
  if (created) sql(env.DB_URL, 'drop database ' + name + ' with (force)');
  for (const id of users) {
    const r = await admin.auth.admin.deleteUser(id);
    assert.ok(!r.error);
  }
  report.fixtureUsersCleaned = users.length;
  report.localTargetDropped = created;
  report.completedAt = new Date().toISOString();
  report.limitations = [
    'Logical backup of hosted source restored to local PostgreSQL, not hosted PITR/restore-to-new-project',
    'Local SQL identity checks do not prove Auth HTTP login on a hosted restore target',
  ];
  mkdirSync('docs/reviews/staging', { recursive: true });
  writeFileSync(
    'docs/reviews/staging/hosted-source-restore-local.json',
    JSON.stringify(report, null, 2) + '\n',
  );
  if (report.status === 'passed') rmSync(dir, { recursive: true, force: true });
  console.log(JSON.stringify(report));
}
