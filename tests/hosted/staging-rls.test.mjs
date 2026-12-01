import { assertStagingRole } from '../../scripts/staging/role-guard.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

// Intentionally separate from the localhost-only suite. Never accept an arbitrary remote target.
const ref = 'fcnosvzmzwtqlufpbelr';
assertStagingRole(ref);
const name = 'sidekick-staging';
const url = `https://${ref}.supabase.co`;
const options = { auth: { persistSession: false, autoRefreshToken: false } };
function cli(args, label) {
  try {
    return JSON.parse(
      execFileSync('npx', ['supabase', ...args], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        maxBuffer: 10_000_000,
      }),
    );
  } catch {
    throw new Error(label + ' failed; credentials and CLI response are omitted');
  }
}
function requireSuccess(result, label) {
  assert.ok(
    !result.error,
    label + ' failed' + (result.error?.code ? ' (' + result.error.code + ')' : ''),
  );
  return result.data;
}
const sql = `select jsonb_build_object(
  'migrations',(select jsonb_agg(jsonb_build_object('version',version,'name',name) order by version) from supabase_migrations.schema_migrations),
  'tables',(select jsonb_agg(jsonb_build_object('name',c.relname,'rls',c.relrowsecurity,
    'authenticatedRead',has_table_privilege('authenticated',c.oid,'SELECT'),
    'directWriteRevoked',not has_table_privilege('authenticated',c.oid,'INSERT,UPDATE,DELETE'),
    'anonymousRevoked',not has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE'),
    'primaryKey',(select jsonb_agg(a.attname order by k.ord) from pg_constraint p cross join lateral unnest(p.conkey) with ordinality k(attnum,ord) join pg_attribute a on a.attrelid=p.conrelid and a.attnum=k.attnum where p.conrelid=c.oid and p.contype='p')) order by c.relname)
    from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in ('tasks','expenses','notes')),
  'policies',(select jsonb_agg(jsonb_build_object('table',tablename,'name',policyname,'command',cmd,'predicate',qual) order by tablename) from pg_policies where schemaname='public' and tablename in ('tasks','expenses','notes')),
  'columns',(select jsonb_agg(jsonb_build_object('table',table_name,'column',column_name,'type',data_type) order by table_name,ordinal_position) from information_schema.columns where table_schema='public' and table_name in ('tasks','expenses','notes')),
  'functions',(select jsonb_agg(jsonb_build_object('name',p.proname,'securityDefiner',p.prosecdef,'settings',p.proconfig,
    'authenticatedExecute',has_function_privilege('authenticated',p.oid,'EXECUTE'),
    'anonymousRevoked',not has_function_privilege('anon',p.oid,'EXECUTE')) order by p.proname)
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('account_snapshot','apply_command','delete_my_account','report_sync_state'))
) as evidence;`;
const report = {
  environment: 'hosted-staging',
  project: { ref, name, url },
  verifiedAt: new Date().toISOString(),
  migrations: [],
  checks: [],
  cleanup: [],
};
const run = 'rls-' + randomUUID();
const timestamp = new Date().toISOString();
const tables = ['tasks', 'expenses', 'notes'];
function row(table, id, rev = 1) {
  const common = { id, rev, created_at: timestamp, updated_at: timestamp };
  if (table === 'tasks')
    return {
      ...common,
      title: 'Staging fixture task',
      date: '2026-11-30',
      start: 540,
      end: 600,
      status: 'todo',
      color: 'blue',
      created_by: 'manual',
    };
  if (table === 'expenses')
    return {
      ...common,
      date: '2026-11-30',
      text: 'Staging fixture expense',
      amount: 45000,
      category: 'food',
      created_by: 'manual',
    };
  return { ...common, title: 'Staging fixture note', body: 'Synthetic RLS test data only' };
}
function change(table, after, expectedRev = 0, id = after?.id) {
  return { table, id, expectedRev, after };
}
async function send(client, changes, id = randomUUID()) {
  return client.rpc('apply_command', { command_id: id, changes });
}

