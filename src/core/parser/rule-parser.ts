import type { Change } from '../operations/operations';
import type { Task, Expense } from '../db/schemas';
import { normalize, formatTime, today as clockDay, type Clock } from '../lib/time';
import { parseDate, formatDate, shiftDate, dayOfWeek } from '../lib/date';
export const MAX_COMMAND_LENGTH = 500;
export type ParseContext = {
  today?: string;
  clock?: Clock;
  tasks: Task[];
  intent?: 'task' | 'expense';
  taskId?: string;
};
export type ParseResult =
  | { kind: 'ready'; changes: Change[]; summary: string }
  | { kind: 'intent'; message: string }
  | { kind: 'choose-task'; message: string; candidates: Task[] }
  | { kind: 'error' | 'clarify'; code: string; message: string; suggestions: string[] };
type Failure = Extract<ParseResult, { code: string }>;
const suggestions = ['Thêm việc gửi báo giá', '7h mai đi học', 'ăn cơm 40k, uống nước 50k'];
class ParseIssue extends Error {
  constructor(
    readonly kind: 'error' | 'clarify',
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}
function fail(kind: 'error' | 'clarify', code: string, message: string): never {
  throw new ParseIssue(kind, code, message);
}
function clean(text: string): string {
  let first = 0,
    last = text.length;
  const edge = (char: string) => char.trim() === '' || ',;:'.includes(char);
  while (first < last && edge(text[first])) first++;
  while (last > first && edge(text[last - 1])) last--;
  return text.slice(first, last).replace(/\s+/g, ' ');
}
function remove(text: string, index: number, length: number): string {
  return clean(text.slice(0, index) + ' ' + text.slice(index + length));
}
function strip(text: string, pattern: RegExp): string {
  const match = pattern.exec(normalize(text));
  return match ? remove(text, match.index, match[0].length) : text;
}
function lead(text: string): string {
  return strip(
    text,
    /^(?:(?:tao|them)\s+(?:1\s+)?(?:lich|viec)(?:\s+cho toi)?(?:\s+vao)?|toi tieu|tieu)\b\s*/,
  );
}
function name(text: string): string {
  const result = clean(text);
  if (!result || result.length > 120)
    fail('error', 'NAME', 'Nhập tên hoặc nội dung từ 1 đến 120 ký tự.');
  return result;
}
function datePart(text: string, today: string): { text: string; date: string; explicit: boolean } {
  const value = normalize(text);
  const numeric = /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/.exec(value);
  if (numeric) {
    try {
      const date = parseDate(
        numeric[1].padStart(2, '0') +
          '/' +
          numeric[2].padStart(2, '0') +
          '/' +
          (numeric[3] ?? today.slice(0, 4)),
      );
      return { text: remove(text, numeric.index, numeric[0].length), date, explicit: true };
    } catch {
      fail('error', 'DATE', 'Ngày không hợp lệ. Nhập ngày tồn tại theo dd/MM/yyyy.');
    }
  }
  const relative =
    /\b(hom nay|hom qua|ngay mai|mai|mot|thu [2-7]|thu (?:hai|ba|tu|nam|sau|bay)|cn|chu nhat)\b/.exec(
      value,
    );
  if (!relative) return { text, date: today, explicit: false };
  const token = relative[0];
  let offset = 0;
  if (token === 'hom qua') offset = -1;
  else if (token === 'mai' || token === 'ngay mai') offset = 1;
  else if (token === 'mot') offset = 2;
  else if (token !== 'hom nay') {
    const weekdays: Record<string, number> = { hai: 1, ba: 2, tu: 3, nam: 4, sau: 5, bay: 6 };
    const target =
      token === 'cn' || token === 'chu nhat'
        ? 0
        : /\d/.test(token)
          ? Number(token.slice(-1)) - 1
          : weekdays[token.slice(4)];
    const current = dayOfWeek(today);
    offset = (target - current + 7) % 7;
  }
  return {
    text: remove(text, relative.index, relative[0].length),
    date: shiftDate(today, offset),
    explicit: true,
  };
}
const timePattern =
  /\b(?:(sang|trua|chieu|toi|dem)\s+)?(\d{1,2})(?:h(?:(\d{1,2})|\s+(ruoi))?|:(\d{2}))(?:\s+(sang|trua|chieu|toi|dem))?\b/;
type ParsedTime = { text: string; hour: number; minute: number; period?: string };
function clock(text: string): ParsedTime | undefined {
  const match = timePattern.exec(normalize(text));
  if (!match) return;
  return {
    text: remove(text, match.index, match[0].length),
    hour: Number(match[2]),
    minute: match[4] ? 30 : Number(match[3] ?? match[5] ?? 0),
    period: match[1] ?? match[6],
  };
}
function minutes(value: ParsedTime, end = false, inherited?: string): number {
  const { hour, minute } = value,
    period = value.period ?? (hour < 13 ? inherited : undefined);
  if (minute > 59) fail('error', 'MINUTE', 'Phút phải từ 00 đến 59. Sửa lại giờ.');
  if (hour > 24 || (hour === 24 && (!end || minute !== 0)))
    fail(
      'error',
      end ? 'END' : 'START',
      end ? 'Giờ kết thúc tối đa 24:00.' : 'Giờ bắt đầu phải từ 00:00 đến 23:59.',
    );
  if (hour === 24) return 1440;
  if (hour === 12 && (period === 'toi' || period === 'dem'))
    fail('clarify', 'TIME_DATE', 'Nhập giờ 24 giờ và ngày cụ thể cho “12h tối/đêm”.');
  let converted = hour;
  if (period === 'trua') {
    if (hour >= 1 && hour <= 3) converted += 12;
    else if (hour < 10 || hour > 12)
      fail('clarify', 'PERIOD', 'Buổi trưa chưa rõ. Nhập giờ theo hệ 24 giờ.');
  } else if (period === 'chieu' || period === 'toi') {
    if (hour >= 1 && hour <= 11) converted += 12;
  } else if (period === 'dem') {
    if (hour >= 9 && hour <= 11) converted += 12;
    else if (hour < 1 || hour > 5)
      fail('clarify', 'PERIOD', 'Giờ đêm chưa rõ. Nhập giờ theo hệ 24 giờ.');
  }
  return converted * 60 + minute;
}
const amountPattern =
  /(?<![\w/:.])(\d{1,3}(?:\.\d{3})+|\d+(?:[.,]\d+)?)(?:\s*(k|nghin|tr|d)\b)?(?![\w/.])/g;
function moneyTokens(text: string): RegExpExecArray[] {
  return Array.from(normalize(text).matchAll(amountPattern));
}
function moneyPresent(text: string): boolean {
  return moneyTokens(text).some(
    (match) => !!match[2] || match.index + match[0].length === text.trimEnd().length,
  );
}
function removeMoney(text: string): string {
  const tokens = moneyTokens(text).filter(
    (match) => !!match[2] || match.index + match[0].length === text.trimEnd().length,
  );
  for (const token of tokens.reverse()) text = remove(text, token.index, token[0].length);
  return strip(text, /\bhet\b/);
}
export function suggestCategory(text: string): Expense['category'] {
  const groups: [Expense['category'], string[]][] = [
    ['food', ['an', 'com', 'uong', 'ca phe', 'tra sua']],
    ['transport', ['xang', 'grab', 'xe', 'gui xe']],
    ['shopping', ['quan ao', 'giay', 'sieu thi']],
    ['bills', ['tien dien', 'tien nuoc', 'internet']],
    ['fun', ['xem phim', 'karaoke', 've phim']],
    ['health', ['thuoc', 'kham benh']],
  ];
  const normalized = normalize(text),
    matches = groups.flatMap(([category, words]) =>
      words
        .filter((word) => new RegExp('(?:^|\\W)' + word + '(?=$|\\W)').test(normalized))
        .map((word) => ({ category, length: word.length })),
    );
  const longest = Math.max(0, ...matches.map((match) => match.length)),
    winners = new Set(
      matches.filter((match) => match.length === longest).map((match) => match.category),
    );
  return winners.size === 1 ? [...winners][0] : 'other';
}
function splitExpenses(text: string): string[] {
  const protectedText = text.replace(/(\d),(\d)/g, '$1\u0001$2');
  return protectedText.split(',').flatMap((part) => {
    let rest = part;
    const results: string[] = [];
    const separators = Array.from(normalize(part).matchAll(/ va /g));
    let consumed = 0;
    for (const separator of separators) {
      const left = part.slice(consumed, separator.index).replaceAll('\u0001', ',');
      if (moneyPresent(left)) {
        results.push(left);
        consumed = separator.index + separator[0].length;
      }
    }
    rest = part.slice(consumed);
    results.push(rest.replaceAll('\u0001', ','));
    return results;
  });
}
function expenses(text: string, today: string): ParseResult {
  const dated = datePart(lead(text), today),
    parts = splitExpenses(dated.text);
  const changes: Change[] = parts.map((part, index) => {
    const value = clean(part),
      tokens = moneyTokens(value).filter(
        (token) => !!token[2] || token.index + token[0].length === value.length,
      );
    if (tokens.length !== 1)
      fail(
        'error',
        'MISSING_AMOUNT',
        'Khoản ' + (index + 1) + ' thiếu hoặc chưa rõ số tiền. Sửa đủ mọi khoản rồi thực hiện lại.',
      );
    const token = tokens[0],
      unit = token[2],
      numeric = token[1];
    if (/-\s*$/.test(value.slice(0, token.index)))
      fail('error', 'AMOUNT_POSITIVE', 'Số tiền phải lớn hơn 0. Không dùng số âm.');
    if (!unit && token.index === 0)
      fail('clarify', 'MONEY_UNIT', 'Số tiền đứng trước nội dung cần đơn vị, như 40k hoặc 40000đ.');
    const number = /^\d{1,3}(?:\.\d{3})+$/.test(numeric)
      ? Number(numeric.replaceAll('.', ''))
      : Number(numeric.replace(',', '.'));
    const amount = number * (unit === 'k' || unit === 'nghin' ? 1000 : unit === 'tr' ? 1000000 : 1);
    if (!Number.isInteger(amount))
      fail('error', 'AMOUNT_INTEGER', 'Số tiền phải là số nguyên VND. Sửa phần lẻ dưới một đồng.');
    if (amount <= 0) fail('error', 'AMOUNT_POSITIVE', 'Số tiền phải lớn hơn 0. Nhập lại số tiền.');
    if (amount > 999999999)
      fail('error', 'AMOUNT_MAX', 'Số tiền tối đa 999.999.999 đồng. Sửa lại số tiền.');
    if (!unit && amount < 1000)
      fail('clarify', 'MONEY_UNIT', 'Thêm đơn vị k/nghìn/tr/đ hoặc nhập đầy đủ số tiền VND.');
    const content = name(strip(remove(value, token.index, token[0].length), /\bhet\b/));
    return {
      table: 'expenses',
      patch: {
        text: content,
        date: dated.date,
        amount,
        category: suggestCategory(content),
        createdBy: 'quick',
      },
    };
  });
  return {
    kind: 'ready',
    changes,
    summary: 'Đã ghi chi tiêu ' + changes.length + ' khoản, ngày ' + formatDate(dated.date) + '.',
  };
}
function task(text: string, today: string): ParseResult {
  const separator = / den /.exec(normalize(text));
  const first = separator ? text.slice(0, separator.index) : text;
  const last = separator ? text.slice(separator.index + separator[0].length) : undefined;
  const dated = datePart(lead(first), today),
    startClock = clock(dated.text);
  if (!startClock) fail('error', 'TIME', 'Nhập giờ bắt đầu, như 7h hoặc 07:30.');
  if (clock(startClock.text))
    fail(
      'clarify',
      'TIME',
      'Có nhiều giờ bắt đầu. Chỉ nêu một giờ hoặc dùng từ đến cho giờ kết thúc.',
    );
  const start = minutes(startClock);
  let end = Math.min(start + 60, 1440);
  if (last !== undefined) {
    const endDate = datePart(last, today);
    if (endDate.explicit && endDate.date !== dated.date)
      fail(
        'error',
        'CROSS_DAY',
        'Việc qua nửa đêm chưa được lưu. Tạo thủ công hai việc: đến 24:00 và từ 00:00 hôm sau.',
      );
    const endClock = clock(endDate.text);
    if (!endClock || endClock.text.trim())
      fail('clarify', 'END', 'Nhập lại giờ kết thúc theo hệ 24 giờ.');
    end = minutes(endClock, true, startClock.period);
    if (end <= start)
      fail(
        'clarify',
        'END',
        'Giờ kết thúc chưa sau giờ bắt đầu. Nhập lại giờ kết thúc theo hệ 24 giờ; không tự suy sang ngày hoặc buổi khác.',
      );
  }
  const title = name(strip(startClock.text, /\btu\s*$/));
  return {
    kind: 'ready',
    changes: [
      {
        table: 'tasks',
        patch: {
          title,
          date: dated.date,
          start,
          end,
          status: 'todo',
          color: 'blue',
          createdBy: 'quick',
        },
      },
    ],
    summary:
      'Đã thêm việc “' +
      title +
      '”, ' +
      formatDate(dated.date) +
      ', ' +
      formatTime(start) +
      '–' +
      formatTime(end) +
      '.',
  };
}
function weeklyTask(text: string, today: string): ParseResult | undefined {
  const week = /\bca tuan(?: nay| sau| truoc)?\b/.exec(normalize(text));
  if (!week) return;
  let rest = remove(text, week.index, week[0].length);
  const excluded = new Set<number>();
  const exception = /\btru\b/.exec(normalize(rest));
  if (exception) {
    let days = normalize(rest.slice(exception.index + exception[0].length));
    const weekdays: Record<string, number> = { hai: 1, ba: 2, tu: 3, nam: 4, sau: 5, bay: 6 };
    days = days.replace(
      /\b(?:thu ([2-7]|hai|ba|tu|nam|sau|bay)|chu nhat|cn)\b/g,
      (_match, day: string | undefined) => {
        excluded.add(day ? (Number(day) ? Number(day) - 1 : weekdays[day]) : 0);
        return '';
      },
    );
    if (days.replace(/\bva\b|[,;\s]/g, ''))
      fail('clarify', 'WEEKDAYS', 'Nêu ngày cần bỏ như “trừ thứ 7 và chủ nhật”.');
    rest = rest.slice(0, exception.index);
  }
  rest = strip(rest, /^(?:them|tao)(?: cho toi)?\s+/);
  const offset = week[0].endsWith(' sau') ? 7 : week[0].endsWith(' truoc') ? -7 : 0;
  const monday = shiftDate(today, -((dayOfWeek(today) + 6) % 7) + offset);
  const result = task(rest, monday);
  if (result.kind !== 'ready') return result;
  const changes: Change[] = [];
  for (let index = 0; index < 7; index++) {
    const date = shiftDate(monday, index);
    if (!excluded.has(dayOfWeek(date)))
      changes.push({ ...result.changes[0], patch: { ...result.changes[0].patch, date } });
  }
  if (!changes.length) fail('clarify', 'WEEKDAYS', 'Không còn ngày nào để thêm việc.');
  return {
    kind: 'ready',
    changes,
    summary:
      'Đã thêm ' +
      changes.length +
      ' việc trong tuần ' +
      formatDate(monday) +
      '–' +
      formatDate(shiftDate(monday, 6)) +
      '.',
  };
}
const completion = /^danh dau xong (.+)$/;

export function needsTaskLookup(input: string): boolean {
  return completion.test(normalize(input.trim().replace(/\s+/g, ' ')));
}

export function parseCommand(input: string, context: ParseContext): ParseResult {
  try {
    if (input.length > MAX_COMMAND_LENGTH)
      fail('error', 'INPUT', 'Tối đa 500 ký tự. Rút ngắn câu rồi thử lại.');
    const today = context.clock ? clockDay(context.clock) : context.today;
    if (!today) fail('error', 'DATE', 'Thiếu ngày từ đồng hồ được truyền vào.');
    let text = input.normalize('NFC').trim().replace(/\s+/g, ' ');
    const normalized = normalize(text);
    if (!text || text.length > MAX_COMMAND_LENGTH)
      fail('error', 'INPUT', 'Nhập câu từ 1 đến 500 ký tự.');
    const weekly = weeklyTask(text, today);
    if (weekly) return weekly;
    if (/\btuan (nay|sau|truoc)\b/.test(normalized))
      fail(
        'clarify',
        'DATE_EXPLICIT',
        'Nhập ngày cụ thể theo dd/MM hoặc dd/MM/yyyy thay cho tuần này/sau/trước.',
      );
    const done = completion.exec(normalized);
    if (done) {
      const matches = context.tasks.filter(
        (row) => normalize(row.title.trim()) === done[1].trim(),
      );
      const candidates = matches.filter((row) => !row.date);
      if (matches.length && !candidates.length)
        fail('error', 'NOT_FOUND', 'Lịch chỉ dùng để ghi kế hoạch. Bạn có thể đánh dấu xong trong Công việc.');
      if (!candidates.length)
        fail('error', 'NOT_FOUND', 'Không tìm thấy việc trùng toàn bộ tên. Kiểm tra lại tên việc.');
      const selected = context.taskId
        ? candidates.find((row) => row.id === context.taskId)
        : matches.length === 1
          ? candidates[0]
          : undefined;
      if (!selected) {
        if (context.taskId) fail('error', 'NOT_FOUND', 'Việc đã thay đổi. Chọn lại việc.');
        return { kind: 'choose-task', message: 'Chọn việc cần đánh dấu xong.', candidates };
      }
      return {
        kind: 'ready',
        changes: [
          { table: 'tasks', id: selected.id, expectedRev: selected.rev, patch: { status: 'done' } },
        ],
        summary: 'Đã đánh dấu xong “' + selected.title + '”, Chưa xếp lịch.',
      };
    }
    const hasTime = !!clock(text),
      hasMoney = moneyPresent(text);
    if (hasTime && hasMoney && !context.intent)
      return { kind: 'intent', message: 'Bạn muốn thêm việc hay ghi chi tiêu?' };
    if (context.intent === 'task') text = removeMoney(text);
    if (context.intent === 'expense') {
      const time = clock(text);
      if (time) text = time.text;
      return expenses(text, today);
    }
    if (hasTime) return task(text, today);
    if (/^them viec\s+/.test(normalized)) {
      const title = name(lead(text));
      return {
        kind: 'ready',
        changes: [
          { table: 'tasks', patch: { title, status: 'todo', color: 'blue', createdBy: 'quick' } },
        ],
        summary: 'Đã thêm việc “' + title + '”, Chưa xếp lịch.',
      };
    }
    if (hasMoney) {
      const input = normalize(datePart(text, today).text);
      const source = /^(?:nhan luong\b|luong\s+\d)/.test(input)
        ? 'salary'
        : /^(?:nhan thuong\b|thuong\s+\d)/.test(input)
          ? 'bonus'
          : /^(?:thu nhap|nhan tien)\b/.test(input)
            ? 'other'
            : undefined;
      if (source) {
        const result = expenses(text, today);
        if (result.kind !== 'ready') return result;
        if (result.changes.length !== 1)
          fail('clarify', 'INCOME_BATCH', 'Nhập riêng từng khoản thu để tránh ghi nhầm.');
        const patch = result.changes[0].patch!;
        return {
          kind: 'ready',
          changes: [
            {
              table: 'incomes',
              patch: {
                text: patch['text'],
                amount: patch['amount'],
                date: patch['date'],
                createdBy: 'quick',
                source,
              },
            },
          ],
          summary: 'Đã ghi khoản thu ' + Number(patch['amount']).toLocaleString('vi-VN') + ' đ.',
        };
      }
      if (/^chuyen khoan\b/.test(input))
        fail(
          'clarify',
          'TRANSFER',
          'Bạn muốn ghi thu hay chi? Dùng “nhận tiền” hoặc “chi” trước số tiền.',
        );
      return expenses(text, today);
    }
    fail('error', 'UNKNOWN', 'Chưa hiểu câu này. Chọn một câu gợi ý rồi sửa nội dung.');
  } catch (error: unknown) {
    const result: Failure =
      error instanceof ParseIssue
        ? { kind: error.kind, code: error.code, message: error.message, suggestions }
        : {
            kind: 'error',
            code: 'UNKNOWN',
            message: 'Chưa hiểu câu này. Chọn một câu gợi ý rồi sửa nội dung.',
            suggestions,
          };
    return result;
  }
}
