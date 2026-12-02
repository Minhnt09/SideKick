import { expect, test } from 'vitest';
import { parseCommand } from '../../src/core/parser/rule-parser';

const input = 'thêm cho tôi cả tuần đi làm từ 8h sáng đến 5h chiều  trừ thứ 7 và chủ nhật';
test('the reported sentence creates exactly five weekday tasks, 08:00–17:00', () => {
  const result = parseCommand(input, { today: '2026-12-02', tasks: [] });
  expect(result.kind).toBe('ready');
  if (result.kind !== 'ready') throw Error(result.message);
  expect(result.changes.map(change => change.patch)).toEqual(
    ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'].map(date => ({
      title: 'đi làm', date, start: 480, end: 1020, status: 'todo', color: 'blue', createdBy: 'quick',
    })),
  );
});
test('next week crosses the year boundary and written weekday names are excluded', () => {
  const result = parseCommand('cả tuần sau đi làm từ 8h sáng đến 5h chiều trừ thứ bảy, chủ nhật', { today: '2026-12-31', tasks: [] });
  expect(result.kind).toBe('ready');
  if (result.kind !== 'ready') throw Error(result.message);
  expect(result.changes).toHaveLength(5);
  expect(result.changes[0].patch?.date).toBe('2027-01-04');
  expect(result.changes[4].patch?.date).toBe('2027-01-08');
});
test('unknown exclusions do not create partial or unexpected weekly tasks', () => {
  expect(parseCommand(input.replace('thứ 7 và chủ nhật', 'ngày nghỉ'), { today: '2026-12-02', tasks: [] })).toMatchObject({kind:'clarify', code:'WEEKDAYS'});
});
test('a single workday understands different morning and afternoon periods', () => {
  const result = parseCommand('đi làm từ 8h sáng đến 5h chiều', { today: '2026-12-02', tasks: [] });
  expect(result.kind).toBe('ready');
  if (result.kind === 'ready') expect(result.changes[0].patch).toMatchObject({title:'đi làm', start:480, end:1020});
});