test('hosted sidekick-staging: migrations, closed signup and A/B ownership via Auth/PostgREST', async (t) => {
  const created = [];
  let admin;
  async function check(label, action) {
    await t.test(label, async () => {
      try {
        await action();
        report.checks.push({ name: label, passed: true });
      } catch (error) {
        report.checks.push({ name: label, passed: false });
        throw error;
      }
    });
  }
  try {
    assert.equal(
      readFileSync('supabase/.temp/project-ref', 'utf8').trim(),
      ref,
      'Linked project mismatch; no writes allowed',
    );
    const raw = cli(['projects', 'list', '-o', 'json'], 'Project verification');
    const projects = Array.isArray(raw) ? raw : raw.projects;
    const project = projects?.find((p) => p.id === ref);
    assert.ok(
      project && project.name === name,
      'Hosted project identity mismatch; no writes allowed',
    );
    report.project.status = project.status;
    const schema = cli(
      ['db', 'query', '--remote=' + ref, '--read-only', sql, '-o', 'json'],
      'Schema verification',
    ).rows?.[0]?.evidence;
    report.schema = schema;
    await check(
      'both migrations recorded, typed schema and ownership constraints verified',
      async () => {
        assert.ok(schema, 'Missing schema evidence');
        assert.deepEqual(
          schema.migrations.map((m) => m.version),
          ['202611300001', '202611300002', '202612010003'],
        );
        assert.equal(schema.tables.length, 3);
        for (const table of schema.tables) {
          assert.equal(table.rls, true);
          assert.equal(table.authenticatedRead, true);
          assert.equal(table.directWriteRevoked, true);
          assert.equal(table.anonymousRevoked, true);
          assert.deepEqual(table.primaryKey, ['user_id', 'id']);
        }
        assert.equal(schema.policies.length, 3);
        for (const policy of schema.policies) {
          assert.equal(policy.command, 'SELECT');
          assert.ok(policy.predicate.includes('auth.uid()'));
        }
        assert.equal(schema.functions.length, 4);
        for (const f of schema.functions) {
          assert.equal(f.securityDefiner, true);
          assert.equal(f.authenticatedExecute, true);
          assert.equal(f.anonymousRevoked, true);
          assert.ok(f.settings.some((s) => s === 'search_path=""'));
        }
        for (const [table, column, type] of [
          ['tasks', 'date', 'date'],
          ['tasks', 'start', 'integer'],
          ['tasks', 'end', 'integer'],
          ['expenses', 'date', 'date'],
          ['expenses', 'amount', 'integer'],
        ]) {
          assert.equal(
            schema.columns.find((c) => c.table === table && c.column === column)?.type,
            type,
          );
        }
        for (const file of [
          '202611300001_accounts.sql',
          '202611300002_sync_controls.sql',
          '202612010003_oauth_reauthentication.sql',
        ])
          report.migrations.push({
            file,
            sha256: createHash('sha256')
              .update(readFileSync('supabase/migrations/' + file))
              .digest('hex'),
          });
      },
    );
    assert.ok(
      report.checks.every((c) => c.passed),
      'Schema verification must pass before any fixture writes',
    );
    // CLI stdout (including keys), credentials and sessions stay in this process only.
    const keyResult = cli(
      ['projects', 'api-keys', '--remote=' + ref, '--reveal', '-o', 'json'],
      'Staging API key access',
    );
    const keys = Array.isArray(keyResult) ? keyResult : (keyResult.api_keys ?? keyResult.keys);
    const publicKey =
      keys?.find((k) => k.type === 'publishable')?.api_key ??
      keys?.find((k) => k.name === 'anon')?.api_key;
    const adminKey =
      keys?.find((k) => k.name === 'service_role')?.api_key ??
      keys?.find((k) => k.type === 'secret')?.api_key;
    assert.ok(
      publicKey && adminKey && !adminKey.includes('*'),
      'Required staging keys are unavailable',
    );
    async function authSettings() {
      const response = await fetch(url + '/auth/v1/settings', {
        headers: { apikey: publicKey },
        signal: AbortSignal.timeout(20000),
      });
      assert.equal(response.status, 200, 'Cannot verify Auth settings');
      return response.json();
    }
    await check('public signup is disabled on hosted Auth', async () => {
      const settings = await authSettings();
      report.auth = {
        disable_signup: settings.disable_signup,
        mailer_autoconfirm: settings.mailer_autoconfirm,
      };
      assert.equal(settings.disable_signup, true);
    });
    assert.ok(report.auth?.disable_signup, 'Do not create fixtures while signup is open');
    admin = createClient(url, adminKey, options);
    const anonymous = createClient(url, publicKey, options);
    async function account(label) {
      const email = `sidekick-${run}-${label}@example.test`,
        password = randomBytes(32).toString('base64url');
      const user = requireSuccess(
        await admin.auth.admin.createUser({ email, password, email_confirm: true }),
        'Fixture account ' + label,
      ).user;
      assert.ok(user?.id, 'Missing fixture user');
      created.push(user.id);
      const client = createClient(url, publicKey, options);
      requireSuccess(
        await client.auth.signInWithPassword({ email, password }),
        'Fixture sign-in ' + label,
      );
      return { client, user };
    }
    const a = await account('a'),
      b = await account('b');
    await check('anonymous table reads and mutation/snapshot RPCs are denied', async () => {
      for (const table of tables) {
        const result = await anonymous.from(table).select('id').eq('id', run);
        assert.equal(result.error?.code, '42501');
      }
      assert.ok((await anonymous.rpc('account_snapshot')).error);
      assert.ok((await send(anonymous, [change('notes', row('notes', run))])).error);
    });
    for (const table of tables)
      await check(
        table + ': own CRUD succeeds; B reads/writes and owner spoofing are blocked',
        async () => {
          const shared = run + '-shared',
            bOnly = run + '-b-only',
            forged = run + '-forged';
          requireSuccess(
            await send(b.client, [
              change(table, row(table, shared)),
              change(table, row(table, bOnly)),
            ]),
            'B fixture create',
          );
          const bBefore = requireSuccess(
            await b.client.from(table).select('*').in('id', [shared, bOnly]),
            'B own read',
          );
          assert.equal(bBefore.length, 2);
          assert.deepEqual(
            requireSuccess(
              await a.client
                .from(table)
                .select('*')
                .eq('user_id', b.user.id)
                .in('id', [shared, bOnly]),
              'A filtered B read',
            ),
            [],
          );
          const aSnapshot = requireSuccess(await a.client.rpc('account_snapshot'), 'A snapshot');
          assert.ok(!aSnapshot[table].some((r) => r.id === shared || r.id === bOnly));
          for (const operation of [
            () => a.client.from(table).insert({ ...row(table, forged), user_id: b.user.id }),
            () =>
              a.client.from(table).update({ rev: 999 }).eq('user_id', b.user.id).eq('id', bOnly),
            () => a.client.from(table).delete().eq('user_id', b.user.id).eq('id', bOnly),
          ])
            assert.equal((await operation()).error?.code, '42501');
          assert.equal(
            (await send(a.client, [change(table, { ...row(table, forged), user_id: b.user.id })]))
              .error?.code,
            '42501',
          );
          assert.equal(
            (await send(a.client, [{ ...change(table, row(table, forged)), user_id: b.user.id }]))
              .error?.code,
            '22023',
          );
          assert.equal(
            (await send(a.client, [change(table, row(table, bOnly, 2), 1)])).error?.code,
            '40001',
          );
          assert.equal(
            (await send(a.client, [change(table, null, 1, bOnly)])).error?.code,
            '40001',
          );
          requireSuccess(await send(a.client, [change(table, row(table, shared))]), 'A own create');
          const own = requireSuccess(
            await a.client.from(table).select('*').eq('id', shared),
            'A own read',
          );
          assert.equal(own.length, 1);
          assert.equal(own[0].user_id, a.user.id);
          requireSuccess(
            await send(a.client, [change(table, row(table, shared, 2), 1)]),
            'A own update',
          );
          assert.equal(
            requireSuccess(
              await a.client.from(table).select('rev').eq('id', shared),
              'A updated read',
            )[0].rev,
            2,
          );
          requireSuccess(await send(a.client, [change(table, null, 2, shared)]), 'A own delete');
          assert.deepEqual(
            requireSuccess(
              await a.client.from(table).select('id').eq('id', shared),
              'A deleted read',
            ),
            [],
          );
          const bAfter = requireSuccess(
            await b.client.from(table).select('*').in('id', [shared, bOnly]),
            'B intact read',
          );
          assert.deepEqual(
            bAfter.sort((x, y) => x.id.localeCompare(y.id)),
            bBefore.sort((x, y) => x.id.localeCompare(y.id)),
          );
        },
      );
    await check(
      'atomic rollback and duplicate command retry are enforced on hosted API',
      async () => {
        const rollback = run + '-rollback';
        const failure = await send(a.client, [
          change('tasks', row('tasks', rollback)),
          change('expenses', { ...row('expenses', rollback), amount: -1 }),
        ]);
        assert.equal(failure.error?.code, '23514');
        assert.deepEqual(
          requireSuccess(
            await a.client.from('tasks').select('id').eq('id', rollback),
            'Rollback read',
          ),
          [],
        );
        const id = randomUUID(),
          record = run + '-retry',
          changes = [change('notes', row('notes', record))];
        requireSuccess(await send(a.client, changes, id), 'Initial command');
        requireSuccess(await send(a.client, changes, id), 'Retried command');
        assert.equal(
          requireSuccess(
            await a.client.from('notes').select('id,rev').eq('id', record),
            'Retry read',
          ).length,
          1,
        );
        assert.equal(
          (await send(a.client, [change('notes', row('notes', record, 2), 1)], id)).error?.code,
          '22023',
        );
      },
    );
    assert.equal((await authSettings()).disable_signup, true, 'Signup changed during API tests');
    assert.ok(
      report.checks.every((c) => c.passed),
      'A hosted check failed',
    );
  } finally {
    if (admin)
      for (const id of created) {
        const result = await admin.auth.admin.deleteUser(id);
        const remaining = await admin.auth.admin.getUserById(id);
        report.cleanup.push({ fixtureUserId: id, removed: !result.error && !remaining.data?.user });
      }
    report.passed =
      report.checks.length === 7 &&
      report.checks.every((c) => c.passed) &&
      report.cleanup.length === 2 &&
      report.cleanup.every((c) => c.removed);
    mkdirSync('docs/reviews/staging', { recursive: true });
    writeFileSync(
      'docs/reviews/staging/fcnosvzmzwtqlufpbelr-rls.json',
      JSON.stringify(report, null, 2) + '\n',
    );
  }
  assert.equal(report.passed, true, 'Hosted verification or fixture cleanup incomplete');
});
