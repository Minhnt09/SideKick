import { expect, test, vi } from 'vitest';
import { createId } from '../../src/core/lib/id';

test('ưu tiên randomUUID khi có sẵn', () => {
  const id = '00000000-0000-4000-8000-000000000000';
  const getRandomValues = vi.fn();
  expect(createId({ randomUUID: () => id, getRandomValues })).toBe(id);
  expect(getRandomValues).not.toHaveBeenCalled();
});

test('dùng getRandomValues để tạo UUID v4 khi thiếu randomUUID', () => {
  const getRandomValues = <T extends ArrayBufferView | null>(bytes: T): T => {
    expect(bytes).toBeInstanceOf(Uint8Array);
    (bytes as Uint8Array).fill(0xff);
    return bytes;
  };
  expect(createId({ getRandomValues })).toBe('ffffffff-ffff-4fff-bfff-ffffffffffff');
});
