import { afterEach, expect, test } from 'vitest';
import { Database, type Command } from '../../src/core/db/database';
import { Operations } from '../../src/core/operations/operations';
import { SyncEngine, type SyncStatus } from '../../src/core/sync/engine';
import {
  SyncError,
  tables,
  type Transport,
  type RemoteSnapshot,
  encode,
  decode,
} from '../../src/core/sync/transport';
import { previewImport, commitImport } from '../../src/core/backup/import';
import { exportBackup } from '../../src/core/backup/backup';
import { fixedClock } from './test-clock';
class Server implements Transport {
  data: RemoteSnapshot = {
    tasks: [],
    expenses: [],
    notes: [],
    incomes: [],
    monthlyBudgets: [],
    readOnly: false,
  };
  receipts = new Set<string>();
  lostReply = false;
  offline = false;
  expired = false;
  async send(command: Command): Promise<void> {
    if (this.offline) throw new SyncError('network');
    if (this.expired) throw new SyncError('auth');
    if (this.receipts.has(command.id)) return;
    if (this.data.readOnly) throw new SyncError('readonly');
    const next = structuredClone(this.data);
    for (const image of command.images) {
      const found = next[image.table].find((r) => r.id === image.id);
      if ((found?.rev ?? 0) !== (image.before?.rev ?? 0)) throw new SyncError('conflict');
      next[image.table] = next[image.table].filter((r) => r.id !== image.id);
      if (image.after) next[image.table].push(structuredClone(image.after));
    }
    this.data = next;
    this.receipts.add(command.id);
    if (this.lostReply) {
      this.lostReply = false;
      throw new SyncError('network');
    }
  }
  async pull(): Promise<RemoteSnapshot> {
    if (this.offline) throw new SyncError('network');
    if (this.expired) throw new SyncError('auth');
    return structuredClone(this.data);
  }
}
const databases: Database[] = [];
function client(server: Server, name = crypto.randomUUID(), account = 'A') {
  const db = new Database('sync-test-' + name, account);
  databases.push(db);
  const operations = new Operations(db, fixedClock);
  const states: SyncStatus[] = [];
  const engine = new SyncEngine(db, server, fixedClock, (state) => states.push(state));
  return { db, operations, engine, states };
}
afterEach(async () => {
  for (const db of databases) {
    db.close();
    await db.delete();
  }
  databases.length = 0;
});
const note = { title: 'Bản gốc', body: 'Nội dung' };
test('offline commit and outbox are atomic, reload then retry lost response exactly once', async () => {
  const server = new Server();
  server.offline = true;
  const a = client(server);
  await a.operations.applyBatch([{ table: 'notes', patch: note }]);
  await a.engine.sync();
  expect(a.states.at(-1)).toBe('local');
  const dbName = a.db.name;
  a.db.close();
  const reopened = new Database(dbName, 'A');
  databases.push(reopened);
  expect(await reopened.notes.count()).toBe(1);
  expect(await reopened.outbox.count()).toBe(1);
  expect(await reopened.undoEntries.count()).toBe(1);
  server.offline = false;
  server.lostReply = true;
  const engine = new SyncEngine(reopened, server, fixedClock);
  await engine.sync();
  expect(server.data.notes).toHaveLength(1);
  expect(await reopened.outbox.count()).toBe(1);
  await engine.sync();
  expect(server.data.notes).toHaveLength(1);
  expect(await reopened.outbox.count()).toBe(0);
  expect(server.receipts.size).toBe(1);
});
test('failure between data and enqueue rolls back the entire local batch', async () => {
  const a = client(new Server());
  const reject = () => {
    throw new Error('disk full');
  };
  a.db.outbox.hook('creating', reject);
  await expect(a.operations.applyBatch([{ table: 'notes', patch: note }])).rejects.toThrow(
    'disk full',
  );
  expect(await a.db.notes.count()).toBe(0);
  expect(await a.db.revision()).toBe(0);
  a.db.outbox.hook('creating').unsubscribe(reject);
});
test('ordered offline edits and undo sync with monotonically increasing revisions', async () => {
  const server = new Server(),
    a = client(server);
  const first = await a.operations.applyBatch([{ table: 'notes', patch: note }]);
  const id = first.images[0].id;
  const edit = await a.operations.applyBatch([
    { table: 'notes', id, expectedRev: 1, patch: { title: 'Sửa' } },
  ]);
  await a.operations.undo(edit.id);
  expect(await a.db.outbox.count()).toBe(3);
  await a.engine.sync();
  expect(server.data.notes[0]).toMatchObject({ ...note, rev: 3 });
  expect(await a.db.outbox.count()).toBe(0);
});
test('two devices preserve conflicting local edit and remote deletion; user can recreate', async () => {
  const server = new Server(),
    a = client(server),
    b = client(server);
  const first = await a.operations.applyBatch([{ table: 'notes', patch: note }]);
  const id = first.images[0].id;
  await a.engine.sync();
  await b.engine.sync();
  await b.operations.applyBatch([{ table: 'notes', id, patch: { title: 'Thiết bị B' } }]);
  await b.engine.sync();
  await a.operations.applyBatch([
    { table: 'notes', id, expectedRev: 1, patch: { title: 'Bản offline A' } },
  ]);
  await a.engine.sync();
  expect(a.states.at(-1)).toBe('conflict');
  expect((await a.db.notes.get(id))?.title).toBe('Bản offline A');
  expect(a.engine.server?.notes[0].title).toBe('Thiết bị B');
  await a.engine.resolve('local');
  expect(server.data.notes[0]).toMatchObject({ title: 'Bản offline A', rev: 3 });
  await b.engine.sync();
  await b.operations.applyBatch([{ table: 'notes', id, remove: true, expectedRev: 3 }]);
  await b.engine.sync();
  await a.operations.applyBatch([{ table: 'notes', id, patch: { title: 'Giữ bản sửa' } }]);
  await a.engine.sync();
  expect(a.states.at(-1)).toBe('conflict');
  expect(a.engine.server?.notes).toHaveLength(0);
  expect((await a.db.notes.get(id))?.title).toBe('Giữ bản sửa');
  await a.engine.resolve('local');
  expect(server.data.notes[0].title).toBe('Giữ bản sửa');
});
test('pull removes rows deleted on another device when no local write is pending', async () => {
  const server = new Server(),
    a = client(server),
    b = client(server);
  const first = await a.operations.applyBatch([{ table: 'notes', patch: note }]);
  await a.engine.sync();
  await b.engine.sync();
  await a.operations.applyBatch([{ table: 'notes', id: first.images[0].id, remove: true }]);
  await a.engine.sync();
  await b.engine.sync();
  expect(await b.db.notes.count()).toBe(0);
});
test('expired session retains queue, account stores and undo remain separate, stopped engine never sends', async () => {
  const server = new Server(),
    a = client(server),
    b = client(server, crypto.randomUUID(), 'B');
  await a.operations.applyBatch([{ table: 'notes', patch: note }]);
  server.expired = true;
  await a.engine.sync();
  expect(a.states.at(-1)).toBe('auth');
  expect(await a.db.outbox.count()).toBe(1);
  expect(await b.db.notes.count()).toBe(0);
  expect(await b.db.undoEntries.count()).toBe(0);
  expect(await b.db.outbox.count()).toBe(0);
  a.engine.stop();
  server.expired = false;
  await a.engine.sync();
  expect(server.data.notes).toHaveLength(0);
  const resumed = new SyncEngine(a.db, server, fixedClock);
  await resumed.sync();
  expect(server.data.notes).toHaveLength(1);
});
test('server choice discards dependent pending groups together and invalidates persisted undo', async () => {
  const server = new Server(),
    a = client(server),
    b = client(server);
  const first = await a.operations.applyBatch([{ table: 'notes', patch: note }]);
  const id = first.images[0].id;
  await a.engine.sync();
  await b.engine.sync();
  await a.operations.applyBatch([{ table: 'notes', id, patch: { title: 'A1' } }]);
  await a.operations.applyBatch([{ table: 'notes', id, patch: { title: 'A2' } }]);
  await b.operations.applyBatch([{ table: 'notes', id, patch: { title: 'B' } }]);
  await b.engine.sync();
  await a.engine.sync();
  await a.engine.resolve('server');
  expect(await a.db.outbox.count()).toBe(0);
  expect(await a.db.undoEntries.count()).toBe(0);
  expect((await a.db.notes.get(id))?.title).toBe('B');
});
test('read-only mode preserves viewing/export and pending data, recovers when server opens', async () => {
  const server = new Server(),
    a = client(server);
  await a.operations.applyBatch([{ table: 'notes', patch: note }]);
  server.data.readOnly = true;
  await a.engine.sync();
  expect(a.states.at(-1)).toBe('readonly');
  await expect(a.operations.applyBatch([{ table: 'notes', patch: note }])).rejects.toThrow(
    'Chế độ chỉ đọc',
  );
  expect((await exportBackup(a.db, fixedClock)).notes).toHaveLength(1);
  server.data.readOnly = false;
  await a.engine.sync();
  expect(a.db.writable).toBe(true);
  expect(await a.db.outbox.count()).toBe(0);
});
test('JSON v1 import preserves IDs, previews all groups, skips identical, requires duplicate choices and supports blank device restore', async () => {
  const server = new Server(),
    a = client(server);
  await a.operations.applyBatch([
    {
      table: 'tasks',
      patch: {
        title: 'Có lịch',
        date: '2026-11-30',
        start: 540,
        end: 600,
        status: 'todo',
        color: 'blue',
        createdBy: 'manual',
      },
    },
    {
      table: 'tasks',
      patch: { title: 'Chưa lịch', status: 'todo', color: 'cyan', createdBy: 'quick' },
    },
    {
      table: 'expenses',
      patch: {
        text: 'Chi',
        date: '2026-11-30',
        amount: 123456,
        category: 'other',
        createdBy: 'manual',
      },
    },
    { table: 'notes', patch: note },
  ]);
  const backup = await exportBackup(a.db, fixedClock);
  const target = client(server);
  const preview = await previewImport(target.db, backup);
  expect(preview.counts).toEqual({ scheduled: 1, unscheduled: 1, expenses: 1, notes: 1 });
  await commitImport(target.db, preview, {});
  await target.engine.sync();
  const fresh = client(server);
  await fresh.engine.sync();
  const restored = await exportBackup(fresh.db, fixedClock);
  for (const table of tables) expect(restored[table]).toEqual(backup[table]);
  expect((await previewImport(fresh.db, backup)).identical).toBe(4);
  await commitImport(fresh.db, await previewImport(fresh.db, backup), {});
  expect(await fresh.db.outbox.count()).toBe(0);
  const conflictBackup = { ...backup, notes: backup.notes.map((n) => ({ ...n, body: 'Khác' })) };
  const conflict = await previewImport(fresh.db, conflictBackup);
  expect(conflict.conflicts).toHaveLength(1);
  await expect(commitImport(fresh.db, conflict, {})).rejects.toThrow('Chọn bản');
  expect(await fresh.db.outbox.count()).toBe(0);
  await commitImport(fresh.db, conflict, { ['notes:' + backup.notes[0].id]: 'incoming' });
  await fresh.engine.sync();
  expect(server.data.notes[0]).toMatchObject({ body: 'Khác', rev: 2 });
});
test('wire mapping round trips dates, optional time and timestamp offsets', async () => {
  const a = client(new Server());
  const entry = await a.operations.applyBatch([{ table: 'notes', patch: note }]);
  const row = entry.images[0].after!;
  expect(
    decode('notes', {
      ...encode(row),
      user_id: 'A',
      updated_at: row.updatedAt.replace('Z', '+00:00'),
    }),
  ).toEqual(row);
});
test('conflict recreation uses server tombstone revision even when local edit is much older', async () => {
  const server = new Server(),
    a = client(server);
  const entry = await a.operations.applyBatch([{ table: 'notes', patch: note }]);
  const id = entry.images[0].id;
  await a.engine.sync();
  await a.operations.applyBatch([{ table: 'notes', id, patch: { body: 'Bản cũ cần giữ' } }]);
  server.data.notes = [];
  server.data.versions = [{ table: 'notes', id, rev: 20 }];
  await a.engine.sync();
  expect(a.states.at(-1)).toBe('conflict');
  await a.engine.resolve('local');
  expect(server.data.notes[0].rev).toBe(21);
});

