import { expect, test } from 'vitest';
import { parseCommand, suggestCategory } from '../../src/core/parser/rule-parser';
const context = { today: '2026-11-29', tasks: [] };
test('số tiền âm không được đổi thành khoản chi dương', () => {
  expect(parseCommand('cà phê -25k', context)).toMatchObject({
    kind: 'error',
    code: 'AMOUNT_POSITIVE',
  });
  expect(parseCommand('cà phê - 25k', context)).toMatchObject({
    kind: 'error',
    code: 'AMOUNT_POSITIVE',
  });
});
test('hai giờ không có từ đến phải hỏi lại, không giấu giờ thứ hai trong tên', () => {
  expect(parseCommand('7h họp 8h', context)).toMatchObject({ kind: 'clarify', code: 'TIME' });
});
test('nhóm chỉ khớp từ đầy đủ, cụm dài hơn thắng, đồng hạng khác nhóm dùng Khác', () => {
  expect(suggestCategory('bàn làm việc')).toBe('other');
  expect(suggestCategory('tiền nước uống')).toBe('bills');
  expect(suggestCategory('Grab giày')).toBe('other');
});
test('CN tính cả hôm nay, ngày không có năm dùng năm hiện tại dù đã qua', () => {
  const sunday = parseCommand('7h CN đi học', context),
    date = parseCommand('7h 1/1 đi học', context);
  expect(sunday.kind === 'ready' ? sunday.changes[0].patch?.['date'] : undefined).toBe(
    '2026-11-29',
  );
  expect(date.kind === 'ready' ? date.changes[0].patch?.['date'] : undefined).toBe('2026-01-01');
});
test('nội dung và câu quá giới hạn bị từ chối trước khi thành Change', () => {
  expect(parseCommand('Thêm việc ' + 'a'.repeat(121), context)).toMatchObject({
    kind: 'error',
    code: 'NAME',
  });
  expect(parseCommand('a'.repeat(2001), context)).toMatchObject({ kind: 'error', code: 'INPUT' });
});
