import { fixedClock } from './test-clock';
import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseCommand, type ParseResult } from '../../src/core/parser/rule-parser';
import { Database } from '../../src/core/db/database';
import { Operations } from '../../src/core/operations/operations';
import { snapshot } from '../../src/core/db/queries';
type Expected = {
  kind: ParseResult['kind'];
  code?: string;
  date?: string;
  start?: number;
  end?: number;
  title?: string;
  amounts?: number[];
  categories?: string[];
  texts?: string[];
};
type Case = {
  id: number;
  input: string;
  expected: Expected;
  today?: string;
};
const ready = (date: string, start: number, end: number, title?: string): Expected => ({
  kind: 'ready',
  date,
  start,
  end,
  title,
});
const error = (code: string): Expected => ({ kind: 'error', code });
const clarify = (code: string): Expected => ({ kind: 'clarify', code });
const expense = (amounts: number[], categories: string[], texts?: string[]): Expected => ({
  kind: 'ready',
  amounts,
  categories,
  texts,
});
const cases: Case[] = [
  {
    id: 1,
    input: 'Tạo 1 lịch cho tôi vào sáng 7h thứ 7 đi học đến 10h',
    expected: ready('2026-11-28', 420, 600, 'đi học'),
  },
  {
    id: 2,
    input: 'Tạo lịch 7h sáng thứ 7 đi học đến 10h',
    expected: ready('2026-11-28', 420, 600, 'đi học'),
  },
  {
    id: 3,
    input: 'Thêm việc họp nhóm 3h chiều',
    expected: ready('2026-11-27', 900, 960, 'họp nhóm'),
  },
  { id: 4, input: '7h30 mai đi học', expected: ready('2026-11-28', 450, 510) },
  { id: 5, input: '7:30 mai đi học', expected: ready('2026-11-28', 450, 510) },
  { id: 6, input: '7h rưỡi mai đi học', expected: ready('2026-11-28', 450, 510) },
  { id: 7, input: '7h mốt đi học', expected: ready('2026-11-29', 420, 480) },
  { id: 8, input: '7h CN đi học', expected: ready('2026-11-29', 420, 480) },
  { id: 9, input: '7h 28/11 đi học', expected: ready('2026-11-28', 420, 480) },
  { id: 10, input: '7h 29/2/2026 đi học', expected: error('DATE') },
  { id: 11, input: '7h 31/11 đi học', expected: error('DATE') },
  { id: 12, input: '7h thứ 6 đi học', expected: ready('2026-11-27', 420, 480) },
  { id: 13, input: '7h hôm nay đi học', expected: ready('2026-11-27', 420, 480) },
  { id: 14, input: '7h hôm qua đi học', expected: ready('2026-11-26', 420, 480) },
  {
    id: 15,
    input: '7h thứ 7 đi học',
    today: '2026-11-28',
    expected: ready('2026-11-28', 420, 480),
  },
  { id: 16, input: '12h trưa đi ăn', expected: ready('2026-11-27', 720, 780) },
  { id: 17, input: '1h trưa họp', expected: ready('2026-11-27', 780, 840) },
  { id: 18, input: '10h trưa họp', expected: ready('2026-11-27', 600, 660) },
  { id: 19, input: '3h chiều họp', expected: ready('2026-11-27', 900, 960) },
  { id: 20, input: '9h tối họp', expected: ready('2026-11-27', 1260, 1320) },
  { id: 21, input: '11h đêm học', expected: ready('2026-11-27', 1380, 1440) },
  { id: 22, input: '2h đêm học', expected: ready('2026-11-27', 120, 180) },
  { id: 23, input: '12h tối học', expected: clarify('TIME_DATE') },
  { id: 24, input: '12h đêm học', expected: clarify('TIME_DATE') },
  { id: 25, input: '23h30 học', expected: ready('2026-11-27', 1410, 1440) },
  { id: 26, input: '23h học đến 24h', expected: ready('2026-11-27', 1380, 1440) },
  { id: 27, input: '24h học', expected: error('START') },
  { id: 28, input: '23h học đến 1h ngày mai', expected: error('CROSS_DAY') },
  { id: 29, input: '7h60 học', expected: error('MINUTE') },
  { id: 30, input: 'Thêm việc gửi báo giá', expected: { kind: 'ready', title: 'gửi báo giá' } },
  { id: 31, input: 'Đánh dấu xong gửi báo giá', expected: { kind: 'ready' } },
  { id: 32, input: 'Đánh dấu xong họp nhóm', expected: { kind: 'choose-task' } },
  { id: 33, input: 'Đánh dấu xong việc không tồn tại', expected: error('NOT_FOUND') },
  {
    id: 34,
    input: 'tiêu 40k ăn cơm, 50k uống nước',
    expected: expense([40000, 50000], ['food', 'food']),
  },
  {
    id: 35,
    input: 'hôm nay ăn cơm 40k, uống nước 50k',
    expected: expense([40000, 50000], ['food', 'food']),
  },
  { id: 36, input: 'ăn cơm 40k, uống nước', expected: error('MISSING_AMOUNT') },
  { id: 37, input: 'mua 2 bút 20k', expected: expense([20000], ['other'], ['mua 2 bút']) },
  { id: 38, input: 'ăn cơm 40000', expected: expense([40000], ['food']) },
  { id: 39, input: 'ăn cơm 40', expected: clarify('MONEY_UNIT') },
  { id: 40, input: 'cà phê 25,5k', expected: expense([25500], ['food']) },
  { id: 41, input: 'cà phê 25.5k', expected: expense([25500], ['food']) },
  { id: 42, input: 'tiền điện 1.500.000', expected: expense([1500000], ['bills']) },
  { id: 43, input: '1.500.000đ tiền điện', expected: expense([1500000], ['bills']) },
  {
    id: 44,
    input: 'xăng 70k và ăn cơm 40k',
    expected: expense([70000, 40000], ['transport', 'food']),
  },
  { id: 45, input: 'tiền điện 999.999.999đ', expected: expense([999999999], ['bills']) },
  { id: 46, input: 'tiền điện 1.000.000.000đ', expected: error('AMOUNT_MAX') },
  { id: 47, input: 'cà phê 0đ', expected: error('AMOUNT_POSITIVE') },
  { id: 48, input: '7h ăn sáng hết 40k', expected: { kind: 'intent' } },
  { id: 49, input: '7h thứ Ba tuần sau đi học', expected: clarify('DATE_EXPLICIT') },
  { id: 50, input: '3h chiều họp đến 5h', expected: ready('2026-11-27', 900, 1020, 'họp') },
  { id: 51, input: '3h chiều họp đến 2h', expected: clarify('END') },
  { id: 52, input: '3h chiều họp đến 17h', expected: ready('2026-11-27', 900, 1020, 'họp') },
  { id: 53, input: 'Đánh dấu xong DOC BAO CAO', expected: { kind: 'ready' } },
  { id: 54, input: 'cà phê 25,5đ', expected: error('AMOUNT_INTEGER') },
  { id: 55, input: 'sáng 11h họp đến 1h', expected: clarify('END') },
  { id: 56, input: 'sáng 11h họp đến 12h', expected: ready('2026-11-27', 660, 720, 'họp') },
];
const business = (rows: Awaited<ReturnType<typeof snapshot>>) =>
  [...rows.tasks, ...rows.expenses, ...rows.notes].map((row) => {
    const { rev, createdAt, updatedAt, ...value } = row;
    expect(rev).toBeGreaterThan(0);
    expect(createdAt).toBeTruthy();
    expect(updatedAt).toBeTruthy();
    return value;
  });
