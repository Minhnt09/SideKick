import { test, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { Database, type Command } from '../../src/core/db/database';
import { Operations } from '../../src/core/operations/operations';
import { SyncEngine, type SyncStatus } from '../../src/core/sync/engine';
import { SyncError, encode } from '../../src/core/sync/transport';
import { readBackup } from '../../src/core/backup/backup';
import { previewImport, commitImport } from '../../src/core/backup/import';
import { AccountTransport } from '../../src/app/services/account-transport';
import { commandChanges } from '../../src/core/sync/commands';
const local = JSON.parse(
  execFileSync('npx', ['supabase', 'status', '-o', 'json'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }),
);
if (new URL(local.API_URL).hostname !== '127.0.0.1') throw Error('Local only');
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(local.API_URL, local.SERVICE_ROLE_KEY, opts);
const now = '2026-12-01T00:00:00.000Z';
const sql = (query: string, url = local.DB_URL) =>
  execFileSync('psql', [url, '-v', 'ON_ERROR_STOP=1', '-At', '-c', query], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
function note(i: number, body = 'local') {
  return { id: 'audit-' + i, title: 'Audit ' + i, body, createdAt: now, updatedAt: now, rev: 1 };
}
async function fixture() {
  const email = 'db-capacity-' + randomUUID() + '@example.test',
    password = 'Audit-Local-Only-394!';
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error) throw created.error;
  const id = created.data.user.id;
  expect(id).toMatch(/^[a-f0-9-]{36}$/);
  const client = createClient(local.API_URL, local.PUBLISHABLE_KEY, opts);
  const login = await client.auth.signInWithPassword({ email, password });
  if (login.error) throw login.error;
  const db = new Database('database-capacity-' + randomUUID(), id),
    states: SyncStatus[] = [];
  const transport = new AccountTransport(client, id),
    engine = new SyncEngine(
      db,
      transport,
      () => new Date(now),
      (s) => states.push(s),
    );
  return {
    id,
    client,
    db,
    states,
    transport,
    engine,
    close: async () => {
      engine.stop();
      db.close();
      await db.delete();
      await admin.auth.admin.deleteUser(id);
    },
  };
}
test('repairs an oversized legacy queue and delivers later writes', async () => {
  const f = await fixture();
  try {
    const notes = Array.from({ length: 2000 }, (_, i) => note(i, ''));
    const backup = { version: 1, exportedAt: now, tasks: [], expenses: [], notes };
    const length = Math.floor(
      (9_950_000 - Buffer.byteLength(JSON.stringify(backup))) / notes.length,
    );
    for (const row of notes) row.body = 'a'.repeat(length);
    const text = JSON.stringify(backup),
      bytes = Buffer.byteLength(text);
    expect(bytes).toBeLessThan(10_000_000);
    await readBackup({ size: bytes, text: async () => text });
    await f.db.notes.bulkPut(notes);
    await f.db.settings.put({ key: 'dataRev', value: 1 });
    await f.db.outbox.add({
      id: randomUUID(),
      sequence: 1,
      images: notes.map((row) => ({ table: 'notes' as const, id: row.id, after: row })),
      state: 'pending',
    });
    await new Operations(f.db, () => new Date(now)).applyBatch([
      { table: 'notes', id: notes[0].id, patch: { body: 'Later edit to the same note' } },
      { table: 'notes', patch: { title: 'A later note', body: 'Delivered after repair' } },
    ]);
    await f.engine.sync();
    expect(f.states.at(-1)).toBe('synced');
    expect(await f.db.outbox.count()).toBe(0);
    expect((await f.client.rpc('account_snapshot')).data.notes).toHaveLength(2001);
    expect(
      (await f.client.rpc('account_snapshot')).data.notes.find(
        (n: { id: string }) => n.id === notes[0].id,
      ).body,
    ).toBe('Later edit to the same note');
    expect(
      sql(
        `select count(*) from private.commands where user_id='${f.id}' and (request is not null or octet_length(request_hash)<>32)`,
      ),
    ).toBe('0');
  } finally {
    await f.close();
  }
});
test('resolves 2001 edits in bounded groups and retries a lost partial response without duplicates', async () => {
  const f = await fixture();
  try {
    const rows = Array.from({ length: 2001 }, (_, i) => note(i));
    const first = rows[0];
    expect(
      (
        await f.client.rpc('apply_command', {
          command_id: randomUUID(),
          changes: [
            {
              table: 'notes',
              id: first.id,
              expectedRev: 0,
              after: encode({ ...first, body: 'remote' }),
            },
          ],
        })
      ).error,
    ).toBeNull();
    await f.db.notes.bulkPut(rows);
    await f.db.settings.put({ key: 'dataRev', value: rows.length });
    await f.db.outbox.bulkAdd(
      rows.map((row, i) => ({
        id: randomUUID(),
        sequence: i + 1,
        images: [{ table: 'notes' as const, id: row.id, after: row }],
        state: 'pending' as const,
      })),
    );
    await f.engine.sync();
    expect(f.states.at(-1)).toBe('conflict');
    const send = f.transport.send.bind(f.transport);
    let lost = false;
    f.transport.send = async (command) => {
      await send(command);
      if (!lost && command.images.length === 2000) {
        lost = true;
        throw new SyncError('network');
      }
    };
    await f.engine.resolve('local');
    expect(f.states.at(-1)).toBe('local');
    const pending = await f.db.outbox.toArray();
    expect(pending.map((c) => c.images.length).sort((a, b) => a - b)).toEqual([1, 2000]);
    await f.engine.sync();
    expect(f.states.at(-1)).toBe('synced');
    expect(await f.db.outbox.count()).toBe(0);
    const remote = (await f.client.rpc('account_snapshot')).data;
    expect(remote.notes).toHaveLength(2001);
    expect(remote.notes.find((n: { id: string }) => n.id === first.id).rev).toBe(2);
    expect(sql(`select count(*) from private.commands where user_id='${f.id}'`)).toBe('3');
  } finally {
    await f.close();
  }
});
test('retries an already committed large legacy command under its original receipt ID', async () => {
  const f = await fixture();
  try {
    const rows = Array.from({ length: 2000 }, (_, i) => note(i, 'a'.repeat(4650)));
    const command: Command = {
      id: randomUUID(),
      sequence: 1,
      images: rows.map((row) => ({ table: 'notes', id: row.id, after: row })),
      state: 'pending',
    };
    expect(Buffer.byteLength(JSON.stringify(commandChanges(command.images)))).toBeGreaterThan(
      9_000_000,
    );
    await f.transport.send(command);
    await f.db.notes.bulkPut(rows);
    await f.db.outbox.add(command);
    await f.db.settings.put({ key: 'dataRev', value: 1 });
    await f.engine.sync();
    expect(f.states.at(-1)).toBe('synced');
    expect(await f.db.outbox.count()).toBe(0);
    expect(sql(`select count(*) from private.commands where user_id='${f.id}'`)).toBe('1');
    expect(sql(`select id from private.commands where user_id='${f.id}'`)).toBe(command.id);
  } finally {
    await f.close();
  }
});
test('probe is isolated, cursor advances once per command and unchanged polls avoid full snapshots', async () => {
  const a = await fixture(),
    b = await fixture();
  try {
    let pulls = 0,
      probes = 0;
    const pull = a.transport.pull.bind(a.transport),
      probe = a.transport.probe.bind(a.transport);
    a.transport.pull = async () => {
      pulls++;
      return pull();
    };
    a.transport.probe = async () => {
      probes++;
      return probe();
    };
    await a.engine.sync();
    const initial = (await a.client.rpc('account_sync_state')).data.cursor;
    await a.engine.sync();
    await a.engine.sync();
    expect(pulls).toBe(1);
    expect(probes).toBe(2);
    const changes = [
        { table: 'notes', id: 'peer', expectedRev: 0, after: encode({ ...note(0), id: 'peer' }) },
      ],
      id = randomUUID();
    expect((await a.client.rpc('apply_command', { command_id: id, changes })).error).toBeNull();
    const next = (await a.client.rpc('account_sync_state')).data.cursor;
    expect(next).not.toBe(initial);
    expect((await a.client.rpc('apply_command', { command_id: id, changes })).error).toBeNull();
    expect((await a.client.rpc('account_sync_state')).data.cursor).toBe(next);
    expect((await b.client.rpc('account_sync_state')).data.cursor).toBe('0');
    await a.engine.sync();
    expect(pulls).toBe(2);
    expect(await a.db.notes.count()).toBe(1);
    await a.engine.sync();
    expect(pulls).toBe(2);
    const anonymous = createClient(local.API_URL, local.PUBLISHABLE_KEY, opts);
    expect((await anonymous.rpc('account_sync_state')).error).toBeTruthy();
    sql('update private.controls set read_only=true');
    await a.engine.sync();
    expect(a.db.writable).toBe(false);
    expect(pulls).toBe(2);
    sql('update private.controls set read_only=false');
    await a.engine.sync();
    expect(a.db.writable).toBe(true);
  } finally {
    sql('update private.controls set read_only=false');
    await a.close();
    await b.close();
  }
});
test('technical event retention removes only old events owned by the reporting account', async () => {
  const a = await fixture(),
    b = await fixture();
  try {
    for (const f of [a, b])
      sql(
        `insert into private.technical_events(user_id,created_at,code,pending) values('${f.id}',now()-interval '31 days','error',1)`,
      );
    expect(
      (await a.client.rpc('report_sync_state', { code: 'error', pending: 1 })).error,
    ).toBeNull();
    expect(
      sql(
        `select count(*) from private.technical_events where user_id='${a.id}' and created_at<now()-interval '30 days'`,
      ),
    ).toBe('0');
    expect(
      sql(
        `select count(*) from private.technical_events where user_id='${b.id}' and created_at<now()-interval '30 days'`,
      ),
    ).toBe('1');
  } finally {
    await a.close();
    await b.close();
  }
});
test('upgrades existing payload receipts in an isolated local database and preserves their replay', () => {
  const name = 'capacity_upgrade_' + randomUUID().replaceAll('-', ''),
    url = new URL(local.DB_URL);
  url.pathname = '/' + name;
  const user = randomUUID(),
    command = randomUUID();
  try {
    sql(`create database ${name}`);
    sql(
      `create schema auth; create table auth.users(id uuid primary key); create table auth.identities(user_id uuid,provider text); create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; create function auth.jwt() returns jsonb language sql as $$select '{}'::jsonb$$;`,
      url.toString(),
    );
    for (const file of [
      '202611300001_accounts.sql',
      '202611300002_sync_controls.sql',
      '202612010003_oauth_reauthentication.sql',
    ])
      sql(readFileSync('supabase/migrations/' + file, 'utf8'), url.toString());
    const changes = JSON.stringify([
      {
        table: 'notes',
        id: 'upgrade',
        expectedRev: 0,
        after: encode({ ...note(0), id: 'upgrade', body: 'legacy receipt body' }),
      },
    ]);
    sql(
      `insert into auth.users values('${user}');set request.jwt.claim.sub='${user}';select public.apply_command('${command}','${changes}'::jsonb)`,
      url.toString(),
    );
    sql(readFileSync('supabase/migrations/202612010004_sync_capacity.sql', 'utf8'), url.toString());
    expect(
      sql(
        `select (request is null and octet_length(request_hash)=32)::text from private.commands where id='${command}'`,
        url.toString(),
      ),
    ).toBe('true');
    sql(
      `set request.jwt.claim.sub='${user}';select public.apply_command('${command}','${changes}'::jsonb)`,
      url.toString(),
    );
    expect(sql('select count(*) from public.notes', url.toString())).toBe('1');
    expect(sql('select rev from public.notes', url.toString())).toBe('1');
    expect(sql('select cursor from private.account_state', url.toString())).toBe('1');
  } finally {
    sql(`drop database if exists ${name} with (force)`);
  }
});

test('large import resumes after a lost response and restores every row on a blank device', async () => {
  const f = await fixture();
  const blank = new Database('import-blank-' + randomUUID(), f.id);
  try {
    const notes = Array.from({ length: 2001 }, (_, i) =>
      note(i, i < 210 ? 'ấ'.repeat(50000) : 'small'),
    );
    const data = { version: 1, exportedAt: now, tasks: [], expenses: [], notes };
    const text = JSON.stringify(data);
    expect(Buffer.byteLength(text)).toBeGreaterThan(10_000_000);
    await commitImport(
      f.db,
      await previewImport(
        f.db,
        await readBackup({ size: Buffer.byteLength(text), text: async () => text }),
      ),
      {},
    );
    const queued = await f.db.outbox.orderBy('sequence').toArray();
    expect(queued.length).toBeGreaterThan(1);
    const send = f.transport.send.bind(f.transport);
    let lost = false;
    f.transport.send = async (command) => {
      await send(command);
      if (!lost) {
        lost = true;
        throw new SyncError('network');
      }
    };
    await f.engine.sync();
    expect(await f.db.outbox.count()).toBe(queued.length);
    await f.engine.sync();
    expect(f.states.at(-1)).toBe('synced');
    expect(await f.db.outbox.count()).toBe(0);
    expect(sql(`select count(*) from private.commands where user_id='${f.id}'`)).toBe(
      String(queued.length),
    );
    const receiver = new SyncEngine(blank, f.transport, () => new Date(now));
    await receiver.sync();
    expect(await blank.notes.count()).toBe(notes.length);
    expect((await blank.notes.get(notes[0].id))?.body).toBe(notes[0].body);
    expect((await blank.notes.get(notes.at(-1)!.id))?.body).toBe('small');
    receiver.stop();
  } finally {
    await blank.delete();
    await f.close();
  }
});

test('finance: offline queue, two-device conflict and explicit rebase preserve V1 data', async () => {
  const f = await fixture();
  const peer = new Database('peer-' + randomUUID(), f.id);
  const statuses: SyncStatus[] = [];
  const second = new SyncEngine(
    peer,
    f.transport,
    () => new Date(now),
    (s) => statuses.push(s),
  );
  try {
    const ops = new Operations(f.db, () => new Date(now)),
      other = new Operations(peer, () => new Date(now));
    const month = '2026-12';
    const income = {
      amount: 12000000,
      source: 'salary',
      date: '2026-12-01',
      text: 'Lương',
      createdBy: 'manual',
    };
    await ops.applyBatch([{ table: 'notes', patch: { title: 'Note V1', body: '' } }]);
    await ops.applyBatch([
      { table: 'incomes', patch: income },
      { table: 'monthlyBudgets', id: month, expectedRev: 0, patch: { cap: 5000000 } },
    ]);
    expect(await f.db.outbox.count()).toBe(2);
    await f.engine.sync();
    expect(f.states.at(-1)).toBe('synced');
    await second.sync();
    expect(await peer.incomes.count()).toBe(1);
    expect(await peer.notes.count()).toBe(1);
    await other.applyBatch([
      { table: 'monthlyBudgets', id: month, expectedRev: 1, patch: { cap: 7000000 } },
    ]);
    await ops.applyBatch([
      { table: 'monthlyBudgets', id: month, expectedRev: 1, patch: { cap: 6000000 } },
    ]);
    await f.engine.sync();
    await second.sync();
    expect(statuses.at(-1)).toBe('conflict');
    expect((await peer.monthlyBudgets.get(month))?.cap).toBe(7000000);
    expect(await peer.outbox.count()).toBe(1);
    await second.resolve('local');
    await f.engine.sync();
    expect(await f.db.monthlyBudgets.get(month)).toMatchObject({ cap: 7000000, rev: 3 });
    expect(await peer.outbox.count()).toBe(0);
    expect((await f.client.rpc('account_snapshot')).data.notes).toHaveLength(1);
  } finally {
    second.stop();
    await peer.delete();
    await f.close();
  }
});
