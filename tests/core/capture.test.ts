import { it, expect } from 'vitest';
import { capture } from '../../src/core/parser/capture';
const parse = (s: string) => capture(s, '2026-12-14');
it('excludes balances, account digits and time', () => {
  expect(
    parse('VCB TK 12345678 -85,000 VND 12:35 13/12/2026 SD 15,000,000 VND ND HIGHLANDS'),
  ).toMatchObject({ amount: 85000, direction: 'expense', group: 'food', date: '2026-12-13' });
  expect(parse('TCB GD: +18.000.000 VND Số dư 50.000.000 VND ND LUONG')).toMatchObject({
    amount: 18000000,
    direction: 'income',
    group: 'salary',
  });
  expect(parse('MB TK 999999 SD 25.000.000 VND').amount).toBeNull();
});
it('ignores change, cash received, subtotal and invalid totals', () => {
  expect(
    parse(
      'KFC\nTạm tính 99.000\nGiảm giá 10.000\nTHANH TOÁN 89.000\nTiền khách đưa 100.000\nTiền thừa 11.000',
    ),
  ).toMatchObject({ amount: 89000, group: 'food' });
  expect(parse('BIDV 350.000 VND\nNgười nhận: A')).toMatchObject({
    amount: 350000,
    direction: 'expense',
  });
  expect(parse('ACB +12.000 VND chuyển nội bộ').direction).toBe('unknown');
  expect(parse('100.000 VND\n120.000 VND').amount).toBeNull();
  expect(parse('1.000.000.000 VND').amount).toBeNull();
});
it('refuses secrets, failure and foreign currency', () => {
  for (const s of ['OTP 123456', 'Mã xác thực 123456', '10 USD', 'Giao dịch thất bại', 'pending'])
    expect(() => parse(s)).toThrow();
});

it('parses signs next to the separator without treating a clock as money', () => {
  expect(parse('MB GD:-100,000VND 13:25 SD 300,000VND')).toMatchObject({
    amount: 100000,
    direction: 'expense',
  });
  expect(parse('TCB GD:+40000 VND 20:00')).toMatchObject({ amount: 40000, direction: 'income' });
  expect(parse('Thanh toán:125.000')).toMatchObject({ amount: 125000, direction: 'expense' });
});
