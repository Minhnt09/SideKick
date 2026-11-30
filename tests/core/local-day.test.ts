import { expect, test, vi } from 'vitest';
import { watchLocalDay } from '../../src/core/lib/time';

test('đồng hồ cập nhật đúng 00:00 và qua cuối tháng', () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date(2026, 10, 29, 23, 59, 59, 999));
    const update = vi.fn();
    const watcher = watchLocalDay(() => new Date(), update);
    expect(update).toHaveBeenLastCalledWith('2026-11-29');
    vi.advanceTimersByTime(1);
    expect(update).toHaveBeenLastCalledWith('2026-11-30');
    vi.advanceTimersToNextTimer();
    expect(new Date()).toEqual(new Date(2026, 11, 1));
    expect(update).toHaveBeenLastCalledWith('2026-12-01');
    watcher.stop();
    expect(vi.getTimerCount()).toBe(0);
  } finally {
    vi.useRealTimers();
  }
});
