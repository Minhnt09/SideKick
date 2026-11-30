import { HOUR_HEIGHT } from '../calendar-view';
function finite(value: number): number {
  if (!Number.isFinite(value)) throw new Error('Tọa độ phải là số hữu hạn.');
  return value;
}
export const pixelsToMinutes = (pixels: number): number => (finite(pixels) * 60) / HOUR_HEIGHT;
export const minutesToPixels = (minutes: number): number => (finite(minutes) * HOUR_HEIGHT) / 60;
export const snap15 = (minute: number): number => Math.round(finite(minute) / 15) * 15;
function validRange(start: number, end: number): void {
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end > 1440 || end <= start)
    throw new Error('Giờ phải trong ngày và kết thúc sau bắt đầu.');
}
export function moveRange(start: number, end: number, deltaPixels: number) {
  validRange(start, end);
  const next = Math.min(
    1440 - (end - start),
    Math.max(0, snap15(start + pixelsToMinutes(deltaPixels))),
  );
  return { start: next, end: next + (end - start) };
}
export function resizeRange(start: number, end: number, deltaPixels: number) {
  validRange(start, end);
  return {
    start,
    end: Math.min(1440, Math.max(start + 1, snap15(end + pixelsToMinutes(deltaPixels)))),
  };
}
