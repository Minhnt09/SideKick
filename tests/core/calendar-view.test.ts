import { expect, test } from 'vitest';
import { taskGeometry, DAY_HEIGHT } from '../../src/core/calendar-view';
test('geometry dùng phút thật, chiều cao tối thiểu không đổi dữ liệu thời gian', () => {
  expect(taskGeometry(0, 1)).toEqual({ top: 0, height: 20 });
  expect(taskGeometry(360, 420)).toEqual({ top: 288, height: 48 });
  expect(taskGeometry(1439, 1440)).toEqual({ top: 1151.2, height: 20 });
  expect(DAY_HEIGHT).toBe(1152);
  expect(taskGeometry(0, 54).height).toBeLessThan(44);
  expect(taskGeometry(0, 55).height).toBe(44);
});
