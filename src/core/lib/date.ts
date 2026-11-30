export function daysInMonth(year: number, month: number): number {
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    year < 0 ||
    year > 9999 ||
    month < 1 ||
    month > 12
  )
    return 0;
  if (month === 2) return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}
export function isISODate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return (
    !!match &&
    Number(match[3]) >= 1 &&
    Number(match[3]) <= daysInMonth(Number(match[1]), Number(match[2]))
  );
}
export function parseDate(value: string): string {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) throw new Error('Nhập ngày theo dd/MM/yyyy.');
  const iso = match[3] + '-' + match[2] + '-' + match[1];
  if (!isISODate(iso)) throw new Error('Ngày không tồn tại. Kiểm tra ngày, tháng và năm.');
  return iso;
}
export function formatDate(iso: string): string {
  return iso ? iso.slice(8) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '';
}
export function shiftDate(iso: string, days: number): string {
  if (!isISODate(iso) || !Number.isSafeInteger(days))
    throw new Error('Ngày hoặc số ngày không hợp lệ.');
  let year = Number(iso.slice(0, 4)),
    month = Number(iso.slice(5, 7)),
    day = Number(iso.slice(8));
  while (days > 0) {
    const remaining = daysInMonth(year, month) - day;
    if (days <= remaining) {
      day += days;
      days = 0;
    } else {
      days -= remaining + 1;
      day = 1;
      month++;
      if (month > 12) {
        month = 1;
        year++;
      }
    }
    if (year > 9999) throw new Error('Ngày vượt phạm vi hỗ trợ.');
  }
  while (days < 0) {
    if (-days < day) {
      day += days;
      days = 0;
    } else {
      days += day;
      month--;
      if (month < 1) {
        month = 12;
        year--;
      }
      if (year < 0) throw new Error('Ngày vượt phạm vi hỗ trợ.');
      day = daysInMonth(year, month);
    }
  }
  return (
    String(year).padStart(4, '0') +
    '-' +
    String(month).padStart(2, '0') +
    '-' +
    String(day).padStart(2, '0')
  );
}
export function dayOfWeek(iso: string): number {
  if (!isISODate(iso)) throw new Error('Ngày không tồn tại.');
  let year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7)),
    day = Number(iso.slice(8));
  const offsets = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4];
  if (month < 3) year--;
  return (
    (((year +
      Math.floor(year / 4) -
      Math.floor(year / 100) +
      Math.floor(year / 400) +
      offsets[month - 1] +
      day) %
      7) +
      7) %
    7
  );
}
export function weekStart(iso: string): string {
  return shiftDate(iso, -((dayOfWeek(iso) + 6) % 7));
}
