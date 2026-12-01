import { test, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { Database } from '../../src/core/db/database';
import { SyncEngine } from '../../src/core/sync/engine';
import type { RemoteSnapshot, Transport } from '../../src/core/sync/transport';
import {
  assertCommandFits,
  partitionImages,
  commandChanges,
  MAX_COMMAND_BYTES,
} from '../../src/core/sync/commands';
import { previewImport, commitImport } from '../../src/core/backup/import';
const stamp = '2026-12-01T00:00:00.000Z';
const row = (i: number, body = 'text') => ({
  id: 'capacity-' + i,
  title: 'Note ' + i,
  body,
  rev: 1,
  createdAt: stamp,
  updatedAt: stamp,
});
test('partitions by encoded UTF-8 bytes and record count, retaining image order', () => {
  const images = Array.from({ length: 2001 }, (_, i) => ({
    table: 'notes' as const,
    id: 'capacity-' + i,
    after: row(i),
  }));
  expect(partitionImages(images).map((g) => g.length)).toEqual([2000, 1]);
  expect(partitionImages(images).flat()).toEqual(images);
  const large = Array.from({ length: 70 }, (_, i) => ({
    table: 'notes' as const,
    id: 'capacity-' + i,
    after: row(i, 'ấ'.repeat(50000)),
  }));
  const groups = partitionImages(large);
  expect(groups.length).toBeGreaterThan(1);
  for (const group of groups)
    expect(
      new TextEncoder().encode(JSON.stringify(commandChanges(group))).length,
    ).toBeLessThanOrEqual(MAX_COMMAND_BYTES);
  expect(() => assertCommandFits(large)).toThrow('Chia nhỏ');
});
test('oversized import rejects before altering records, revision, undo or queue', async () => {
  const db = new Database('capacity-import-' + randomUUID(), 'A');
  try {
    const notes = Array.from({ length: 2000 }, (_, i) => row(i, 'a'.repeat(4800)));
    const preview = await previewImport(db, {
      version: 1,
      exportedAt: stamp,
      tasks: [],
      expenses: [],
      notes,
    });
    await expect(commitImport(db, preview, {})).rejects.toThrow('Chia nhỏ');
    expect(await db.notes.count()).toBe(0);
    expect(await db.outbox.count()).toBe(0);
    expect(await db.revision()).toBe(0);
  } finally {
    await db.delete();
  }
});
test('unchanged cursor skips snapshot; cursor change or read-only toggle is observed', async () => {
  const db = new Database('capacity-probe-' + randomUUID(), 'A');
  let pulls = 0,
    probes = 0,
    cursor = '1',
    readOnly = false;
  const transport: Transport = {
    send: async () => {},
    pull: async () => {
      pulls++;
      return { tasks: [], expenses: [], notes: [row(0)], readOnly, cursor };
    },
    probe: async () => {
      probes++;
      return { cursor, readOnly };
    },
  };
  const engine = new SyncEngine(db, transport, () => new Date(stamp));
  try {
    await engine.sync();
    await engine.sync();
    await engine.sync();
    expect(pulls).toBe(1);
    expect(probes).toBe(2);
    readOnly = true;
    await engine.sync();
    expect(db.writable).toBe(false);
    expect(pulls).toBe(1);
    readOnly = false;
    cursor = '2';
    await engine.sync();
    expect(pulls).toBe(2);
    expect(db.writable).toBe(true);
  } finally {
    engine.stop();
    await db.delete();
  }
});
test('failed local snapshot transaction is retried rather than cached as applied', async () => {
  const db = new Database('capacity-pull-' + randomUUID(), 'A');
  let pulls = 0;
  const snapshot: RemoteSnapshot = {
    tasks: [],
    expenses: [],
    notes: [row(0)],
    readOnly: false,
    cursor: '1',
  };
  const transport: Transport = {
    send: async () => {},
    pull: async () => {
      pulls++;
      return snapshot;
    },
    probe: async () => ({ cursor: '1', readOnly: false }),
  };
  const engine = new SyncEngine(db, transport, () => new Date(stamp));
  const fail = () => {
    throw new Error('storage unavailable');
  };
  try {
    db.notes.hook('creating', fail);
    await engine.sync();
    expect(engine.server).toBeUndefined();
    db.notes.hook('creating').unsubscribe(fail);
    await engine.sync();
    expect(pulls).toBe(2);
    expect(await db.notes.count()).toBe(1);
  } finally {
    engine.stop();
    await db.delete();
  }
});
