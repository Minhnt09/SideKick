import { expect, test } from 'vitest';
import { weekProgress } from '../../src/core/calendar/progress';
test('tiến độ chỉ tính việc có lịch trong tuần đang xem và tuần trống không chúc mừng', () => {
  const tasks = [
    { date: '2026-11-23', status: 'done' },
    { date: '2026-11-29', status: 'todo' },
    { date: '2026-11-22', status: 'done' },
    { date: '2026-11-30', status: 'done' },
    { status: 'done' },
  ];
  expect(weekProgress(tasks, '2026-11-23')).toEqual({ done: 1, total: 2, complete: false });
  expect(weekProgress([], '2026-11-23')).toEqual({ done: 0, total: 0, complete: false });
  expect(weekProgress([{ date: '2026-11-29', status: 'done' }], '2026-11-23')).toEqual({
    done: 1,
    total: 1,
    complete: true,
  });
});
