import { expect, test, vi } from 'vitest';
import { readBackup } from '../../src/core/backup/backup';

const backup = {
  version: 1,
  exportedAt: '2026-12-01T00:00:00.000Z',
  tasks: [],
  expenses: [],
  notes: [],
};

test('từ chối tệp quá 10 MB trước khi gọi text()', async () => {
  const text = vi.fn();
  await expect(readBackup({ size: 10_000_001, text })).rejects.toThrow('giới hạn 10 MB');
  expect(text).not.toHaveBeenCalled();
});

test('chấp nhận tệp đúng giới hạn 10 MB', async () => {
  const file = new File([JSON.stringify(backup).padEnd(10_000_000)], 'backup.json');
  await expect(readBackup(file)).resolves.toEqual(backup);
});