for (const c of cases)
  test('ca ' + c.id + ': ' + c.input, async () => {
    const db = new Database('parser-' + crypto.randomUUID()),
      ops = new Operations(db, fixedClock);
    try {
      const titles =
        c.id === 31
          ? ['gửi báo giá']
          : c.id === 32
            ? ['họp nhóm', 'họp nhóm']
            : c.id === 53
              ? ['Đọc báo cáo', 'Đọc báo cáo tháng']
              : [];
      for (const title of titles)
        await ops.applyBatch([
          { table: 'tasks', patch: { title, status: 'todo', color: 'blue', createdBy: 'manual' } },
        ]);
      const before = await snapshot(db),
        context = { today: c.today ?? '2026-11-27', tasks: before.tasks };
      const parsed = parseCommand(c.input, context);
      expect(parsed.kind).toBe(c.expected.kind);
      expect(await snapshot(db)).toEqual(before);
      if (parsed.kind === 'error' || parsed.kind === 'clarify')
        expect(parsed.code).toBe(c.expected.code);
      async function applyAndUndo(result: ParseResult) {
        expect(result.kind).toBe('ready');
        if (result.kind !== 'ready') throw new Error('Câu sửa phải đủ dữ liệu');
        const prior = await snapshot(db),
          entry = await ops.applyBatch(result.changes);
        expect(await db.revision()).toBe(prior.dataRev + 1);
        expect(entry.images).toHaveLength(result.changes.length);
        await ops.undo(entry.id);
        expect(business(await snapshot(db))).toEqual(business(prior));
      }
      if (parsed.kind === 'ready') {
        const patch = parsed.changes[0].patch;
        if (c.expected.title) expect(patch?.['title']).toBe(c.expected.title);
        if (c.expected.date) {
          expect(patch).toMatchObject({
            date: c.expected.date,
            start: c.expected.start,
            end: c.expected.end,
          });
          expect(parsed.summary).toContain(
            c.expected.date.slice(8) +
              '/' +
              c.expected.date.slice(5, 7) +
              '/' +
              c.expected.date.slice(0, 4),
          );
        }
        if (c.id === 30) {
          expect(patch?.['date']).toBeUndefined();
          expect(patch?.['start']).toBeUndefined();
          expect(patch?.['end']).toBeUndefined();
        }
        if (c.expected.amounts) {
          expect(parsed.changes.map((row) => row.patch?.['amount'])).toEqual(c.expected.amounts);
          expect(parsed.changes.map((row) => row.patch?.['category'])).toEqual(
            c.expected.categories,
          );
          if (c.expected.texts)
            expect(parsed.changes.map((row) => row.patch?.['text'])).toEqual(c.expected.texts);
        }
        if (c.id === 31) {
          const plan = { ...before.tasks[0], id: 'plan', date: context.today, start: 540, end: 600 };
          expect(parseCommand(c.input, { ...context, tasks: [plan] })).toMatchObject(error('NOT_FOUND'));
          const mixed = { ...context, tasks: [plan, ...context.tasks] };
          expect(parseCommand(c.input, mixed)).toMatchObject({
            kind: 'choose-task', candidates: before.tasks,
          });
          expect(parseCommand(c.input, { ...mixed, taskId: before.tasks[0].id })).toEqual(parsed);
          expect(parseCommand(c.input, { ...mixed, taskId: plan.id })).toMatchObject(error('NOT_FOUND'));
        }
        if (c.id === 31 || c.id === 53) {
          expect(parsed.changes).toHaveLength(1);
          expect(parsed.changes[0]).toMatchObject({
            id: (c.id === 53
              ? before.tasks.find((row) => row.title === 'Đọc báo cáo')
              : before.tasks[0]
            )?.id,
            patch: { status: 'done' },
          });
        }
        await applyAndUndo(parsed);
      }
      if (c.id === 32) {
        expect(parsed.kind).toBe('choose-task');
        if (parsed.kind === 'choose-task') {
          expect(parsed.candidates).toHaveLength(2);
          await applyAndUndo(
            parseCommand(c.input, { ...context, taskId: parsed.candidates[1].id }),
          );
        }
      }
      if (c.id === 36) {
        const fixed = parseCommand('ăn cơm 40k, uống nước 50k', context);
        if (fixed.kind === 'ready') expect(fixed.changes).toHaveLength(2);
        await applyAndUndo(fixed);
      }
      if (c.id === 48)
        for (const intent of ['task', 'expense'] as const) {
          const branch = parseCommand(c.input, { ...context, intent });
          if (branch.kind === 'ready') {
            expect(branch.changes).toHaveLength(1);
            expect(branch.changes[0].table).toBe(intent === 'task' ? 'tasks' : 'expenses');
            expect(branch.changes[0].patch).toMatchObject(
              intent === 'task'
                ? { title: 'ăn sáng', date: '2026-11-27', start: 420, end: 480 }
                : { text: 'ăn sáng', date: '2026-11-27', amount: 40000, category: 'food' },
            );
          }
          await applyAndUndo(branch);
        }
      if (c.id === 49) {
        const fixed = parseCommand('7h 1/12 đi học', context);
        if (fixed.kind === 'ready')
          expect(fixed.changes[0].patch).toMatchObject({
            date: '2026-12-01',
            start: 420,
            end: 480,
          });
        await applyAndUndo(fixed);
      }
    } finally {
      await db.delete();
    }
  });
test('danh mục ca khớp đủ 56 câu trong đặc tả, không bỏ hoặc thay câu', () => {
  const rows = readFileSync('docs/04-test-cases.md', 'utf8')
    .split('\n')
    .filter((line) => /^\| \d+ \|/.test(line))
    .map((line) => ({ id: Number(line.split('|')[1].trim()), input: line.split('|')[2].trim() }));
  expect(rows).toHaveLength(56);
  expect(cases.map(({ id, input }) => ({ id, input }))).toEqual(rows);
});
