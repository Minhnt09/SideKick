import { shiftDate } from './date';

export function parseTime(value: string, end = false): number {
  if (end && value === '24:00') return 1440;
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) throw new Error('Nhập giờ HH:mm hợp lệ.');
  return Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
}
export function formatTime(value: number): string {
  return (
    String(Math.floor(value / 60)).padStart(2, '0') + ':' + String(value % 60).padStart(2, '0')
  );
}
export function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}
export type Clock = () => Date;
export function today(clock: Clock): string {
  const date = clock();
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}
export function watchLocalDay(clock: Clock, update: (day: string) => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const refresh = () => {
    clearTimeout(timer);
    const now = clock();
    const day = today(() => now);
    const midnight = Date.parse(shiftDate(day, 1) + 'T00:00:00');
    timer = setTimeout(refresh, midnight - now.getTime());
    update(day);
  };
  refresh();
  return { refresh, stop: () => clearTimeout(timer) };
}
