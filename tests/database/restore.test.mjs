import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
const env = JSON.parse(
  execFileSync('npx', ['supabase', 'status', '-o', 'json'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }),
);
assert.equal(new URL(env.API_URL).hostname, '127.0.0.1');
const admin = createClient(env.API_URL, env.SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const sql = (url, query) =>
  execFileSync('psql', [url, '-v', 'ON_ERROR_STOP=1', '-At', '-c', query], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
test('pg_dump and pg_restore recover Auth, all records, receipts, revisions and RLS in isolated local database', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sidekick-restore-'));
  const name = 'sidekick_restore_' + randomUUID().replaceAll('-', '');
  const restoreUrl = new URL(env.DB_URL);
  restoreUrl.pathname = '/' + name;
  let id;
  try {
    const user = await admin.auth.admin.createUser({
      email: `restore-${randomUUID()}@example.test`,
      password: 'Only-Test-389!',
      email_confirm: true,
    });
    assert.equal(user.error, null);
    id = user.data.user.id;
    const now = '2026-11-30T00:00:00Z';
    sql(
      env.DB_URL,
      `insert into public.tasks(user_id,id,created_at,updated_at,rev,title,status,color,created_by) values ('${id}','restore-task','${now}','${now}',1,'Fixture','todo','blue','manual');
   insert into public.expenses(user_id,id,created_at,updated_at,rev,date,text,amount,category,created_by) values('${id}','restore-expense','${now}','${now}',1,'2026-11-30','Fixture',123456,'other','manual');
   insert into public.notes(user_id,id,created_at,updated_at,rev,title,body) values('${id}','restore-note','${now}','${now}',7,'Fixture','Nội dung');
   insert into private.versions values('${id}','notes','restore-note',7);
   insert into private.commands(user_id,id,request_hash,result) values('${id}','${randomUUID()}',pg_catalog.sha256(convert_to('[]','UTF8')),'{"ok":true}');`,
    );
    execFileSync(
      'pg_dump',
      [
        env.DB_URL,
        '--format=custom',
        '--schema=public',
        '--schema=private',
        '--schema=auth',
        '--schema=extensions',
        '--file=' + join(dir, 'backup.dump'),
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] },
    );
    const drill = JSON.parse(execFileSync('python3', ['scripts/backup/restore-drill.py', join(dir, 'backup.dump')], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
    }));
    assert.equal(drill.result, 'restored');
    assert.equal(drill.rlsIsolation, 'passed');
    for (const table of ['auth.users', 'public.tasks', 'public.expenses', 'public.notes', 'private.commands', 'private.versions'])
      assert.ok(drill.rowCounts[table] >= 1, 'Restore drill preserved ' + table);
    sql(env.DB_URL, `create database ${name}`);
    sql(restoreUrl.toString(), 'drop schema public');
    const list = execFileSync('pg_restore', ['--list', join(dir, 'backup.dump')], {
      encoding: 'utf8',
    });
    await writeFile(
      join(dir, 'restore.list'),
      list
        .split('\n')
        .filter((line) => !line.includes('DEFAULT ACL'))
        .join('\n'),
    );
    execFileSync(
      'pg_restore',
      [
        '--use-list=' + join(dir, 'restore.list'),
        '--dbname=' + restoreUrl.toString(),
        '--no-owner',
        '--exit-on-error',
        join(dir, 'backup.dump'),
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] },
    );
    for (const table of ['tasks', 'expenses', 'notes'])
      assert.equal(
        sql(
          restoreUrl.toString(),
          `select count(*) from public.${table} where user_id='${id}'`,
        ).trim(),
        '1',
      );
    assert.equal(
      sql(
        restoreUrl.toString(),
        `set role authenticated; set request.jwt.claim.sub='${id}'; select count(*) from public.notes`,
      )
        .trim()
        .split('\n')
        .at(-1),
      '1',
    );
    assert.equal(
      sql(
        restoreUrl.toString(),
        `set role authenticated; set request.jwt.claim.sub='${randomUUID()}'; select count(*) from public.notes`,
      )
        .trim()
        .split('\n')
        .at(-1),
      '0',
    );
    assert.equal(
      sql(restoreUrl.toString(), `select rev from public.notes where user_id='${id}'`).trim(),
      '7',
    );
    assert.equal(
      sql(restoreUrl.toString(), `select count(*) from auth.users where id='${id}'`).trim(),
      '1',
    );
    assert.equal(
      sql(
        restoreUrl.toString(),
        `select count(*) from private.commands where user_id='${id}'`,
      ).trim(),
      '1',
    );
    assert.equal(
      sql(
        restoreUrl.toString(),
        `select count(*) from pg_class where relnamespace='public'::regnamespace and relname in ('tasks','expenses','notes') and relrowsecurity`,
      ).trim(),
      '3',
    );
  } finally {
    sql(env.DB_URL, `drop database if exists ${name} with (force)`);
    if (id) await admin.auth.admin.deleteUser(id);
    await rm(dir, { recursive: true, force: true });
  }
});
