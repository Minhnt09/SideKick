import { TestBed } from '@angular/core/testing';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { StorageService } from './storage.service';
const previousStorage = Object.getOwnPropertyDescriptor(navigator, 'storage');
afterEach(() => {
  if (previousStorage) Object.defineProperty(navigator, 'storage', previousStorage);
  else Reflect.deleteProperty(navigator, 'storage');
  vi.restoreAllMocks();
  TestBed.resetTestingModule();
});
describe('giữ bền lưu trữ', () => {
  it('chỉ yêu cầu sau lần ghi đầu, không lặp kể cả bị từ chối', async () => {
    const persist = vi.fn().mockResolvedValue(false);
    Object.defineProperty(navigator, 'storage', {
      configurable: true,
      value: {
        persisted: vi.fn().mockResolvedValue(false),
        persist,
      },
    });
    const service = TestBed.inject(StorageService);
    await service.refresh();
    expect(persist).not.toHaveBeenCalled();
    await Promise.all([service.afterWrite(), service.afterWrite()]);
    await service.afterWrite();
    expect(persist).toHaveBeenCalledTimes(1);
    expect(service.persistent()).toBe(false);
  });
  it('đã giữ bền thì không gọi persist', async () => {
    const persist = vi.fn().mockResolvedValue(true);
    Object.defineProperty(navigator, 'storage', {
      configurable: true,
      value: {
        persisted: vi.fn().mockResolvedValue(true),
        persist,
      },
    });
    const service = TestBed.inject(StorageService);
    await service.afterWrite();
    expect(persist).not.toHaveBeenCalled();
    expect(service.persistent()).toBe(true);
  });
});
