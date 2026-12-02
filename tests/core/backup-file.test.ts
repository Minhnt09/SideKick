import { expect, test } from 'vitest';
import { readBackup, exportBackup } from '../../src/core/backup/backup';
import { Database } from '../../src/core/db/database';
const stamp = '2026-12-02T00:00:00.000Z';
const empty = { version: 1, exportedAt: stamp, tasks: [], expenses: [], notes: [] };

test('a valid exported backup larger than 10 MB can be read back without losing records', async () => {
  const db = new Database('large-backup-' + crypto.randomUUID());
  try {
    const notes = Array.from({ length: 210 }, (_, i) => ({ id: 'n-' + i, title: 'Note ' + i, body: 'x'.repeat(50000), rev: 1, createdAt: stamp, updatedAt: stamp }));
    await db.notes.bulkPut(notes);
    const backup = await exportBackup(db, () => new Date(stamp));
    const file = new File([JSON.stringify(backup, null, 2)], 'backup.json');
    expect(file.size).toBeGreaterThan(10_000_000);
    const restored = await readBackup(file);
    expect(restored.notes).toHaveLength(210);
    expect(restored.notes.every(row => row.body.length === 50000)).toBe(true);
    expect(restored).toEqual(backup);
  } finally { await db.delete(); }
});
test('malformed, truncated, invalid and duplicate-ID backups are rejected', async () => {
  for (const text of ['{"version":1', JSON.stringify({ ...empty, version: 2 }), JSON.stringify({ ...empty, notes: [{ id: 'bad' }] })])
    await expect(readBackup(new File([text], 'bad.json'))).rejects.toThrow();
  const note = { id: 'duplicate', title: 'Note', body: '', rev: 1, createdAt: stamp, updatedAt: stamp };
  await expect(readBackup(new File([JSON.stringify({ ...empty, notes: [note, note] })], 'bad.json'))).rejects.toThrow('không hợp lệ');
});
test('legacy JSON and whitespace padding remain accepted', async () => {
  await expect(readBackup(new File([JSON.stringify(empty).padEnd(10_000_000)], 'lich-ai-old.json'))).resolves.toEqual(empty);
});
