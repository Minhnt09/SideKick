import { expect, test } from 'vitest';
import { parseTime, formatTime } from '../../src/core/lib/time';
test('24:00 chỉ hợp lệ làm giờ kết thúc', () => {
  expect(parseTime('24:00', true)).toBe(1440);
  expect(formatTime(1440)).toBe('24:00');
  expect(() => parseTime('24:00')).toThrow();
  expect(() => parseTime('07:60')).toThrow();
});
test('mốc giờ đầu cuối ngày và phút cuối', () => {
  expect(parseTime('00:00')).toBe(0);
  expect(parseTime('23:59')).toBe(1439);
  expect(parseTime('24:00', true)).toBe(1440);
  for (const invalid of ['24:01','25:00','1:00','12:60']) expect(() => parseTime(invalid, true)).toThrow();
});
