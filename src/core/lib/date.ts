export function parseDate(value: string): string {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) throw new Error('Nhập ngày theo dd/MM/yyyy.');
  const iso = match[3] + '-' + match[2] + '-' + match[1];
  const date = new Date(iso + 'T12:00:00Z');
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso)
    throw new Error('Ngày không tồn tại. Kiểm tra ngày, tháng và năm.');
  return iso;
}
export function formatDate(iso: string): string {
  return iso ? iso.slice(8) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '';
}
export function shiftDate(iso: string, days: number): string {
  const date = new Date(iso + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
export function weekStart(iso: string): string {
  const day = new Date(iso + 'T12:00:00Z').getUTCDay();
  return shiftDate(iso, -((day + 6) % 7));
}
