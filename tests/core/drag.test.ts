import { expect, test } from 'vitest';
import {
  minutesToPixels,
  pixelsToMinutes,
  snap15,
  moveRange,
  resizeRange,
} from '../../src/core/calendar/drag';

test('48 px/giờ: đổi pixel ↔ phút giữ đúng cả phút lẻ và dấu âm', () => {
  for (const minute of [0, 1, 15, 60, 1439, 1440, -15])
    expect(pixelsToMinutes(minutesToPixels(minute))).toBeCloseTo(minute);
  expect(minutesToPixels(15)).toBe(12);
  expect(pixelsToMinutes(48)).toBe(60);
});
test('làm tròn bước 15 phút, nửa bước hướng lên', () => {
  expect([0, 7, 7.5, 8, 14, 15, 22, 23].map(snap15)).toEqual([0, 0, 15, 15, 15, 15, 15, 30]);
});
test('di chuyển giữ thời lượng thật, kẹp trong 00:00–24:00', () => {
  expect(moveRange(420, 480, 12)).toEqual({ start: 435, end: 495 });
  expect(moveRange(420, 480, -9999)).toEqual({ start: 0, end: 60 });
  expect(moveRange(420, 480, 9999)).toEqual({ start: 1380, end: 1440 });
  expect(moveRange(420, 421, 9999)).toEqual({ start: 1439, end: 1440 });
  expect(moveRange(427, 487, 12)).toEqual({ start: 435, end: 495 });
});
test('đổi độ dài chỉ đổi kết thúc, bước 15 và không bằng/trước bắt đầu', () => {
  expect(resizeRange(420, 480, 12)).toEqual({ start: 420, end: 495 });
  expect(resizeRange(420, 480, -9999)).toEqual({ start: 420, end: 421 });
  expect(resizeRange(1439, 1440, 999)).toEqual({ start: 1439, end: 1440 });
  expect(resizeRange(420, 480, 9999)).toEqual({ start: 420, end: 1440 });
});
test('không nhận hình học không hữu hạn hoặc khoảng giờ sai', () => {
  expect(() => pixelsToMinutes(NaN)).toThrow();
  expect(() => minutesToPixels(Infinity)).toThrow();
  expect(() => snap15(Infinity)).toThrow();
  for (const [start, end] of [
    [-1, 60],
    [0, 1441],
    [60, 60],
    [60, 0],
  ]) {
    expect(() => moveRange(start, end, 0)).toThrow();
    expect(() => resizeRange(start, end, 0)).toThrow();
  }
});
