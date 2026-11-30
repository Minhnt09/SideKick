import { expect, test } from 'vitest';
import { performance } from 'node:perf_hooks';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { parseCommand } from '../../src/core/parser/rule-parser';
import { today } from '../../src/core/lib/time';
import { shiftDate, weekStart } from '../../src/core/lib/date';
const context = { today: '2026-11-27', tasks: [] };
for (const input of [
  'THEM VIEC GUI BAO GIA',
  'Thêm việc gửi báo giá',
  '  ThÊm   VIỆC   gửi   báo   giá  ',
])
  test('chuẩn hóa lệnh: ' + input, () => {
    const result = parseCommand(input, context);
    expect(result.kind).toBe('ready');
    if (result.kind === 'ready')
      expect(String(result.changes[0].patch?.['title']).toLocaleLowerCase()).toMatch(
        /g[uử]i b[aá]o gi[aá]/,
      );
  });
for (const input of ['ăn cơm 1.500.000', 'AN COM 1.500.000'])
  test('nhóm nghìn: ' + input, () => {
    const result = parseCommand(input, context);
    expect(result.kind === 'ready' ? result.changes[0].patch : undefined).toMatchObject({
      amount: 1500000,
      category: 'food',
    });
  });
for (const title of ['<b>Họp</b>', 'Học 📚 và nghỉ ☕'])
  test('nội dung văn bản thuần: ' + title, () => {
    const result = parseCommand('Thêm việc ' + title, context);
    expect(result.kind === 'ready' ? result.changes[0].patch?.['title'] : undefined).toBe(title);
  });
test('500 nhận để phân tích; 501 và 5.000 từ chối ngay, đo thời gian', () => {
  expect(parseCommand('a'.repeat(500), context)).not.toMatchObject({ code: 'INPUT' });
  expect(parseCommand('a'.repeat(501), context)).toMatchObject({ kind: 'error', code: 'INPUT' });
  const input = '9'.repeat(5000);
  const samples: number[] = [];
  for (let index = 0; index < 100; index++) {
    const start = performance.now();
    const result = parseCommand(input, context);
    samples.push(performance.now() - start);
    expect(result).toMatchObject({ kind: 'error', code: 'INPUT' });
  }
  const maxMs = Math.max(...samples),
    meanMs = samples.reduce((a, b) => a + b, 0) / samples.length;
  mkdirSync('tmp', { recursive: true });
  writeFileSync(
    'tmp/phase-4b-parser-perf.json',
    JSON.stringify({ characters: input.length, runs: 100, maxMs, meanMs }, null, 2),
  );
  console.info(
    'PARSER_PERFORMANCE ' + JSON.stringify({ characters: input.length, runs: 100, maxMs, meanMs }),
  );
  expect(maxMs).toBeLessThan(100);
});
test('clock được tiêm: qua nửa đêm, cuối tháng và cuối năm', () => {
  let date = new Date(2026, 10, 27, 23, 59);
  const clock = () => date;
  const run = () => parseCommand('7h mai đi học', { clock, tasks: [] });
  const day = () => {
    const result = run();
    return result.kind === 'ready' ? result.changes[0].patch?.['date'] : undefined;
  };
  expect(day()).toBe('2026-11-28');
  date = new Date(2026, 10, 28, 0, 1);
  expect(day()).toBe('2026-11-29');
  date = new Date(2026, 10, 30, 23, 59);
  expect(day()).toBe('2026-12-01');
  date = new Date(2026, 11, 31, 23, 59);
  expect(day()).toBe('2027-01-01');
  date = new Date(2027, 0, 1, 0, 1);
  expect(day()).toBe('2027-01-02');
  expect(today(clock)).toBe('2027-01-01');
  expect(shiftDate('2028-02-28', 1)).toBe('2028-02-29');
  expect(shiftDate('2028-02-29', 1)).toBe('2028-03-01');
  expect(weekStart('2027-01-01')).toBe('2026-12-28');
});
test('core không có đọc đồng hồ ngầm; không có HTML sink trong src', async () => {
  const { globSync } = await import('node:fs');
  for (const file of globSync('src/core/**/*.ts'))
    expect(readFileSync(file, 'utf8'), file).not.toMatch(/new\s+Date\s*\(|Date\.now\s*\(/);
  for (const file of globSync('src/**/*.{ts,html}'))
    expect(readFileSync(file, 'utf8'), file).not.toMatch(/innerHTML|bypassSecurityTrust/);
});

test('phép tính lịch thuần đối chiếu lịch Gregorian ở biên tháng và năm nhuận', () => {
  for (const year of [1900, 2000, 2026, 2027, 2028])
    for (let month = 1; month <= 12; month++) {
      const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
      for (const day of [1, last])
        for (const offset of [-40, -7, -1, 0, 1, 7, 40]) {
          const date = new Date(Date.UTC(year, month - 1, day)),
            iso = date.toISOString().slice(0, 10);
          date.setUTCDate(date.getUTCDate() + offset);
          expect(shiftDate(iso, offset)).toBe(date.toISOString().slice(0, 10));
        }
    }
});
