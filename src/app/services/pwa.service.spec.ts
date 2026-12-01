import { TestBed } from '@angular/core/testing';
import { SwUpdate, type VersionEvent } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { vi } from 'vitest';
import { PwaService } from './pwa.service';

describe('PWA update activation', () => {
  afterEach(() => vi.unstubAllGlobals());
  function setup() {
    const events = new Subject<VersionEvent>();
    const activateUpdate = vi.fn().mockResolvedValue(true);
    const reload = vi.fn();
    vi.stubGlobal('location', { reload });
    TestBed.configureTestingModule({
      providers: [
        {
          provide: SwUpdate,
          useValue: {
            isEnabled: true,
            versionUpdates: events,
            activateUpdate,
            checkForUpdate: vi.fn().mockResolvedValue(false),
          },
        },
      ],
    });
    return { service: TestBed.inject(PwaService), activateUpdate, reload, events };
  }
  it('activates the ready version before reloading and blocks duplicate clicks', async () => {
    const { service, activateUpdate, reload, events } = setup();
    events.next({
      type: 'VERSION_READY',
      currentVersion: { hash: 'old' },
      latestVersion: { hash: 'new' },
    });
    expect(service.ready()).toBe(true);
    await service.reload(true);
    expect(activateUpdate).not.toHaveBeenCalled();
    let finish!: () => void;
    activateUpdate.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const pending = service.reload(false);
    expect(reload).not.toHaveBeenCalled();
    await service.reload(false);
    expect(activateUpdate).toHaveBeenCalledTimes(1);
    finish();
    await pending;
    expect(reload).toHaveBeenCalledTimes(1);
  });
  it('keeps the current page and allows retry if activation fails', async () => {
    const { service, activateUpdate, reload } = setup();
    activateUpdate.mockRejectedValue(new Error('offline'));
    await service.reload(false);
    expect(reload).not.toHaveBeenCalled();
    expect(service.updating()).toBe(false);
    expect(service.error()).toContain('Kiểm tra mạng');
    activateUpdate.mockResolvedValue(true);
    await service.reload(false);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(service.error()).toBe('');
  });
});
