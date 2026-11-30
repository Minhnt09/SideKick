import { expect, test } from 'vitest';
import { layoutTasks } from '../../src/core/calendar/layout';
import type { Task } from '../../src/core/db/schemas';
const task = (id: string, start: number, end: number): Task => ({
  id,
  title: id,
  date: '2026-11-29',
  start,
  end,
  status: 'todo',
  color: 'blue',
  createdBy: 'manual',
  createdAt: '2026-11-29T00:00:00Z',
  updatedAt: '2026-11-29T00:00:00Z',
  rev: 1,
});
test('cụm chồng lấn giới hạn cột và chạm đầu mút tái dùng cột', () => {
  const rows = layoutTasks(
    [task('a', 0, 60), task('b', 0, 30), task('c', 0, 15), task('d', 30, 60), task('e', 60, 61)],
    2,
  );
  expect(rows.find((row) => row.task.id === 'c')?.hidden).toBe(true);
  expect(rows.find((row) => row.task.id === 'd')?.column).toBe(1);
  expect(rows.find((row) => row.task.id === 'e')?.columns).toBe(1);
  expect(rows.find((row) => row.task.id === 'e')?.height).toBe(20);
});

test('hai, ba, bốn việc cùng giờ có đúng giới hạn và số ẩn', () => {
  for (const count of [2, 3, 4])
    for (const limit of [2, 3]) {
      const rows = layoutTasks(
        Array.from({ length: count }, (_, i) => task(String(i), 60, 120)),
        limit,
      );
      expect(rows.filter((row) => !row.hidden)).toHaveLength(Math.min(count, limit));
      expect(rows[0].hiddenCount).toBe(Math.max(0, count - limit));
      expect(rows.every((row) => row.columns === Math.min(count, limit))).toBe(true);
    }
});
test('chuỗi A-B-C một cụm dù A không trùng C và tái sử dụng cột', () => {
  const rows = layoutTasks([task('A', 60, 120), task('B', 90, 150), task('C', 120, 180)], 3);
  expect(rows.map((row) => row.column)).toEqual([0, 1, 0]);
  expect(rows.every((row) => row.columns === 2)).toBe(true);
  expect(new Set(rows.map((row) => row.groupId)).size).toBe(1);
});
test('cùng giờ bắt đầu ưu tiên kết thúc muộn hơn, rồi ID', () => {
  const rows = layoutTasks([task('z', 60, 120), task('b', 60, 180), task('a', 60, 180)], 2);
  expect(rows.map((row) => row.task.id)).toEqual(['a', 'b', 'z']);
  expect(rows.find((row) => row.task.id === 'z')?.hidden).toBe(true);
});
test('khối một phút giữ thời gian thật và không tạo trùng chỉ vì chiều cao render', () => {
  const rows = layoutTasks([task('a', 60, 61), task('b', 61, 62)], 2);
  expect(rows.every((row) => row.height === 20)).toBe(true);
  expect(rows.every((row) => row.columns === 1)).toBe(true);
  expect(new Set(rows.map((row) => row.groupId)).size).toBe(2);
});
