import { it, expect } from 'vitest';
import { taskSchema } from '../../src/core/db/schemas';
import { encode, decode } from '../../src/core/sync/transport';
const row = taskSchema.parse({
  title: 'Báo cáo',
  id: '1',
  status: 'todo',
  createdBy: 'manual',
  color: 'blue',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  rev: 1,
});
it('preserves task fields through account sync without changing the remote columns', () => {
  for (const description of [
    undefined,
    '',
    'Nội dung\nDòng 2',
    'abc\n[SideKick:todo:1:0|1|2|||1]',
  ]) {
    const task = {
      ...row,
      job: 0,
      priority: 2,
      stage: 1,
      due: '2026-12-20',
      focusDay: '2026-12-17',
      description,
    };
    const wire = encode(task);
    expect(Object.keys(wire).sort()).toEqual([...Object.keys(encode(row)), 'description'].sort());
    expect(decode('tasks', wire)).toEqual(task);
  }
});
it('keeps legacy descriptions and rejects invalid fields or overflow', () => {
  const task = { ...row, description: 'a'.repeat(2000) };
  expect(decode('tasks', encode(task))).toEqual(task);
  for (const patch of [{ job: 3 }, { stage: -1 }, { due: '2026-02-30' }, { ...task, priority: 1 }])
    expect(taskSchema.safeParse({ ...row, ...patch }).success).toBe(false);
});
it('round trips progress and reads old task records', () => {
  for (const progress of [0, 1, 65, 99]) {
    const task = { ...row, progress, job: 1, stage: 1, description: 'Ghi chú' };
    expect(encode(task)).not.toHaveProperty('progress');
    expect(decode('tasks', encode(task))).toEqual(task);
  }
  for (const progress of [-1, 100, 1.5])
    expect(taskSchema.safeParse({ ...row, progress }).success).toBe(false);
});

it('round trips both additional calendar colors through the six-color account format', () => {
  for (const color of ['lavender', 'rose'] as const)
    for (const description of [undefined, '', 'Họp nhóm', '\n[SideKick:todo:1:|||||0]'])
      for (const progress of [undefined, 0, 72]) {
        const task = { ...row, color, description, progress };
        expect(encode(task).color).toBe('purple');
        expect(decode('tasks', encode(task))).toEqual(task);
      }
});
