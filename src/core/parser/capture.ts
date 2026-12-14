import { isISODate } from '../lib/date';
export type Direction = 'expense' | 'income' | 'unknown';
export interface Candidate {
  amount: number | null;
  date: string;
  text: string;
  direction: Direction;
  group: string;
  warning: string;
}
export function plain(s: string) {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[Đđ]/g, 'd')
    .toLowerCase()
    .trim();
}
const merchants = [
  ['highlands', 'Highlands Coffee', 'food'],
  ['phuc long', 'Phúc Long', 'food'],
  ['grabfood', 'GrabFood', 'food'],
  ['shopeefood', 'ShopeeFood', 'food'],
  ['kfc', 'KFC', 'food'],
  ['grabbike', 'GrabBike', 'transport'],
  ['xanh sm', 'Xanh SM', 'transport'],
  ['shopee', 'Shopee', 'shopping'],
  ['lazada', 'Lazada', 'shopping'],
  ['evn', 'EVN', 'bills'],
  ['netflix', 'Netflix', 'fun'],
  ['spotify', 'Spotify', 'fun'],
  ['long chau', 'Long Châu', 'health'],
  ['pharmacity', 'Pharmacity', 'health'],
];
export function capture(raw: string, today: string): Candidate {
  if (!raw.trim() || raw.length > 6000)
    throw Error('Chọn vùng chứa tổng tiền hoặc dán tối đa 6.000 ký tự.');
  const s = plain(raw)
    .replace(/[−–]/g, '-')
    .replace(/₫/g, 'd')
    .replace(/:(?=[+-])/g, ': ')
    .replace(/(so tien|total|thanh toan|tong cong|tong tien):(?=\d)/g, '$1: ');
  if (
    /\b(otp|passcode|password|ma (?:xac thuc|bao mat|xac nhan|dang nhap)|mat khau|cvv|pin|verification code)\b/.test(
      s,
    )
  )
    throw Error('Không nhận nội dung chứa mã bảo mật. Hãy chọn thông báo giao dịch khác.');
  if (
    /that bai|khong thanh cong|dang xu ly|cho xu ly|pending|failed|bi tu choi|khong du so du/.test(
      s,
    )
  )
    throw Error('Giao dịch chưa hoàn tất. Hãy kiểm tra lại ngân hàng.');
  if (/\b(?:usd|eur|jpy|gbp)\b|[$€¥]/.test(s)) throw Error('Chỉ hỗ trợ giao dịch VND.');
  const d = s.match(/\b(\d{1,2})[./-](\d{1,2})[./-](\d{4})\b/);
  const iso = d
    ? [d[3], d[2].padStart(2, '0'), d[1].padStart(2, '0')].join('-')
    : s.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0];
  const date = iso && isISODate(iso) ? iso : '';
  const entries: { value: number; score: number; sign: string }[] = [];
  let receipt = false;
  for (const line of s.split(/\n/)) {
    const clean = line.split(
      /\b(?:so du|sd(?: kha dung)?|balance|du kha dung|phi gd|ma gd|ma giao dich|noi dung|nd:)\b/,
    )[0];
    if (
      /tam tinh|khach dua|tien thua|tien tra lai|giam gia|chiet khau|thue|subtotal|change due/.test(
        clean,
      )
    )
      continue;
    const total =
      /tong (?:cong|tien|thanh toan)|(?:can |phai )?thanh toan|grand total|amount due|^total\b/.test(
        clean,
      );
    if (total) receipt = true;
    for (const m of clean.matchAll(
      /(?<![\d.,/:-])([+-]?)\s{0,4}((?:\d{1,3}(?:[., ]\d{3})+|\d{1,12}))(?:[.,]00)?(?!\d|[.,/]\d)\s*(vnd|vndong|d\b)?/g,
    )) {
      const prefix = clean.slice(0, m.index);
      const label =
        /(?:so tien|amount|ghi no|ghi co|bien dong|ps|gd|tong cong|tong tien|thanh toan|total)\s*(?:[:=]\s*)?$/.test(
          prefix,
        );
      if (!m[3] && !label && !(total && m[2].length >= 4) && !(m[1] && /[.,]/.test(m[2]))) continue;
      if (!m[3] && /[:/-]\d/.test(clean.slice(m.index! + m[0].length, m.index! + m[0].length + 2)))
        continue;
      const value = Number(m[2].replace(/\D/g, ''));
      if (!value || value > 999999999) continue;
      entries.push({
        value,
        sign: m[1],
        score: m[1] ? 10 : total && label ? 9 : total ? 8 : label ? 7 : 4,
      });
    }
  }
  entries.sort((a, b) => b.score - a.score);
  const best = entries[0];
  const ambiguous =
    !best ||
    entries.some((x) => x.score === best.score && (x.value !== best.value || x.sign !== best.sign));
  const plus = best?.sign === '+' || /\b(ghi co|nhan tien|tien vao|credit)\b/.test(s);
  const minus = best?.sign === '-' || /\b(ghi no|chuyen di|nguoi nhan|tien ra|debit)\b/.test(s);
  const review = /hoan tien|chuyen noi bo|rut tien|tiet kiem|du no the|dao giao dich/.test(s);
  const direction: Direction =
    review || ambiguous || (plus && minus)
      ? 'unknown'
      : plus
        ? 'income'
        : minus || receipt
          ? 'expense'
          : 'unknown';
  const shop = merchants.find(([key]) => s.includes(key));
  const income = direction === 'income';
  const salary = /\bluong\b/.test(s);
  const bonus = /\bthuong\b/.test(s);
  return {
    amount: ambiguous ? null : best.value,
    date: date || today,
    direction,
    text: income
      ? salary
        ? 'Lương'
        : bonus
          ? 'Thưởng'
          : 'Khoản thu'
      : (shop?.[1] ?? (receipt ? 'Hóa đơn' : 'Chuyển khoản')),
    group: income
      ? salary
        ? 'salary'
        : bonus
          ? 'bonus'
          : 'other'
      : direction === 'expense'
        ? (shop?.[2] ?? 'other')
        : 'other',
    warning: [
      !date ? 'Chưa rõ ngày, đang dùng hôm nay.' : '',
      ambiguous ? 'Hãy nhập số tiền chính xác.' : '',
      review ? 'Kiểm tra chuyển nội bộ, hoàn tiền hoặc rút tiền.' : '',
      direction === 'unknown' ? 'Cần chọn thu hoặc chi.' : '',
    ]
      .filter(Boolean)
      .join(' '),
  };
}