test.each([{ id: 'a'.repeat(513) }, { rev: 2147483648 }, { body: 'invalid\u0000text' }])(
  'invalid imported metadata/content cannot write any records or block later sync: %j',
  async (patch) => {
    const server = new Server(),
      source = client(server),
      target = client(server);
    await source.operations.applyBatch([{ table: 'notes', patch: note }]);
    const backup = await exportBackup(source.db, fixedClock);
    const invalid = {
      ...backup,
      notes: [...backup.notes, { ...backup.notes[0], id: 'bad', ...patch }],
    };
    await expect(previewImport(target.db, invalid)).rejects.toThrow();
    expect(await target.db.notes.count()).toBe(0);
    expect(await target.db.outbox.count()).toBe(0);
    const preview = await previewImport(target.db, backup);
    preview.images[0].after = { ...preview.images[0].after!, ...patch };
    await expect(commitImport(target.db, preview, {})).rejects.toThrow();
    expect(await target.db.notes.count()).toBe(0);
    expect(await target.db.outbox.count()).toBe(0);
    await target.operations.applyBatch([{ table: 'notes', patch: note }]);
    await target.engine.sync();
    expect(target.states.at(-1)).toBe('synced');
  },
);

test('rejected legacy queue remains exportable, invalid rebase rolls back, explicit server choice recovers', async () => {
  const server = new Server(),
    a = client(server);
  const timestamp = fixedClock().toISOString();
  const invalid = {
    ...note,
    id: 'a'.repeat(513),
    rev: 1,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  await a.db.notes.put(invalid);
  await a.db.outbox.add({
    id: crypto.randomUUID(),
    sequence: await a.db.advance(),
    state: 'pending',
    images: [{ table: 'notes', id: invalid.id, after: invalid }],
  });
  await a.operations.applyBatch([{ table: 'notes', patch: { title: 'Valid later', body: '' } }]);
  const originalSend = server.send.bind(server);
  server.send = async (command) => {
    if (command.images.some((image) => image.id.length > 512)) throw new SyncError('invalid');
    await originalSend(command);
  };
  await a.engine.sync();
  expect(a.states.at(-1)).toBe('invalid');
  expect(await a.db.outbox.count()).toBe(2);
  expect((await exportBackup(a.db, fixedClock)).notes).toHaveLength(2);
  await expect(a.engine.resolve('local')).rejects.toThrow();
  expect(await a.db.outbox.count()).toBe(2);
  await a.engine.resolve('server');
  expect(await a.db.outbox.count()).toBe(0);
  await a.operations.applyBatch([{ table: 'notes', patch: note }]);
  await a.engine.sync();
  expect(a.states.at(-1)).toBe('synced');
});
