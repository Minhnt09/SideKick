import { expect, test } from 'vitest';
import { parseDate, formatDate } from '../../src/core/lib/date';
test('ngày dd/MM/yyyy kiểm tra năm nhuận và ngày không tồn tại', () => {
  expect(parseDate('29/02/2024')).toBe('2024-02-29');
  expect(formatDate('2026-11-29')).toBe('29/11/2026');
  for (const invalid of ['31/02/2026', '29/02/2026', '11/29/2026', '1/2/2026'])
    expect(() => parseDate(invalid)).toThrow();
});
