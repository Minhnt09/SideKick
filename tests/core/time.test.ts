import { expect, test } from 'vitest';
import { parseTime, formatTime } from '../../src/core/lib/time';
test('24:00 chỉ hợp lệ làm giờ kết thúc', () => {
  expect(parseTime('24:00', true)).toBe(1440);
  expect(formatTime(1440)).toBe('24:00');
  expect(() => parseTime('24:00')).toThrow();
  expect(() => parseTime('07:60')).toThrow();
});
